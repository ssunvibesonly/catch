// 판정 규칙 (ADR-005): 규칙이 결과를 먼저 정하고 연출은 따라간다.
// 하강 위치와 인형 판정 영역(원) 중심의 거리로 성공 확률을 정하고, maxAttempts 번째 시도는 무조건 성공.

import type { GameConfig, PlacedDoll } from './types';

export interface JudgeResult {
  success: boolean;
  dollIndex?: number;
}

/** 하강 위치에서 가장 가까운 인형 (판정 영역 무시) */
export function nearestDoll(dolls: PlacedDoll[], x: number): number | undefined {
  let best: number | undefined;
  let bestD = Infinity;
  dolls.forEach((d, i) => {
    const dist = Math.abs(d.x - x);
    if (dist < bestD) {
      bestD = dist;
      best = i;
    }
  });
  return best;
}

export function successProbability(distance: number, radius: number, config: GameConfig): number {
  if (distance > radius) return 0;
  const t = radius === 0 ? 0 : distance / radius;
  const { centerSuccess, edgeSuccess } = config.difficulty;
  return centerSuccess + (edgeSuccess - centerSuccess) * t;
}

/**
 * @param attempt 이번이 몇 번째 시도인가 (1부터)
 * @param r 0 이상 1 미만 난수
 */
export function judgeDrop(
  dolls: PlacedDoll[],
  dropX: number,
  attempt: number,
  r: number,
  config: GameConfig,
): JudgeResult {
  const idx = nearestDoll(dolls, dropX);
  if (idx === undefined) return { success: false };

  // 마지막 시도는 무조건 가장 가까운 인형을 잡는다 (AD-F004)
  if (attempt >= config.maxAttempts) return { success: true, dollIndex: idx };

  const doll = dolls[idx];
  const radius = config.dolls.find((s) => s.look === doll.look)?.radius ?? 0;
  const p = successProbability(Math.abs(doll.x - dropX), radius, config);
  if (r < p) return { success: true, dollIndex: idx };
  // 판정 영역 안이면 "잡았다가 미끄러짐" 연출용으로 인형을 알려 준다
  return Math.abs(doll.x - dropX) <= radius ? { success: false, dollIndex: idx } : { success: false };
}
