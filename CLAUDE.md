<!-- Claude Code -->
# 인형 뽑기 선물 교환 앱 프로젝트

## 설계 문서
이 프로젝트는 ACAD 방법론으로 설계되었습니다.
설계 문서 5개는 `docs/` 디렉토리에 있습니다:
- docs/arch-story.md
- docs/architecture-drivers.md
- docs/architecture.md (Refined Architecture 반영본)
- docs/validation-report.md
- docs/implementation-plan.md

## 시작 지침
docs/implementation-plan.md의 Walking Skeleton(WS-1~6)부터 시작해 의존성 기반 구현 순서대로 진행한다. 오늘(12/8) 목표는 WS-6까지 완료하고 진행자 Android 폰에서 설치 → 비행기 모드 완주 → 공개 중 새로고침 시 같은 결과를 확인하는 것이다. 일정이 밀리면 implementation-plan.md 4절 "뺄 순서"를 위에서부터 적용하고, "절대 빼지 않는 것"은 건드리지 않는다.

## 아키텍처 준수 원칙
- src/core/는 순수 로직으로만 작성한다. Phaser, DOM, localStorage, Date/시계, Math.random/crypto를 import하거나 호출하지 않는다. 난수는 컨트롤러가 RandomPort에서 받아 step()에 인자로 넘긴다 (ADR-001).
- 인형의 주인(giftOwner)은 drop 처리에서 잡기가 성공한 순간에만 pickGiftOwner()로 결정한다. 잡기 전 어떤 상태·저장 데이터·화면에도 주인 정보를 두지 않는다. pickGiftOwner는 본인 제외, 미배정 중, '남은 사람이 완료 가능한가' 검사를 통과한 후보에서 고른다 (ADR-004, AD-S001/S002).
- 게임 컨트롤러는 step() 결과에서 확정 사실이나 차례 장면이 바뀌면 반드시 StoragePort.save()를 먼저 호출하고, 그다음 playOutcome()/render()를 호출한다. 저장은 localStorage 키 하나에 버전 번호와 함께 통째로 동기 저장한다 (ADR-003, AD-S003).
- 성공·실패는 코어의 판정 규칙(하강 위치와 판정 영역 거리 기반 확률, 4번째 시도 무조건 성공)이 정하고, 연출·물리는 결과를 받아 재생만 한다. 손맛용 물리는 연출 모듈 안에서만 쓰고 판정에 영향을 주지 않는다 (ADR-005).
- 터치, 키보드, 20초 타이머, 앱 생명주기 감시는 모두 공통 Command(move/drop/pause/resume 등)로만 컨트롤러에 전달한다. 타이머 만료는 'drop' 명령을 보낸다. 상태 머신은 'controlling'이 아니거나 paused이면 move/drop을 무시한다 (ADR-002, ADR-006).
- 화면이 가려지면(visibilitychange) 즉시 일시정지하고 차례 장면(인형 배치, 집게 위치, 남은 시간)을 저장한다. 복귀·재시작 시 같은 장면에서 '계속하기' + 3초로 재개한다. 타이머는 시각 기반으로 멈춘 시간을 제외한다 (ADR-007, ADR-008).
- 인형 그림은 산타 모자를 쓴 원본 캐릭터로만 만든다. 기존 저작권 캐릭터를 그리거나 닮게 만들지 않는다. 그림은 public/dolls/의 교체 가능한 PNG로 두고, 판정 영역은 그림이 아니라 config의 반지름 값을 따른다 (ADR-011).

## ACAD 워크플로
"ACAD", "ACAD 스타일로", "아키텍처 설계" 언급 시 반드시 `start_acad_workflow` tool을 먼저 호출한다.

## 테스트 작성 원칙
docs/implementation-plan.md의 테스트 작성 원칙을 따른다.
기능 구현은 관련 테스트 또는 테스트 보완 TODO 없이 완료로 간주하지 않는다.
