// 게임 설정 — 난이도, 꽝 확률, 판정 영역은 여기서만 조정한다 (ADR-005, ADR-013, AD-U005).
// 리허설에서 5~10회 시도해 잡기 성공률 30~50%가 되도록 difficulty를 조정한다 (R008).
// 논리 좌표는 유리창 안쪽(4:3) 기준이다. 화면 크기와 무관하게 판정이 같다 (AD-F007).
import type { GameConfig } from '../core/types';

export const gameConfig: GameConfig = {
  machine: {
    width: 1000,
    height: 750,
    clawMinX: 140,
    clawMaxX: 930,
    clawStartX: 140, // 출구 바로 위
    clawStep: 14,
    floorY: 735, // 앞줄 인형의 발 위치
    backRowOffsetY: 120,
    dollAreaMinX: 300,
    dollAreaMaxX: 960,
    floorCount: 10,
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
  // 그림은 public/dolls/에서 같은 이름으로 교체할 수 있다. 판정 영역(radius)은 그림과 무관.
  dolls: [
    { look: 'bear-scarf', file: 'bear-scarf.svg', radius: 70 },
    { look: 'bunny-bell', file: 'bunny-bell.svg', radius: 70 },
    { look: 'cat-mittens', file: 'cat-mittens.svg', radius: 70 },
    { look: 'penguin-scarf', file: 'penguin-scarf.svg', radius: 70 },
    { look: 'deer-bell', file: 'deer-bell.svg', radius: 70 },
    { look: 'chick-star', file: 'chick-star.svg', radius: 70 },
    { look: 'gift-red', file: 'gift-red.svg', radius: 60 },
    { look: 'gift-green', file: 'gift-green.svg', radius: 60 },
    { look: 'gift-cream', file: 'gift-cream.svg', radius: 60 },
  ],
};

/** 화면 표시용 인형 이름 (원본 캐릭터) */
export const dollNames: Record<string, string> = {
  'bear-scarf': '보송이',
  'bunny-bell': '말랑이',
  'cat-mittens': '콩떡이',
  'penguin-scarf': '펭구',
  'deer-bell': '루콩이',
  'chick-star': '삐약이',
  'gift-red': '빨간 선물상자',
  'gift-green': '초록 선물상자',
  'gift-cream': '크림 선물상자',
};

export function dollUrl(look: string): string {
  const spec = gameConfig.dolls.find((d) => d.look === look);
  return `${import.meta.env.BASE_URL}dolls/${spec?.file ?? 'gift-red.svg'}`;
}
