// 난수 공급 — 실행 시 crypto 난수 (ADR-012). 테스트에서는 고정값 구현을 쓴다.
import type { RandomPort } from '../../app/ports';

export class CryptoRandom implements RandomPort {
  next(count: number): number[] {
    const buf = new Uint32Array(count);
    crypto.getRandomValues(buf);
    return Array.from(buf, (v) => v / 2 ** 32);
  }
}
