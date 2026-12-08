// 시도 타이머 — 시각 기반. 시작 시각을 기록하고 흐른 시간을 계산하며, 멈춘 시간은 제외한다 (ADR-008)
import type { TurnTimer } from '../../app/ports';

export class WallClockTimer implements TurnTimer {
  private deadline = 0; // 실행 중일 때의 만료 시각
  private remaining = 0; // 멈춰 있을 때 남은 시간
  private running = false;
  private handle: ReturnType<typeof setInterval> | undefined;
  private expireCb: () => void = () => {};
  private tickCb: (ms: number) => void = () => {};

  constructor(private readonly now: () => number = () => performance.now()) {}

  onExpire(cb: () => void): void {
    this.expireCb = cb;
  }

  onTick(cb: (remainingMs: number) => void): void {
    this.tickCb = cb;
  }

  start(ms: number): void {
    this.remaining = ms;
    this.running = false;
    this.resume();
  }

  stop(): void {
    this.running = false;
    this.clear();
  }

  pause(): void {
    if (!this.running) return;
    this.remaining = this.remainingMs();
    this.running = false;
    this.clear();
  }

  resume(): void {
    if (this.running) return;
    this.deadline = this.now() + this.remaining;
    this.running = true;
    this.clear();
    this.handle = setInterval(() => this.check(), 100);
    this.check();
  }

  remainingMs(): number {
    return this.running ? Math.max(0, this.deadline - this.now()) : this.remaining;
  }

  private check(): void {
    const left = this.remainingMs();
    this.tickCb(left);
    if (this.running && left <= 0) {
      this.stop();
      this.expireCb();
    }
  }

  private clear(): void {
    if (this.handle !== undefined) clearInterval(this.handle);
    this.handle = undefined;
  }
}
