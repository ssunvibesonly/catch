// 게임 컨트롤러 — 앱에서 유일하게 "순서"를 아는 곳.
// 계약 (implementation-plan.md 2절):
//  1. step() 결과에서 확정 사실이나 차례 장면이 바뀌면 save()를 먼저, 그다음 연출·화면
//  2. 난수는 RandomPort에서 받아 step()에 넘긴다
//  3. pause 시 타이머의 남은 시간을 장면에 넣어 즉시 저장
import {
  initialState,
  normalizeForResume,
  RANDOMS_PER_STEP,
  step,
  validatePeople,
  type PeopleCheck,
} from '../core/machine';
import type { Command, GameConfig, GameState, Person } from '../core/types';
import {
  SNAPSHOT_VERSION,
  type PresenterPort,
  type RandomPort,
  type StoragePort,
  type TurnTimer,
} from './ports';

export type LoadResult = 'fresh' | 'resumed' | 'corrupted';

export interface ControllerDeps {
  config: GameConfig;
  storage: StoragePort;
  random: RandomPort;
  timer: TurnTimer;
  presenter: PresenterPort;
}

export class GameController {
  private state: GameState = initialState();
  private readonly listeners = new Set<(s: GameState) => void>();

  constructor(private readonly deps: ControllerDeps) {
    deps.timer.onExpire(() => this.dispatch({ type: 'drop' }));
  }

  get current(): GameState {
    return this.state;
  }

  subscribe(fn: (s: GameState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** 앱 시작 시 저장본 불러오기 (복원 규칙 표) */
  load(): LoadResult {
    const snap = this.deps.storage.load();
    if (snap === 'corrupted') return 'corrupted';
    if (!snap) {
      this.state = initialState();
      this.publish();
      return 'fresh';
    }
    this.state = normalizeForResume(snap.state, this.deps.config);
    this.persist();
    this.publish();
    if (this.state.facts.phase === 'revealing') this.deps.presenter.replayReveal(this.state);
    return 'resumed';
  }

  dispatch(cmd: Command): void {
    const prev = this.state;
    const randoms = this.deps.random.next(RANDOMS_PER_STEP);
    const result = step(prev, cmd, randoms, this.deps.config);
    if (result.state === prev && !result.outcome) return; // 무시된 명령

    this.state = result.state;

    // 1. 저장이 먼저 (ADR-003)
    if (this.shouldPersist(prev, result.state, cmd)) this.persist();

    // 2. 타이머
    this.syncTimer(prev, result.state, cmd);

    // 3. 화면과 연출
    this.publish();
    if (result.outcome) this.deps.presenter.playOutcome(result.outcome, result.state);
  }

  private shouldPersist(prev: GameState, next: GameState, cmd: Command): boolean {
    // 집게 이동(move)은 진행 중인 값이라 매번 저장하지 않는다. 일시정지 시 장면 전체를 저장한다.
    if (cmd.type === 'move') return false;
    return prev.facts !== next.facts || prev.scene !== next.scene || prev.paused !== next.paused;
  }

  private persist(): void {
    this.deps.storage.save({ version: SNAPSHOT_VERSION, state: this.state });
  }

  private syncTimer(prev: GameState, next: GameState, cmd: Command): void {
    const { timer } = this.deps;
    const wasRunning = prev.facts.phase === 'controlling' && !prev.paused;
    const isRunning = next.facts.phase === 'controlling' && !next.paused;

    if (cmd.type === 'pause' && wasRunning) {
      timer.pause();
      return;
    }
    if (cmd.type === 'resume' && isRunning) {
      if (prev.paused && prev.scene) {
        // 저장본에서 복원된 경우 타이머가 멈춰 있지 않을 수 있으므로 남은 시간부터 새로 시작
        timer.start(next.scene?.remainingMs ?? this.deps.config.turnMs);
      } else {
        timer.resume();
      }
      return;
    }
    if (!wasRunning && isRunning) timer.start(next.scene?.remainingMs ?? this.deps.config.turnMs);
    if (wasRunning && !isRunning) timer.stop();
  }

  /** 앱이 가려질 때 — 남은 시간을 담아 일시정지 (ADR-007) */
  pauseForBackground(): void {
    const remaining = this.deps.timer.remainingMs();
    this.dispatch({ type: 'pause', remainingMs: remaining });
  }

  /** 화면이 코어를 직접 부르지 않도록 컨트롤러가 검증을 대신 전달한다 (의존 규칙 2) */
  validatePeople(people: Person[]): PeopleCheck {
    return validatePeople(people, this.deps.config);
  }

  newGame(): void {
    this.deps.timer.stop();
    this.dispatch({ type: 'newGame' });
  }

  private publish(): void {
    this.deps.presenter.render(this.state);
    this.listeners.forEach((fn) => fn(this.state));
  }
}
