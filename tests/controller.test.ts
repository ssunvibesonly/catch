// 컨트롤러 계약: 저장이 연출보다 먼저(S003), 저장본에서 같은 결과로 복원(A001)
import { describe, expect, it } from 'vitest';
import { GameController } from '../src/app/controller';
import type { PresenterPort, RandomPort, Snapshot, StoragePort, TurnTimer } from '../src/app/ports';
import { gameConfig as config } from '../src/config/game';
import type { DropOutcome, GameState } from '../src/core/types';

class MemoryStorage implements StoragePort {
  data: Snapshot | null = null;
  constructor(private readonly log: string[]) {}
  save(s: Snapshot) {
    this.log.push(`save:${s.state.facts.phase}`);
    this.data = JSON.parse(JSON.stringify(s));
  }
  load() {
    return this.data ? JSON.parse(JSON.stringify(this.data)) : null;
  }
  canPersist() {
    return true;
  }
  clear() {
    this.data = null;
  }
}

/** 첫 값 = 잡기 판정, 둘째 값 = 꽝 판정, 나머지 = value */
class FixedRandom implements RandomPort {
  constructor(
    public value: number,
    public dud = 0.99,
  ) {}
  next(count: number) {
    const arr = Array(count).fill(this.value);
    arr[1] = this.dud;
    return arr;
  }
}

class FakeTimer implements TurnTimer {
  remaining = 0;
  running = false;
  private expire: () => void = () => {};
  start(ms: number) {
    this.remaining = ms;
    this.running = true;
  }
  stop() {
    this.running = false;
  }
  pause() {
    this.running = false;
  }
  resume() {
    this.running = true;
  }
  remainingMs() {
    return this.remaining;
  }
  onExpire(cb: () => void) {
    this.expire = cb;
  }
  onTick() {}
  fire() {
    this.running = false;
    this.expire();
  }
}

class RecordingPresenter implements PresenterPort {
  replayed: GameState[] = [];
  outcomes: DropOutcome[] = [];
  constructor(private readonly log: string[]) {}
  render() {}
  playOutcome(o: DropOutcome) {
    this.log.push(`outcome:${o.success}`);
    this.outcomes.push(o);
  }
  replayReveal(s: GameState) {
    this.replayed.push(s);
  }
}

function setup(randomValue = 0.0) {
  const log: string[] = [];
  const storage = new MemoryStorage(log);
  const timer = new FakeTimer();
  const presenter = new RecordingPresenter(log);
  const random = new FixedRandom(randomValue);
  const ctrl = new GameController({ config, storage, random, timer, presenter });
  return { log, storage, timer, presenter, random, ctrl };
}

const people = [
  { id: 'a', name: '민지' },
  { id: 'b', name: '준호' },
  { id: 'c', name: '서연' },
];

function aim(ctrl: GameController) {
  const target = ctrl.current.scene!.dolls[0].x;
  for (let i = 0; i < 200 && Math.abs(ctrl.current.scene!.clawX - target) > config.machine.clawStep / 2; i++) {
    ctrl.dispatch({ type: 'move', dir: ctrl.current.scene!.clawX < target ? 'right' : 'left' });
  }
}

describe('GameController', () => {
  it('잡기 성공 시 저장이 연출보다 먼저 일어난다 (S003)', () => {
    const { ctrl, log } = setup(0.0);
    ctrl.load();
    ctrl.dispatch({ type: 'startGame', people });
    ctrl.dispatch({ type: 'startTurn', picker: 'a' });
    aim(ctrl);
    log.length = 0;
    ctrl.dispatch({ type: 'drop' });
    expect(log).toEqual(['save:revealing', 'outcome:true']);
  });

  it('타이머 만료는 drop 명령으로 처리된다 (F004)', () => {
    const { ctrl, timer, random } = setup(0.99);
    ctrl.load();
    ctrl.dispatch({ type: 'startGame', people });
    ctrl.dispatch({ type: 'startTurn', picker: 'a' });
    expect(timer.running).toBe(true);
    random.value = 0.99;
    timer.fire();
    expect(ctrl.current.facts.phase).toBe('dropping');
    expect(ctrl.current.facts.failCount).toBe(1);
  });

  it('공개 중 새로고침 → 같은 결과로 공개 연출 재생', () => {
    const first = setup(0.0);
    first.ctrl.load();
    first.ctrl.dispatch({ type: 'startGame', people });
    first.ctrl.dispatch({ type: 'startTurn', picker: 'a' });
    aim(first.ctrl);
    first.ctrl.dispatch({ type: 'drop' });
    const result = first.ctrl.current.facts.assignments[0];

    // 새 컨트롤러 = 새로고침. 난수를 바꿔도 결과는 바뀌지 않아야 한다
    const reloaded = setup(0.77);
    reloaded.storage.data = first.storage.data;
    expect(reloaded.ctrl.load()).toBe('resumed');
    expect(reloaded.ctrl.current.facts.phase).toBe('revealing');
    expect(reloaded.ctrl.current.facts.assignments[0]).toEqual(result);
    expect(reloaded.presenter.replayed).toHaveLength(1);
  });

  it('일시정지 시 남은 시간을 저장하고, 다시 열면 같은 장면으로 일시정지', () => {
    const first = setup(0.5);
    first.ctrl.load();
    first.ctrl.dispatch({ type: 'startGame', people });
    first.ctrl.dispatch({ type: 'startTurn', picker: 'b' });
    first.ctrl.dispatch({ type: 'move', dir: 'right' });
    first.timer.remaining = 9_000;
    first.ctrl.pauseForBackground();
    const scene = first.ctrl.current.scene;

    const reloaded = setup(0.5);
    reloaded.storage.data = first.storage.data;
    reloaded.ctrl.load();
    expect(reloaded.ctrl.current.paused).toBe(true);
    expect(reloaded.ctrl.current.scene).toEqual(scene);
    expect(reloaded.ctrl.current.scene!.remainingMs).toBe(9_000);

    reloaded.ctrl.dispatch({ type: 'resume' });
    expect(reloaded.timer.running).toBe(true);
    expect(reloaded.timer.remaining).toBe(9_000);
  });
});
