// AD-S001 배정 무결성 — 소인원 전수 검사 (validation-report 3-2 전술 2)
// 가능한 모든 차례 순서와 모든 배정 선택을 끝까지 탐색해 위반이 0건인지 확인한다.
import { describe, expect, it } from 'vitest';
import {
  giftCandidates,
  isCompletable,
  pickGiftOwner,
  remainingPickers,
  validateFacts,
  visibleDollCount,
} from '../src/core/assign';
import type { ConfirmedFacts, Person } from '../src/core/types';

const people = (n: number): Person[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `사람${i}` }));

function baseFacts(n: number): ConfirmedFacts {
  return { people: people(n), assignments: [], phase: 'chooseTurn', failCount: 0 };
}

interface Stats {
  completedGames: number;
  deadEnds: number;
}

function explore(facts: ConfirmedFacts, stats: Stats): void {
  const pickers = remainingPickers(facts);
  if (pickers.length === 0) {
    // 완료: 모든 선물이 정확히 한 번씩, 자기 선물 없음
    const owners = facts.assignments.map((a) => a.giftOwner).sort();
    expect(owners).toEqual(facts.people.map((p) => p.id).sort());
    expect(facts.assignments.every((a) => a.picker !== a.giftOwner)).toBe(true);
    expect(validateFacts({ ...facts, phase: 'finished' }).ok).toBe(true);
    stats.completedGames++;
    return;
  }
  for (const picker of pickers) {
    const candidates = giftCandidates(facts, picker);
    if (candidates.length === 0) {
      stats.deadEnds++;
      continue;
    }
    // 화면에 보이는 인형 수는 후보 수 이상이어야 한다 (보이는 인형 = 미배정 중 본인 제외)
    expect(visibleDollCount(facts, picker)).toBeGreaterThanOrEqual(candidates.length);
    for (const giftOwner of candidates) {
      explore({ ...facts, assignments: [...facts.assignments, { picker, giftOwner, doll: 'x' }] }, stats);
    }
  }
}

describe('배정 규칙 — 전수 검사', () => {
  for (let n = 2; n <= 6; n++) {
    it(`${n}명: 어떤 순서·선택이든 자기 선물·중복·막다른 길 0건`, () => {
      const stats: Stats = { completedGames: 0, deadEnds: 0 };
      explore(baseFacts(n), stats);
      expect(stats.deadEnds).toBe(0);
      expect(stats.completedGames).toBeGreaterThan(0);
    });
  }
});

describe('배정 규칙 — 세부', () => {
  it('막다른 길 예시: A↔B 교환 후 C에게 자기 것만 남는 선택은 후보에서 빠진다', () => {
    // A가 B 선물을 받은 상태에서 B 차례: 남은 선물 A, C. B가 A를 받으면 C에게 C만 남는다.
    const facts: ConfirmedFacts = {
      ...baseFacts(3),
      assignments: [{ picker: 'p0', giftOwner: 'p1', doll: 'x' }],
    };
    expect(giftCandidates(facts, 'p1')).toEqual(['p2']);
  });

  it('후보가 없으면 예외를 던진다', () => {
    const facts: ConfirmedFacts = {
      ...baseFacts(2),
      assignments: [{ picker: 'p0', giftOwner: 'p1', doll: 'x' }],
    };
    // p1의 남은 선물은 p0 것 → 정상. 일부러 p0을 다시 넣어 본다
    expect(() => pickGiftOwner(facts, 'p0', 0)).toThrow();
  });

  it('isCompletable', () => {
    expect(isCompletable(['a'], ['a'])).toBe(false);
    expect(isCompletable(['a'], ['b'])).toBe(true);
    expect(isCompletable(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(isCompletable([], [])).toBe(true);
  });

  it('validateFacts: 자기 선물·중복·막다른 길을 잡아낸다', () => {
    const f = baseFacts(3);
    expect(validateFacts({ ...f, assignments: [{ picker: 'p0', giftOwner: 'p0', doll: 'x' }] }).ok).toBe(false);
    expect(
      validateFacts({
        ...f,
        assignments: [
          { picker: 'p0', giftOwner: 'p1', doll: 'x' },
          { picker: 'p2', giftOwner: 'p1', doll: 'x' },
        ],
      }).ok,
    ).toBe(false);
    expect(
      validateFacts({
        ...f,
        assignments: [
          { picker: 'p0', giftOwner: 'p1', doll: 'x' },
          { picker: 'p1', giftOwner: 'p0', doll: 'x' },
        ],
      }).ok,
    ).toBe(false);
    expect(validateFacts(f).ok).toBe(true);
  });
});
