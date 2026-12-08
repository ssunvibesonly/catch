// 무작위 플레이 시뮬레이션 — 실제 step()으로 게임을 끝까지 진행하며 불변식을 확인한다.
// (Phase 1 단계 1에서 2~15명 × 1만 회로 확대 예정. 지금은 인원별 300판)
import { describe, expect, it } from 'vitest';
import { gameConfig as config } from '../src/config/game';
import { remainingPickers, validateFacts } from '../src/core/assign';
import { initialState, RANDOMS_PER_STEP, step } from '../src/core/machine';
import type { Command, GameState } from '../src/core/types';

// 재현 가능한 의사 난수 (mulberry32)
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playGame(n: number, seed: number): { state: GameState; maxAttempts: number } {
  const r = rng(seed);
  const randoms = () => Array.from({ length: RANDOMS_PER_STEP }, r);
  const go = (s: GameState, c: Command) => step(s, c, randoms(), config);
  const people = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `사람${i}` }));
  let s = go(initialState(), { type: 'startGame', people }).state;
  let maxAttempts = 0;
  while (s.facts.phase !== 'finished') {
    const left = remainingPickers(s.facts);
    const picker = left[Math.floor(r() * left.length)];
    s = go(s, { type: 'startTurn', picker }).state;
    let attempts = 0;
    while (s.facts.phase === 'controlling') {
      const moves = Math.floor(r() * 80);
      for (let i = 0; i < moves; i++) s = go(s, { type: 'move', dir: r() < 0.5 ? 'left' : 'right' }).state;
      const res = go(s, { type: 'drop' });
      attempts++;
      expect(res.outcome).toBeDefined();
      s = go(res.state, { type: 'animationDone' }).state;
    }
    maxAttempts = Math.max(maxAttempts, attempts);
    expect(validateFacts(s.facts).ok).toBe(true);
  }
  return { state: s, maxAttempts };
}

describe('무작위 플레이 시뮬레이션', () => {
  for (const n of [2, 3, 5, 8, 15]) {
    it(`${n}명 × 300판: 자기 선물·중복 0건, 차례당 최대 4번 시도`, () => {
      for (let g = 0; g < 300; g++) {
        const { state, maxAttempts } = playGame(n, n * 1000 + g);
        expect(state.facts.assignments).toHaveLength(n);
        expect(state.facts.assignments.every((a) => a.picker !== a.giftOwner)).toBe(true);
        expect(new Set(state.facts.assignments.map((a) => a.giftOwner)).size).toBe(n);
        expect(maxAttempts).toBeLessThanOrEqual(config.maxAttempts);
      }
    });
  }
});
