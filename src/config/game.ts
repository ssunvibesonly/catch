// 게임 설정 — 난이도와 판정 영역은 여기서만 조정한다 (ADR-005, AD-U005).
// 리허설에서 5~10회 시도해 성공률 30~50%가 되도록 difficulty를 조정한다 (R008).
import type { GameConfig } from '../core/types';

export const gameConfig: GameConfig = {
  machine: {
    width: 1000,
    height: 600,
    clawMinX: 80,
    clawMaxX: 920,
    clawStartX: 120,
    clawStep: 12,
    floorY: 500,
    dollAreaMinX: 180,
    dollAreaMaxX: 920,
  },
  difficulty: {
    centerSuccess: 0.7,
    edgeSuccess: 0.2,
  },
  turnMs: 20_000,
  maxAttempts: 4,
  minPeople: 2,
  maxPeople: 15,
  // 기본 인형: 산타 모자를 쓴 원본 캐릭터 (ADR-011). 그림 파일은 public/dolls/에서 교체 가능.
  dolls: [
    { look: 'bear-scarf', file: 'bear-scarf.png', radius: 34 },
    { look: 'bunny-bell', file: 'bunny-bell.png', radius: 34 },
    { look: 'cat-mittens', file: 'cat-mittens.png', radius: 34 },
    { look: 'penguin-star', file: 'penguin-star.png', radius: 34 },
    { look: 'deer-earmuffs', file: 'deer-earmuffs.png', radius: 34 },
    { look: 'mochi-ribbon', file: 'mochi-ribbon.png', radius: 34 },
  ],
};
