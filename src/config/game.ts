// 게임 설정 — 난이도, 꽝 확률, 판정 영역은 여기서만 조정한다 (ADR-005, ADR-013, AD-U005).
// 리허설에서 5~10회 시도해 잡기 성공률 30~50%가 되도록 difficulty를 조정한다 (R008).
import type { GameConfig } from '../core/types';

export const gameConfig: GameConfig = {
  machine: {
    width: 1000,
    height: 600,
    clawMinX: 80,
    clawMaxX: 920,
    clawStartX: 120,
    clawStep: 12,
    floorY: 510,
    backRowOffsetY: 52,
    dollAreaMinX: 190,
    dollAreaMaxX: 940,
    floorCount: 16,
  },
  difficulty: {
    centerSuccess: 0.7,
    edgeSuccess: 0.2,
    dudChance: 0.3,
  },
  turnMs: 20_000,
  maxAttempts: 4,
  minPeople: 2,
  maxPeople: 15,
  // 바닥 물건: 산타 모자를 쓴 원본 캐릭터 6종 + 선물상자 3종 (ADR-011, ADR-013).
  // 그림 파일은 public/dolls/에서 교체 가능. 판정 영역(radius)은 그림과 무관.
  dolls: [
    { look: 'bear-scarf', file: 'bear-scarf.png', radius: 34 },
    { look: 'bunny-bell', file: 'bunny-bell.png', radius: 34 },
    { look: 'cat-mittens', file: 'cat-mittens.png', radius: 34 },
    { look: 'penguin-scarf', file: 'penguin-scarf.png', radius: 34 },
    { look: 'deer-bell', file: 'deer-bell.png', radius: 34 },
    { look: 'chick-star', file: 'chick-star.png', radius: 34 },
    { look: 'gift-red', file: 'gift-red.png', radius: 30 },
    { look: 'gift-green', file: 'gift-green.png', radius: 30 },
    { look: 'gift-blue', file: 'gift-blue.png', radius: 30 },
  ],
};
