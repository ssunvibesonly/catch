// 포트 — 컨트롤러가 바깥세상에 요구하는 것. 컨트롤러는 구현(어댑터)을 모른다 (의존 규칙 3).
import type { DropOutcome, GameState } from '../core/types';

export const SNAPSHOT_VERSION = 1;

export interface Snapshot {
  version: number;
  state: GameState;
}

export interface StoragePort {
  /** 동기, 키 하나 통째 (ADR-003) */
  save(s: Snapshot): void;
  /** 없으면 null, 형식·무결성이 깨졌으면 'corrupted' */
  load(): Snapshot | null | 'corrupted';
  /** 시작 시 저장 가능 시험 (R006) */
  canPersist(): boolean;
  clear(): void;
}

export interface RandomPort {
  /** 0 이상 1 미만 값 count개 */
  next(count: number): number[];
}

export interface PresenterPort {
  render(state: GameState): void;
  /** 결과를 받아 재생만 한다. 끝나면 컨트롤러의 animationDone을 호출해야 한다 */
  playOutcome(outcome: DropOutcome, state: GameState): void;
  /** 저장본에서 '공개 중'으로 복원됐을 때 같은 결과로 공개 연출 재생 */
  replayReveal(state: GameState): void;
}

export interface TurnTimer {
  start(ms: number): void;
  stop(): void;
  pause(): void;
  resume(): void;
  remainingMs(): number;
  onExpire(cb: () => void): void;
  onTick(cb: (remainingMs: number) => void): void;
}
