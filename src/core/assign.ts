// 배정 규칙 (ADR-004, AD-S001/S002)
// - 주인은 잡기가 성공한 순간에만 정한다.
// - 본인 선물 제외, 이미 배정된 선물 제외, 남은 사람이 끝까지 배정 가능한 후보만.
//
// 완료 가능 조건: 남은 사람 수 = 남은 선물 수이고 각 사람에게 금지된 선물은 자기 것 하나뿐이므로,
// 남은 사람이 2명 이상이면 항상 배정 가능하다. 막히는 경우는 "1명 남았는데 남은 선물이 그 사람 것"뿐이다.

import type { ConfirmedFacts, PersonId } from './types';

/** 아직 뽑지 않은 사람 */
export function remainingPickers(facts: ConfirmedFacts): PersonId[] {
  const picked = new Set(facts.assignments.map((a) => a.picker));
  return facts.people.map((p) => p.id).filter((id) => !picked.has(id));
}

/** 아직 배정되지 않은 선물(의 주인) */
export function unassignedGifts(facts: ConfirmedFacts): PersonId[] {
  const taken = new Set(facts.assignments.map((a) => a.giftOwner));
  return facts.people.map((p) => p.id).filter((id) => !taken.has(id));
}

/** 남은 사람·선물 조합이 끝까지 배정 가능한가 */
export function isCompletable(pickers: PersonId[], gifts: PersonId[]): boolean {
  if (pickers.length !== gifts.length) return false;
  if (pickers.length === 0) return true;
  if (pickers.length === 1) return pickers[0] !== gifts[0];
  return true;
}

/** 기계에 놓일 인형 수 = 미배정 선물 중 본인 것 제외 */
export function visibleDollCount(facts: ConfirmedFacts, picker: PersonId): number {
  return unassignedGifts(facts).filter((g) => g !== picker).length;
}

/** picker에게 줄 수 있는 선물 후보 (본인 제외 + 완료 가능 검사 통과) */
export function giftCandidates(facts: ConfirmedFacts, picker: PersonId): PersonId[] {
  const pickersAfter = remainingPickers(facts).filter((p) => p !== picker);
  const gifts = unassignedGifts(facts);
  return gifts
    .filter((g) => g !== picker)
    .filter((g) => isCompletable(pickersAfter, gifts.filter((x) => x !== g)));
}

/** 잡기 성공 순간에만 호출한다. r은 0 이상 1 미만 */
export function pickGiftOwner(facts: ConfirmedFacts, picker: PersonId, r: number): PersonId {
  const candidates = giftCandidates(facts, picker);
  if (candidates.length === 0) {
    throw new Error(`배정 후보 없음: picker=${picker}`);
  }
  const idx = Math.min(candidates.length - 1, Math.floor(r * candidates.length));
  return candidates[idx];
}

export type ValidationResult = { ok: true } | { ok: false; reason: string };

/** 확정 사실 무결성 검사. 저장 직전·불러올 때 재사용 (ADR-003 전술 3) */
export function validateFacts(facts: ConfirmedFacts, minPeople = 2, maxPeople = 15): ValidationResult {
  const fail = (reason: string): ValidationResult => ({ ok: false, reason });
  if (!facts || !Array.isArray(facts.people) || !Array.isArray(facts.assignments)) return fail('형식 오류');

  const { people, assignments, phase } = facts;
  if (phase === 'register') {
    return assignments.length === 0 ? { ok: true } : fail('등록 단계에 배정 결과가 있음');
  }

  if (people.length < minPeople || people.length > maxPeople) return fail('인원 범위 위반');
  const ids = new Set(people.map((p) => p.id));
  if (ids.size !== people.length) return fail('중복 ID');
  if (people.some((p) => !p.name || !p.name.trim())) return fail('빈 이름');

  const pickers = new Set<string>();
  const owners = new Set<string>();
  for (const a of assignments) {
    if (!ids.has(a.picker) || !ids.has(a.giftOwner)) return fail('알 수 없는 사람');
    if (a.picker === a.giftOwner) return fail('자기 선물 배정');
    if (pickers.has(a.picker)) return fail('같은 사람이 두 번 뽑음');
    if (owners.has(a.giftOwner)) return fail('같은 선물이 두 번 배정됨');
    pickers.add(a.picker);
    owners.add(a.giftOwner);
  }

  if (!isCompletable(remainingPickers(facts), unassignedGifts(facts))) return fail('막다른 길');

  if (phase === 'finished' && assignments.length !== people.length) return fail('완료인데 미배정 남음');
  if (phase !== 'finished' && phase !== 'revealing' && assignments.length === people.length) {
    return fail('전원 배정인데 완료 아님');
  }

  if (phase === 'controlling' || phase === 'dropping' || phase === 'revealing') {
    if (!facts.currentPicker || !ids.has(facts.currentPicker)) return fail('현재 차례 없음');
    const pickedNow = pickers.has(facts.currentPicker);
    if (phase === 'revealing' && !pickedNow) return fail('공개 중인데 결과 없음');
    if (phase !== 'revealing' && pickedNow) return fail('이미 뽑은 사람의 조작 단계');
  }

  if (!Number.isInteger(facts.failCount) || facts.failCount < 0) return fail('실패 횟수 오류');
  return { ok: true };
}
