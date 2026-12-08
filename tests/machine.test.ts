// 상태 머신 기본 전이, 판정(4번째 보장), 일시정지, 복원 정규화
import { describe, expect, it } from 'vitest';
import { gameConfig as config } from '../src/config/game';
import { validateFacts } from '../src/core/assign';
import { initialState, normalizeForResume, RANDOMS_PER_STEP, step } from '../src/core/machine';
import type { Command, GameState } from '../src/core/types';

/** r 고정 난수 배열 */
const fixed = (r: number) => Array(RANDOMS_PER_STEP).fill(r);
/** drop용: 첫 값 = 잡기 판정, 둘째 값 = 꽝 판정 */
const seq = (grab: number, dud: number) => [grab, dud, ...fixed(0.5)].slice(0, RANDOMS_PER_STEP);
const GIFT = seq(0.0, 0.99); // 잡고, 꽝 아님
const DUD = seq(0.0, 0.0); // 잡았지만 꽝
const MISS = seq(0.99, 0.99); // 놓침
const run = (s: GameState, cmd: Command, r: number | number[] = 0.5) =>
  step(s, cmd, Array.isArray(r) ? r : fixed(r), config);

const three = [
  { id: 'a', name: '민지' },
  { id: 'b', name: '준호' },
  { id: 'c', name: '서연' },
];

function started(): GameState {
  return run(initialState(), { type: 'startGame', people: three }).state;
}

function turn(picker = 'a'): GameState {
  return run(started(), { type: 'startTurn', picker }).state;
}

/** 집게를 가장 가까운 인형 위로 옮긴다 */
function aimAt(s: GameState, index = 0): GameState {
  const target = s.scene!.dolls[index].x;
  let cur = s;
  for (let i = 0; i < 200 && Math.abs(cur.scene!.clawX - target) > config.machine.clawStep / 2; i++) {
    cur = run(cur, { type: 'move', dir: cur.scene!.clawX < target ? 'right' : 'left' }).state;
  }
  return cur;
}

describe('상태 머신', () => {
  it('이름 등록 → 차례 선택', () => {
    const s = started();
    expect(s.facts.phase).toBe('chooseTurn');
    expect(s.facts.people).toHaveLength(3);
  });

  it('잘못된 명단(1명, 중복 이름)은 무시한다', () => {
    expect(run(initialState(), { type: 'startGame', people: [three[0]] }).state.facts.phase).toBe('register');
    const dup = [three[0], { id: 'x', name: '민지 ' }];
    expect(run(initialState(), { type: 'startGame', people: dup }).state.facts.phase).toBe('register');
  });

  it('차례 시작: 바닥은 고정 개수로 꽉 차고 주인 정보는 어디에도 없다 (ADR-013)', () => {
    const s = turn('a');
    expect(s.facts.phase).toBe('controlling');
    expect(s.scene!.dolls).toHaveLength(config.machine.floorCount);
    expect(JSON.stringify(s)).not.toMatch(/giftOwner/);
    expect(s.facts.assignments).toHaveLength(0);
  });

  it('조작 중이 아닐 때 move/drop은 무시한다', () => {
    const s = started();
    expect(run(s, { type: 'drop' }).state).toBe(s);
    expect(run(s, { type: 'move', dir: 'right' }).state).toBe(s);
  });

  it('인형 위에서 난수가 낮으면 성공 → 공개 중, 배정 확정', () => {
    const s = aimAt(turn('a'));
    const r = run(s, { type: 'drop' }, GIFT);
    expect(r.outcome?.success).toBe(true);
    expect(r.state.facts.phase).toBe('revealing');
    expect(r.state.facts.assignments).toHaveLength(1);
    expect(r.state.facts.assignments[0].giftOwner).not.toBe('a');
    expect(validateFacts(r.state.facts).ok).toBe(true);
  });

  it('잡았지만 꽝: 실패 1번, 배정 없음, 잡은 물건은 바닥에서 빠짐 (ADR-013)', () => {
    const s = aimAt(turn('a'));
    const r = run(s, { type: 'drop' }, DUD);
    expect(r.outcome?.dud).toBe(true);
    expect(r.outcome?.success).toBe(false);
    expect(r.state.facts.phase).toBe('dropping');
    expect(r.state.facts.failCount).toBe(1);
    expect(r.state.facts.assignments).toHaveLength(0);
    expect(r.state.scene!.dolls).toHaveLength(config.machine.floorCount - 1);
  });

  it('꽝 3번이어도 4번째는 반드시 선물 (꽝 난수여도)', () => {
    let s = turn('a');
    for (let i = 0; i < 3; i++) {
      s = aimAt(s);
      const r = run(s, { type: 'drop' }, DUD);
      expect(r.outcome?.dud).toBe(true);
      s = run(r.state, { type: 'animationDone' }).state;
    }
    const last = run(s, { type: 'drop' }, DUD);
    expect(last.outcome?.success).toBe(true);
    expect(last.outcome?.dud).toBeFalsy();
    expect(last.state.facts.assignments).toHaveLength(1);
  });

  it('3번 실패하면 4번째는 어디에 내려도 반드시 잡힌다 (AD-F004)', () => {
    let s = turn('a');
    for (let i = 0; i < 3; i++) {
      const r = run(s, { type: 'drop' }, MISS); // 높은 난수 = 실패
      expect(r.outcome?.success).toBe(false);
      expect(r.state.facts.phase).toBe('dropping');
      s = run(r.state, { type: 'animationDone' }).state;
      expect(s.facts.phase).toBe('controlling');
      expect(s.scene!.remainingMs).toBe(config.turnMs);
    }
    expect(s.facts.failCount).toBe(3);
    const last = run(s, { type: 'drop' }, MISS);
    expect(last.outcome?.success).toBe(true);
    expect(last.state.facts.phase).toBe('revealing');
  });

  it('하강 중 연타는 무시한다 (이중 하강 방지)', () => {
    const r = run(turn('a'), { type: 'drop' }, MISS);
    expect(r.state.facts.phase).toBe('dropping');
    expect(run(r.state, { type: 'drop' }).state).toBe(r.state);
  });

  it('공개 연출이 끝나면 다음 차례 선택, 전원이 끝나면 완료', () => {
    let s = started();
    for (const picker of ['a', 'b', 'c']) {
      s = run(s, { type: 'startTurn', picker }).state;
      s = run(aimAt(s), { type: 'drop' }, GIFT).state;
      expect(s.facts.phase).toBe('revealing');
      s = run(s, { type: 'animationDone' }).state;
    }
    expect(s.facts.phase).toBe('finished');
    expect(validateFacts(s.facts).ok).toBe(true);
  });

  it('일시정지 중에는 조작이 무시되고, 남은 시간이 장면에 기록된다', () => {
    const p = run(turn('a'), { type: 'pause', remainingMs: 12_345 }).state;
    expect(p.paused).toBe(true);
    expect(p.scene!.remainingMs).toBe(12_345);
    expect(run(p, { type: 'drop' }).state).toBe(p);
    expect(run(p, { type: 'move', dir: 'right' }).state).toBe(p);
    const resumed = run(p, { type: 'resume' }).state;
    expect(resumed.paused).toBe(false);
    expect(resumed.scene!.dolls).toEqual(p.scene!.dolls); // 같은 배치
  });
});

describe('복원 정규화 (복원 규칙 표)', () => {
  it('조작 중 → 같은 장면으로 일시정지', () => {
    const s = aimAt(turn('a'));
    const n = normalizeForResume(s, config);
    expect(n.paused).toBe(true);
    expect(n.scene).toEqual(s.scene);
  });

  it('하강 중 → 실패 횟수는 그대로, 다음 시도 대기', () => {
    const d = run(turn('a'), { type: 'drop' }, MISS).state;
    const n = normalizeForResume(d, config);
    expect(n.facts.phase).toBe('controlling');
    expect(n.facts.failCount).toBe(1); // 다시 세지 않음
    expect(n.paused).toBe(true);
  });

  it('공개 중 → 같은 결과 유지', () => {
    const r = run(aimAt(turn('a')), { type: 'drop' }, GIFT).state;
    const n = normalizeForResume(JSON.parse(JSON.stringify(r)), config);
    expect(n.facts.phase).toBe('revealing');
    expect(n.facts.assignments).toEqual(r.facts.assignments);
  });
});
