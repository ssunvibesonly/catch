// 판정 규칙 (ADR-005, ADR-013): 규칙이 결과를 먼저 정하고 연출은 따라간다.
// 1) 하강 위치와 물건 판정 영역(원) 중심의 거리로 잡기 성공 확률을 정한다.
// 2) 잡았으면 꽝 확률로 꽝인지 선물인지 정한다. 꽝은 실패 1번으로 센다.
// 3) maxAttempts 번째 시도는 잡기와 선물 모두 보장한다.

import type { GameConfig, PlacedDoll } from './types';

export interface JudgeResult {
  /** 선물이 나왔는가 */
  success: boolean;
  /** 잡았지만 꽝 */
  dud: boolean;
  /** 잡은(또는 미끄러진) 물건의 배치 인덱스 */
  dollIndex?: number;
}

/** 하강 위치에서 가장 가까운 물건 (판정 영역 무시) */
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
 * @param rGrab 잡기 판정 난수 (0 이상 1 미만)
 * @param rDud 꽝 판정 난수 (0 이상 1 미만)
 */
export function judgeDrop(
  dolls: PlacedDoll[],
  dropX: number,
  attempt: number,
  rGrab: number,
  rDud: number,
  config: GameConfig,
): JudgeResult {
  const idx = nearestDoll(dolls, dropX);
  if (idx === undefined) return { success: false, dud: false };

  // 마지막 시도는 가장 가까운 물건을 잡고 반드시 선물 (AD-F004)
  if (attempt >= config.maxAttempts) return { success: true, dud: false, dollIndex: idx };

  const doll = dolls[idx];
  const radius = config.dolls.find((s) => s.look === doll.look)?.radius ?? 0;
  const distance = Math.abs(doll.x - dropX);
  const grabbed = rGrab < successProbability(distance, radius, config);

  if (grabbed) {
    const dud = rDud < config.difficulty.dudChance;
    return { success: !dud, dud, dollIndex: idx };
  }
  // 판정 영역 안이면 "잡았다가 미끄러짐" 연출용으로 물건을 알려 준다
  return distance <= radius ? { success: false, dud: false, dollIndex: idx } : { success: false, dud: false };
}
