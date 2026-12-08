// 상태 머신 (ADR-002): 6단계와 허용된 전이. 허용되지 않은 명령은 상태를 바꾸지 않는다.
// step()은 순수 함수다. 같은 (상태, 명령, 난수, 설정)이면 항상 같은 결과.

import { pickGiftOwner, remainingPickers } from './assign';
import { judgeDrop } from './judge';
import type {
  Command,
  ConfirmedFacts,
  GameConfig,
  GameState,
  Person,
  PlacedDoll,
  StepResult,
  TurnScene,
} from './types';

/** 컨트롤러가 매 step마다 RandomPort에서 받아 넘기는 난수 개수 */
export const RANDOMS_PER_STEP = 64;

class RandomCursor {
  private i = 0;
  constructor(private readonly values: number[]) {}
  next(): number {
    if (this.i >= this.values.length) throw new Error('난수가 부족합니다');
    return this.values[this.i++];
  }
}

export function initialState(): GameState {
  return {
    facts: { people: [], assignments: [], phase: 'register', failCount: 0 },
    paused: false,
  };
}

export type PeopleCheck = { ok: true } | { ok: false; reason: string };

/** 이름 등록 검증 (S1). 화면도 같은 함수를 쓴다 */
export function validatePeople(people: Person[], config: GameConfig): PeopleCheck {
  if (people.length < config.minPeople) return { ok: false, reason: `최소 ${config.minPeople}명이 필요해요` };
  if (people.length > config.maxPeople) return { ok: false, reason: `최대 ${config.maxPeople}명까지 가능해요` };
  if (people.some((p) => !p.name.trim())) return { ok: false, reason: '빈 이름이 있어요' };
  const names = people.map((p) => p.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) return { ok: false, reason: '같은 이름이 있어요' };
  if (new Set(people.map((p) => p.id)).size !== people.length) return { ok: false, reason: '중복 ID' };
  return { ok: true };
}

function layoutDolls(count: number, rnd: RandomCursor, config: GameConfig): PlacedDoll[] {
  // 바닥을 앞줄·뒷줄 두 줄로 꽉 채운다 (ADR-013). 외형은 무작위이며 주인·꽝 여부와 무관하다 (AD-S002)
  const specs = config.dolls.map((d) => d.look);
  const { dollAreaMinX, dollAreaMaxX, floorY, backRowOffsetY } = config.machine;
  const perRow = Math.ceil(count / 2);
  const slot = (dollAreaMaxX - dollAreaMinX) / Math.max(perRow, 1);
  const dolls: PlacedDoll[] = [];
  for (let i = 0; i < count; i++) {
    const back = i >= perRow; // 뒷줄은 반 칸 어긋나게
    const col = back ? i - perRow : i;
    const jitter = (rnd.next() - 0.5) * slot * 0.3;
    const look = specs[Math.floor(rnd.next() * specs.length)];
    const x = dollAreaMinX + slot * (col + (back ? 1 : 0.5)) + jitter;
    dolls.push({
      look,
      x: Math.round(Math.min(dollAreaMaxX, Math.max(dollAreaMinX, x))),
      y: back ? floorY - backRowOffsetY : floorY,
    });
  }
  // 뒷줄을 먼저 그리도록 뒷줄이 배열 앞에 오게 정렬
  return dolls.sort((a, b) => a.y - b.y);
}

const same = (state: GameState): StepResult => ({ state });

export function step(state: GameState, cmd: Command, randoms: number[], config: GameConfig): StepResult {
  const rnd = new RandomCursor(randoms);
  const { facts } = state;

  if (cmd.type === 'newGame') return { state: initialState() };

  switch (facts.phase) {
    case 'register': {
      if (cmd.type !== 'startGame') return same(state);
      if (!validatePeople(cmd.people, config).ok) return same(state);
      const people = cmd.people.map((p) => ({ id: p.id, name: p.name.trim() }));
      return {
        state: { facts: { people, assignments: [], phase: 'chooseTurn', failCount: 0 }, paused: false },
      };
    }

    case 'chooseTurn': {
      if (cmd.type !== 'startTurn') return same(state);
      if (!remainingPickers(facts).includes(cmd.picker)) return same(state);
      const scene: TurnScene = {
        dolls: layoutDolls(config.machine.floorCount, rnd, config),
        clawX: config.machine.clawStartX,
        remainingMs: config.turnMs,
      };
      return {
        state: {
          facts: { ...facts, phase: 'controlling', currentPicker: cmd.picker, failCount: 0 },
          scene,
          paused: false,
        },
      };
    }

    case 'controlling': {
      if (!state.scene || !facts.currentPicker) return same(state);
      if (cmd.type === 'pause') return pause(state, cmd.remainingMs);
      if (state.paused) {
        return cmd.type === 'resume' ? { state: { ...state, paused: false } } : same(state);
      }
      if (cmd.type === 'move') {
        if (cmd.dir === 'stop') return same(state);
        const { clawMinX, clawMaxX, clawStep } = config.machine;
        const dx = cmd.dir === 'left' ? -clawStep : clawStep;
        const clawX = Math.min(clawMaxX, Math.max(clawMinX, state.scene.clawX + dx));
        return { state: { ...state, scene: { ...state.scene, clawX } } };
      }
      if (cmd.type === 'drop') return drop(state, rnd, config);
      return same(state);
    }

    case 'dropping': {
      if (cmd.type === 'pause') return pause(state, state.scene?.remainingMs ?? config.turnMs);
      if (cmd.type === 'resume') return { state: { ...state, paused: false } };
      if (cmd.type !== 'animationDone' || !state.scene) return same(state);
      // 실패 연출이 끝나면 다음 시도: 집게는 출발 위치, 시간은 다시 20초
      return {
        state: {
          facts: { ...facts, phase: 'controlling' },
          scene: { ...state.scene, clawX: config.machine.clawStartX, remainingMs: config.turnMs },
          paused: false,
        },
      };
    }

    case 'revealing': {
      if (cmd.type === 'pause') return { state: { ...state, paused: true } };
      if (cmd.type === 'resume') return { state: { ...state, paused: false } };
      if (cmd.type !== 'animationDone') return same(state);
      const done = facts.assignments.length === facts.people.length;
      const next: ConfirmedFacts = {
        ...facts,
        phase: done ? 'finished' : 'chooseTurn',
        currentPicker: undefined,
        failCount: 0,
      };
      return { state: { facts: next, paused: false } };
    }

    case 'finished':
      return same(state);
  }
}

function pause(state: GameState, remainingMs: number): StepResult {
  const scene = state.scene ? { ...state.scene, remainingMs: Math.max(0, Math.round(remainingMs)) } : undefined;
  return { state: { ...state, scene, paused: true } };
}

function drop(state: GameState, rnd: RandomCursor, config: GameConfig): StepResult {
  const scene = state.scene!;
  const facts = state.facts;
  const picker = facts.currentPicker!;
  const attempt = facts.failCount + 1;
  const judged = judgeDrop(scene.dolls, scene.clawX, attempt, rnd.next(), rnd.next(), config);

  if (judged.dud && judged.dollIndex !== undefined) {
    // 꽝: 잡은 물건은 출구로 빠지고, 실패 1번으로 센다 (ADR-013)
    const dolls = scene.dolls.filter((_, i) => i !== judged.dollIndex);
    return {
      state: {
        facts: { ...facts, phase: 'dropping', failCount: facts.failCount + 1 },
        scene: { ...scene, dolls },
        paused: false,
      },
      outcome: { success: false, dud: true, dropX: scene.clawX, dollIndex: judged.dollIndex },
    };
  }

  if (judged.success && judged.dollIndex !== undefined) {
    // 이 순간에만 주인을 정한다 (ADR-004)
    const giftOwner = pickGiftOwner(facts, picker, rnd.next());
    const assignment = { picker, giftOwner, doll: scene.dolls[judged.dollIndex].look };
    return {
      state: {
        facts: { ...facts, assignments: [...facts.assignments, assignment], phase: 'revealing' },
        scene,
        paused: false,
      },
      outcome: { success: true, dropX: scene.clawX, dollIndex: judged.dollIndex, assignment },
    };
  }

  return {
    state: { facts: { ...facts, phase: 'dropping', failCount: facts.failCount + 1 }, scene, paused: false },
    outcome: { success: false, dropX: scene.clawX, dollIndex: judged.dollIndex },
  };
}

/**
 * 저장본에서 다시 열었을 때의 상태 정규화 (복원 규칙 표, ADR-003/007)
 * - 조작 중 → 같은 장면으로 일시정지
 * - 하강 중(실패 연출) → 실패는 이미 반영됨. 다음 시도 대기(일시정지)
 * - 공개 중 → 같은 결과로 공개 연출 재생
 */
export function normalizeForResume(state: GameState, config: GameConfig): GameState {
  const { facts } = state;
  switch (facts.phase) {
    case 'controlling':
      return { ...state, paused: true };
    case 'dropping':
      return {
        facts: { ...facts, phase: 'controlling' },
        scene: state.scene
          ? { ...state.scene, clawX: config.machine.clawStartX, remainingMs: config.turnMs }
          : undefined,
        paused: true,
      };
    case 'revealing':
      return { ...state, paused: false };
    default:
      return { ...state, paused: false };
  }
}
