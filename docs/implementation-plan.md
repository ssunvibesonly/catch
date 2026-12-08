# 구현 계획: 인형 뽑기 선물 교환 앱

> 입력: docs/arch-story.md, docs/architecture-drivers.md, docs/architecture.md (Refined), docs/validation-report.md
> 확정일: 2026-12-08 (Stage 5)
> 일정: 12/8 Walking Skeleton → 12/9~12/10 Phase 1 → 12/11 리허설 → 12/12 모임
> 원칙: 매일 저녁, 그날까지 만든 것을 배포해 진행자 폰에서 확인한다 (R009 완화)

## 1. Walking Skeleton (목표: 2026-12-08 저녁)

> 아키텍처의 전체 경로를 한 번 관통하는 최소 구현. 개발 내부 검증용이며 사용자에게 보여 주지 않는다.
> 조건부 승인 과제 2(배포 → 폰 설치 → 비행기 모드 실행 확인)가 여기에 포함된다.

### 대상 시나리오

진행자가 폰에 설치한 앱을 비행기 모드에서 열어 3명을 등록하고, A의 차례에 집게를 움직여 내리면 인형이 잡혀 "B의 선물!"이 공개된다. 공개 화면에서 새로고침해도 같은 결과가 나온다.

### 관통하는 아키텍처 경로

```
[개발자 PC] 빌드 → [GitHub Pages] 하위 경로 배포 → [폰] 설치·오프라인 보관
HTML 화면(등록·차례 선택) → 터치 버튼 / 20초 타이머 → 공통 명령
  → 게임 컨트롤러 → 순수 코어(상태 머신 → 판정 → 배정)
  → 저장소 어댑터(한 키 통째) → Phaser 렌더러(집게·인형) → 공개 텍스트
  새로고침 → 불러오기 → 무결성 검사 → "공개 중" 복원
```

### 구현 범위 (최소)

| 계층 | 이번에 만드는 것 | 의도적으로 안 하는 것 |
|------|---------------|-----------------|
| 순수 코어 | 상태 머신 6단계(일시정지 제외), 판정(거리 확률 + 4번째 보장), 배정(완료 가능 검사까지), 무결성 검사 | — (코어는 처음부터 제대로) |
| 컨트롤러·포트 | 명령 처리 → 코어 → 저장 후 연출 지시 순서 | 효과음·공유·기기 제어 포트 |
| 입력 | 화면의 ◀ ▶ "내리기" 버튼, 20초 타이머(일시정지 없이) | 조이스틱, 키보드, 생명주기 감시 |
| 저장 | localStorage 한 키 통째 저장, 버전, 불러올 때 무결성 검사 | 차례 장면 저장, 저장 가능 시험 |
| 화면 | HTML: 이름 등록, 차례 선택, 공개 텍스트 | 디자인, 일시정지, 엔딩, 버전 안내창 |
| 렌더러·연출 | Phaser: 사각형 집게, 동그라미 인형(자리 표시), 좌우 이동, 단순 하강 | 캐릭터 그림, 캡슐, 미끄러짐 |
| 빌드·배포 | Vite + vite-plugin-pwa, GitHub Actions → Pages 자동 배포, 하위 경로 설정, 버전 번호 표시 | 새 버전 안내 흐름 |
| 테스트 | Vitest: 배정 2~4명 전수 검사, 상태 머신 기본 전이 | 1만 회 시뮬레이션, 강제 종료 테스트 전체 |

### 완료 기준

1. `git push`하면 GitHub Pages에 자동 배포되고, 진행자 Android 폰에서 링크를 열어 홈 화면에 설치된다.
2. 비행기 모드에서 설치된 앱으로 3명 등록부터 한 사람의 공개까지 완주한다 (하위 경로·리소스 누락 R003 확인).
3. 공개 화면에서 새로고침해도 같은 결과가 나온다 (S003). 바뀐 경우 0건.
4. 4번째 시도는 반드시 잡히고, 20초가 지나면 자동으로 내려간다.
5. Vitest의 배정 전수 검사(2~4명)와 상태 머신 테스트가 통과한다.
6. `src/core/`가 Phaser, DOM, localStorage를 import하지 않는다 (자동 검사는 Phase 1 단계 1에서 설정, 지금은 직접 확인).

### 준비물 (확인됨)

Node.js LTS, GitHub 계정(공개 저장소), 진행자 Android 폰

## 2. 의존성 기반 구현 순서

### 날짜별 목표

| 날짜 | 목표 | 저녁 확인 |
|------|------|---------|
| 12/8 | Walking Skeleton WS-1~6 | 폰 설치 → 비행기 모드 → 한 사람 공개 → 새로고침 시 같은 결과 |
| 12/9 | Phase 1 단계 1(기반) + 단계 2(핵심 흐름) | 폰에서 조이스틱, 전화 후 일시정지·복원 확인 |
| 12/10 | Phase 1 단계 3(사용자 경험) → 시간이 남으면 스트레치 | 최종 배포, 폰·노트북 재설치 |
| 12/11 | 리허설 (버그 수정만, 기능 추가 금지) | 리허설 체크리스트 전부 통과 |
| 12/12 | 모임 | — |

### Walking Skeleton (12/8)

| 순서 | 구현 항목 | 의존성 | 완료 기준 |
|:---:|---------|-------|---------|
| WS-1 | 프로젝트 셋업: Vite + TypeScript + Vitest, 폴더 구조, GitHub 공개 저장소 | — | `npm run dev`, `npm test` 실행됨 |
| WS-2 | 순수 코어: 공통 정의 → 배정(완료 가능 검사, 무결성 검사) → 판정 → 상태 머신 | WS-1 | 배정 2~4명 전수 검사, 상태 전이 테스트 통과 |
| WS-3 | 컨트롤러 + 포트 + 저장소 어댑터(한 키) + 난수 공급 | WS-2 | 테스트에서 명령으로 한 판 진행, 저장 → 불러오기 → 같은 상태 |
| WS-4 | HTML 화면(등록, 차례 선택, 공개 텍스트) + 버튼 입력 + 20초 타이머 | WS-3 | 브라우저에서 한 사람 공개까지 진행 |
| WS-5 | Phaser 렌더러(자리 표시 집게·인형, 논리 좌표 확대) | WS-4 | 집게 이동·하강이 보임 |
| WS-6 | vite-plugin-pwa + GitHub Actions → Pages, 하위 경로 설정, 버전 표시 | WS-5 | 폰 설치 → 비행기 모드 완주 → 공개 중 새로고침 시 같은 결과 |

### Phase 1 (MVP) — 모임에서 쓰는 버전 (12/9 ~ 12/10)

| 단계 | 구현 항목 | 의존성 | 완료 기준 | 날짜 |
|------|---------|-------|---------|:---:|
| 1. 기반 | 아키텍처 준수 검사(dependency-cruiser, `npm run arch`) + 카나리아 검증 | WS 완료 | 일부러 넣은 위반이 검출되고 실제 코드는 위반 0건 | 12/9 오전 |
| 1. 기반 | 설정 파일: 난이도 값, 인형 목록(외형 ID, 그림, 판정 반지름), 기계 논리 크기 | WS-2 | 설정값만 바꿔 난이도가 달라짐 | 12/9 오전 |
| 1. 기반 | 1만 회 시뮬레이션(2~15명), 전수 검사 2~6명으로 확대 | WS-2 | 위반 0건, 10초 이내(T001) | 12/9 오전 |
| 2. 핵심 흐름 | 터치 조이스틱, 키보드 → 공통 명령 | 기반 | 두 입력이 같은 결과(F003) | 12/9 |
| 2. 핵심 흐름 | 일시정지: 생명주기 감시, 차례 장면 저장, 타이머 일시정지·남은 시간, "계속하기" + 3초 | 기반 | 전화·앱 전환 후 같은 배치·위치·시간으로 재개 | 12/9 |
| 2. 핵심 흐름 | 복원 규칙 표 전체 + 단계별 강제 종료 테스트 | 일시정지 | 모든 단계 복원 테스트 통과(R001) | 12/9 |
| 2. 핵심 흐름 | 새 게임 2단계 확인, 시작 시 저장 가능 시험, 이어하기·새 게임 첫 화면 | 기반 | R006·R007 대응 동작 | 12/9 |
| — | 12/9 저녁 배포 → 폰에서 일시정지·복원 확인 | | | 12/9 |
| 3. 사용자 경험 | 원본 인형 6종 PNG (산타 모자를 쓴 작고 동그란 원본 캐릭터, 공통 몸통 + 귀·색·표정·소품 조합) | 설정 파일 | 그림 교체만으로 반영(M001) | 12/10 |
| 3. 사용자 경험 | 연출: 하강, 잡기, 미끄러짐, 캡슐 → 드럼롤 → 이름 공개 | 2단계 | 결과를 받아 재생만 함 | 12/10 |
| 3. 사용자 경험 | 효과음(무료 라이선스, `public/sounds/CREDITS.md`에 출처) + 켜기/끄기 + 소리 깨우기 | 연출 | 첫 차례부터 소리 남 | 12/10 |
| 3. 사용자 경험 | 엔딩 화면 + 엔딩 카드(인형 + 이름표 "○○가 뽑은 / △△의 선물") + 공유 시트 / 저장 대체 | 인형 그림 | 폰에서 단톡방으로 공유됨 | 12/10 |
| 3. 사용자 경험 | 기기 대응: 화면 꺼짐 방지, 당겨서 새로고침·확대 차단, 가로 안내, 3m 가독성 | 2단계 | ADR-010 항목 동작 | 12/10 |
| 3. 사용자 경험 | 새 버전 안내창(권장 업데이트: "새로운 버전이 나왔어요!") | WS-6 | 재배포 후 폰에서 안내 → 내려받기 → 버전 번호 변경 | 12/10 |
| — | 12/10 저녁 최종 배포 → 폰·노트북 재설치 | | | 12/10 |
| 2. 핵심 흐름 | **꽉 찬 바닥 + 꽝 (ADR-013)**: 고정 개수 배치(인형 + 선물상자), 꽝 판정(30%, 실패로 셈), 꽝 연출 카드 | 기반 | 꽝도 4번째 보장 안에서 동작, 전수 검사·시뮬레이션 통과 | 12/8~12/9 |
| 스트레치 | 손맛: 연출 전용 물리(집게 흔들림, 인형 출렁임). 연출 모듈 안에서만, 상한 2시간 | 3단계 완료 | 판정·배정 코드 변경 0 | 12/10 밤 (꽝 기능이 이 시간을 사용하므로 사실상 제외) |

**Phase 1 완료 기준**: 12/11 리허설 체크리스트(5절) 전 항목 통과

### 폴더 구조 (의존 규칙과 1:1 대응)

```
src/
  core/          순수 코어 — 아무것도 import하지 않음 (Phaser, DOM, localStorage 금지)
    types.ts       명령, 단계, 상태, 확정 사실, 차례 장면, 설정
    assign.ts      배정 규칙, 완료 가능 검사, 무결성 검사
    judge.ts       판정 규칙
    machine.ts     상태 머신 (step 함수)
  app/           진행 조정자
    controller.ts  명령 수신 → 코어 → 저장 → 연출 지시
    ports.ts       포트 인터페이스
  adapters/
    input/         조이스틱, 키보드, 타이머, 생명주기 감시
    ui/            HTML 화면, Phaser 렌더러, 연출 각본
    storage/       localStorage 어댑터
    sound/         효과음
    share/         엔딩 카드
    device/        화면 꺼짐 방지, 저장 가능 시험
    random/        난수 공급
  config/        난이도, 인형 목록, 기계 크기
  main.ts        조립(어댑터를 포트에 연결)
public/dolls/    인형 그림 PNG (교체 가능, 정사각형·투명 배경)
public/sounds/   효과음 + CREDITS.md
tests/           Vitest — 전수 검사, 시뮬레이션, 복원 테스트
```

### 핵심 인터페이스 (구현 시작 전 확정)

```ts
// core/types.ts
type PersonId = string;              // 내부 ID. 이름은 표시용
type DollLookId = string;            // 인형 외형 ID (주인과 무관)

type Command =
  | { type: 'startGame'; people: { id: PersonId; name: string }[] }
  | { type: 'startTurn'; picker: PersonId }
  | { type: 'move'; dir: 'left' | 'right' | 'stop' }
  | { type: 'drop' }                 // 버튼·키보드·타이머 만료 모두 이것
  | { type: 'pause' } | { type: 'resume' }
  | { type: 'animationDone' }
  | { type: 'newGame' };

type Phase = 'register' | 'chooseTurn' | 'controlling' | 'dropping' | 'revealing' | 'finished';

interface Assignment { picker: PersonId; giftOwner: PersonId; doll: DollLookId }

interface ConfirmedFacts {
  people: { id: PersonId; name: string }[];
  assignments: Assignment[];
  phase: Phase;
  currentPicker?: PersonId;
  failCount: number;
}

interface TurnScene {                // 주인 정보 없음
  dolls: { look: DollLookId; x: number; y: number }[];
  clawX: number;                     // 논리 좌표
  remainingMs: number;
}

interface GameState { facts: ConfirmedFacts; scene?: TurnScene; paused: boolean }

interface StepResult {
  state: GameState;
  outcome?: { success: boolean; assignment?: Assignment };  // drop 처리 시에만
}

// core/machine.ts — 순수 함수
function step(state: GameState, cmd: Command, randoms: number[], config: GameConfig): StepResult;

// core/assign.ts
function pickGiftOwner(facts: ConfirmedFacts, picker: PersonId, r: number): PersonId;
function validateFacts(facts: ConfirmedFacts): { ok: true } | { ok: false; reason: string };
```

```ts
// app/ports.ts
interface Snapshot { version: number; state: GameState }

interface StoragePort {
  save(s: Snapshot): void;                         // 동기, 키 하나 통째
  load(): Snapshot | null | 'corrupted';           // 내부에서 validateFacts 재사용
  canPersist(): boolean;                           // 시작 시 저장 가능 시험
}
interface RandomPort  { next(count: number): number[] }   // 0 이상 1 미만
interface SoundPort   { play(name: SoundName): void; unlock(): void; setEnabled(on: boolean): void }
interface SharePort   { prepare(assignments: Assignment[], people: Person[]): Promise<void>;
                        share(): Promise<'shared' | 'cancelled' | 'savedInstead'> }
interface DevicePort  { keepScreenOn(): Promise<void>; releaseScreen(): void }
interface PresenterPort {
  render(state: GameState): void;
  playOutcome(outcome: StepResult['outcome']): void;      // 완료 시 animationDone 명령 발행
}
interface TurnTimer { start(ms: number): void; stop(): void; pause(): void; resume(): void;
                      remainingMs(): number; onExpire(cb: () => void): void }
```

**컨트롤러 계약 규칙**
1. `step()` 결과에서 확정 사실이나 차례 장면이 바뀌었으면 `save()`를 먼저 호출하고, 그다음 `playOutcome()`과 `render()`를 호출한다.
2. 코어가 필요로 하는 난수는 컨트롤러가 `RandomPort`에서 받아 `step()`에 넘긴다. 코어는 난수를 만들지 않는다.
3. `pause` 명령을 받으면 `timer.remainingMs()`를 차례 장면에 넣어 즉시 저장한다.

### Phase 2 이후 (모임 이후)

| 항목 | 전제 조건 | 완료 기준 |
|------|---------|---------|
| 각자 폰으로 접속하기 (원격 조작) | Phase 1 완료, ADR-006 | 로직 수정 없이 원격 입력 어댑터만 추가 (M002) |
| 이번에 뺀 항목 복구 | 뺄 순서가 작동한 경우 | 해당 항목 동작 |
| 힌트 인형, 뺏기 찬스, 미션 인형 | 별도 설계 (Evolution Stage 0부터) | — |
| iOS Safari 대응 | — | iOS에서 한 판 완주 |

## 3. 테스트 작성 원칙

- 테스트 기준은 `docs/`의 ACAD 산출물, 특히 `validation-report.md`의 ADR과 이 문서의 완료 기준을 우선한다.
- 코어는 테스트와 함께 작성한다: 배정 전수 검사(2~6명), 1만 회 시뮬레이션(2~15명), 상태 전이, 판정(4번째 보장).
- 복원은 단계별 강제 종료 테스트로 검증한다: 각 단계에서 저장 → 새 컨트롤러로 불러오기 → 같은 상태인지 비교. 실패 횟수 이중 카운트 여부 확인.
- 화면·연출·기기 기능은 자동 테스트 대신 매일 저녁 폰 확인과 리허설 체크리스트로 검증한다.
- 기능 구현과 함께 최소 단위 테스트를 작성한다. 테스트를 나중에 작성하는 경우 해당 구현은 완료가 아니라 "테스트 보완 필요" 상태로 남긴다.
- 통합 테스트가 필요한 경우 Walking Skeleton 경로를 우선 검증한다.
- `run_checks`는 테스트 작성 여부를 판단하지 않고, 존재하는 테스트·린트·타입체크를 실행한다.
- 아키텍처 의존 규칙 검사(`npm run arch`)가 설정돼 있으면 `run_checks`가 함께 실행한다. arch 실패는 완료를 막지 않는다 — 위반을 보고하고 처리는 사용자가 결정한다.

### 아키텍처 준수 검사 설정 (Phase 1 단계 1)

- 규칙은 architecture.md Module 뷰 "의존 규칙"의 직역이다. 규칙마다 출처를 주석으로 남긴다.
  1. `src/core/**`는 `src/core/**` 외부와 외부 패키지(phaser 포함)를 import하지 않는다 — 의존 규칙 1
  2. `src/adapters/**`는 `src/core/**`를 import하지 않는다. 예외: `src/adapters/ui/**`의 `core/types`, `src/adapters/storage/**`의 `core/assign`(validateFacts) — 의존 규칙 2
  3. `src/app/**`는 `src/adapters/**`를 import하지 않는다 — 의존 규칙 3
  4. `phaser`는 `src/adapters/ui/**`, `src/adapters/sound/**`에서만 import — 의존 규칙 4
- 명령: `npm run arch`
- 카나리아 검증 필수: 실존하는 의존을 일부러 금지하는 규칙을 임시로 넣어 발화를 확인한 뒤 제거한다. TypeScript `import type`이 그래프에서 빠지지 않도록 `tsPreCompilationDeps`를 켠다.

## 4. 일정이 밀릴 때 뺄 순서 (조건부 승인 과제 1)

**작동 규칙**: 매일 저녁 확인이 안 되면 다음 날 아침 아래 순서대로 위에서부터 뺀다. 고민하지 않고 기계적으로 적용한다.

| 순서 | 빼는 것 | 대체 방법 | 영향 |
|:---:|-------|---------|------|
| 1 | 손맛 스트레치 | 미끄러짐 연출만 유지 | 없음 |
| 2 | 키보드 조작 | 노트북에서 화면 조이스틱을 마우스로 조작 | 대체 경로 불편 |
| 3 | 새 버전 안내창 | 리허설 후 직접 재설치 + 버전 번호 확인 | 없음 |
| 4 | 인형 6종 | 3종 + 색 변형으로 6가지 외형 | 다양성 감소 |
| 5 | 효과음 전체 | 드럼롤과 공개음만 유지 | 분위기 감소 |
| 6 | 엔딩 카드 공유 | 엔딩 화면 유지 + 폰 스크린샷으로 공유 | 공유 한 단계 증가 |

**절대 빼지 않는 것**

| 항목 | 이유 |
|------|------|
| 배정 무결성(완료 가능 검사) | S001 — 게임 성립 조건 |
| 복원 + 일시정지 + 계속하기 | A001, 사용자 요구 |
| 오프라인 설치 | A002 |
| 20초 자동 하강, 4번째 보장 | F004 — 진행 시간 보장 |
| 터치 조이스틱 조작 | 핵심 재미 |
| 캡슐 공개 연출 (최소 버전) | 핵심 재미 |
| 엔딩 화면 (인형 + 이름표) | 핵심 재미 |

## 5. 12/11 리허설 체크리스트

| # | 확인 항목 | 관련 |
|---|---------|------|
| 1 | 폰 앱 버전 번호가 최종 배포 번호와 같은가 | R004, A3 |
| 2 | 비행기 모드로 이름 등록부터 엔딩 카드까지 한 판 완주 | A002, R003 |
| 3 | 조작 중 전화 받기 / 다른 앱 갔다 오기 → 같은 장면으로 "계속하기" | ADR-007 |
| 4 | 공개 연출 중 앱 완전 종료 → 다시 열면 같은 결과 | S003, A001 |
| 5 | 실제 TV 미러링 → 지연과 3m 가독성 확인, 안 되면 노트북 HDMI | A1, A2, U002 |
| 6 | 난이도 5~10회 시도 → 성공률 30~50%, 아니면 설정값 조정 | U005, R008 |
| 7 | 처음 보는 사람에게 폰을 넘겨 30초 안에 조작하는지 | U001 |
| 8 | 엔딩 카드를 단톡방(또는 나에게 보내기)으로 공유 | F006 |
| 9 | 노트북에도 설치하고 한 판 실행 | R012 |
| 10 | 리허설 진행 상태를 새 게임으로 초기화, 폰 충전 | 운영 |
