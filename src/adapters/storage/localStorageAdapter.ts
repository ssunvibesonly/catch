// 저장소 어댑터 — 확정 사실 + 차례 장면을 localStorage 키 하나에 통째로 동기 저장 (ADR-003)
// 불러올 때 코어의 무결성 검사를 재사용한다 (의존 규칙 2의 예외, validation-report 3-b)
import { validateFacts } from '../../core/assign';
import { SNAPSHOT_VERSION, type Snapshot, type StoragePort } from '../../app/ports';

const KEY = 'catch.game.v1';

export class LocalStorageAdapter implements StoragePort {
  constructor(private readonly store: Storage = window.localStorage) {}

  save(s: Snapshot): void {
    this.store.setItem(KEY, JSON.stringify(s));
  }

  load(): Snapshot | null | 'corrupted' {
    let raw: string | null;
    try {
      raw = this.store.getItem(KEY);
    } catch {
      return null;
    }
    if (raw === null) return null;
    try {
      const snap = JSON.parse(raw) as Snapshot;
      if (snap.version !== SNAPSHOT_VERSION || !snap.state?.facts) return 'corrupted';
      return validateFacts(snap.state.facts).ok ? snap : 'corrupted';
    } catch {
      return 'corrupted';
    }
  }

  canPersist(): boolean {
    try {
      const probe = `${KEY}.probe`;
      this.store.setItem(probe, '1');
      const ok = this.store.getItem(probe) === '1';
      this.store.removeItem(probe);
      return ok;
    } catch {
      return false;
    }
  }

  clear(): void {
    this.store.removeItem(KEY);
  }
}
