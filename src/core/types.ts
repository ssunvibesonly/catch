// 순수 코어의 공통 정의. 이 폴더는 외부(Phaser, DOM, localStorage, 시계, 난수)를 import하지 않는다.
// 출처: docs/implementation-plan.md 2절 "핵심 인터페이스", docs/architecture.md Module 뷰

export type PersonId = string; // 내부 ID. 이름은 표시용
export type DollLookId = string; // 인형 외형 ID (주인과 무관)

export interface Person {
  id: PersonId;
  name: string;
}

export type Command =
  | { type: 'startGame'; people: Person[] }
  | { type: 'startTurn'; picker: PersonId }
  | { type: 'move'; dir: 'left' | 'right' | 'stop' }
  | { type: 'drop' } // 버튼·키보드·타이머 만료 모두 이것
  | { type: 'pause'; remainingMs: number } // 남은 시간은 껍데기(타이머)가 알려 준다
  | { type: 'resume' }
  | { type: 'animationDone' }
  | { type: 'newGame' };

export type Phase = 'register' | 'chooseTurn' | 'controlling' | 'dropping' | 'revealing' | 'finished';

export interface Assignment {
  picker: PersonId;
  giftOwner: PersonId;
  doll: DollLookId;
}

/** 확정 사실 — 저장 대상 */
export interface ConfirmedFacts {
  people: Person[];
  assignments: Assignment[];
  phase: Phase;
  currentPicker?: PersonId;
  failCount: number;
}

export interface PlacedDoll {
  look: DollLookId;
  x: number; // 논리 좌표
  y: number;
}

/** 차례 장면 — 주인 정보 없음 (AD-S002) */
export interface TurnScene {
  dolls: PlacedDoll[];
  clawX: number; // 논리 좌표
  remainingMs: number;
}

export interface GameState {
  facts: ConfirmedFacts;
  scene?: TurnScene;
  paused: boolean;
}

export interface DropOutcome {
  /** 선물이 나왔는가 (꽝이면 false) */
  success: boolean;
  /** 잡기는 성공했지만 꽝 (ADR-013) */
  dud?: boolean;
  /** 집게가 내려간 논리 x */
  dropX: number;
  /** 잡힌(또는 미끄러진) 인형의 배치 인덱스. 근처에 인형이 없으면 undefined */
  dollIndex?: number;
  /** 성공 시에만 */
  assignment?: Assignment;
}

export interface StepResult {
  state: GameState;
  outcome?: DropOutcome; // drop 처리 시에만
}

export interface DollSpec {
  look: DollLookId;
  /** public/dolls/ 아래 파일 이름. 교체 가능 (AD-F009) */
  file: string;
  /** 판정 영역 반지름(논리 단위). 그림과 무관 (ADR-011) */
  radius: number;
}

export interface GameConfig {
  machine: {
    width: number; // 논리 폭
    height: number; // 논리 높이
    clawMinX: number;
    clawMaxX: number;
    clawStartX: number;
    clawStep: number; // move 명령 1회당 이동량
    floorY: number; // 앞줄 물건이 놓이는 높이
    backRowOffsetY: number; // 뒷줄은 이만큼 위에
    dollAreaMinX: number;
    dollAreaMaxX: number;
    /** 바닥 물건 수 — 남은 선물 수와 무관한 고정값 (ADR-013) */
    floorCount: number;
  };
  difficulty: {
    /** 판정 영역 중심에 정확히 내렸을 때 잡기 성공 확률 */
    centerSuccess: number;
    /** 판정 영역 가장자리에 내렸을 때 잡기 성공 확률 */
    edgeSuccess: number;
    /** 잡기에 성공했을 때 꽝일 확률 (ADR-013) */
    dudChance: number;
  };
  turnMs: number; // 시도당 제한 시간 (20초)
  maxAttempts: number; // 이 번째 시도는 무조건 성공 (4)
  minPeople: number; // 2
  maxPeople: number; // 15
  dolls: DollSpec[];
}

export const MIN_PEOPLE_DEFAULT = 2;
export const MAX_PEOPLE_DEFAULT = 15;
