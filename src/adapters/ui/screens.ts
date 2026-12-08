// HTML 화면들 — 컨트롤러 상태를 읽어 단계별 화면을 보여 준다. 상태를 직접 바꾸지 않고 명령만 보낸다.
import type { GameController } from '../../app/controller';
import type { GameState, Person } from '../../core/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export class Screens {
  private readonly overlay = $<HTMLDivElement>('overlay');
  private readonly controls = $<HTMLDivElement>('controls');
  private readonly turnLabel = $<HTMLDivElement>('turn-label');
  private readonly attempts = $<HTMLDivElement>('attempts');
  private readonly timerEl = $<HTMLDivElement>('timer');
  private draftNames: string[] = ['', '', ''];
  private revealShowing = false;
  private ctrl!: GameController;

  constructor(private readonly maxAttempts: number) {}

  bind(ctrl: GameController): void {
    this.ctrl = ctrl;
  }

  private nameOf(state: GameState, id?: string): string {
    return state.facts.people.find((p) => p.id === id)?.name ?? '';
  }

  setTimer(ms: number): void {
    const sec = Math.ceil(ms / 1000);
    this.timerEl.textContent = `⏱ ${sec}`;
    this.timerEl.classList.toggle('warn', sec <= 5);
  }

  render(state: GameState): void {
    const { phase, currentPicker, failCount } = state.facts;
    const controlling = phase === 'controlling' && !state.paused;
    this.controls.classList.toggle('on', controlling);

    if (phase === 'controlling' || phase === 'dropping' || phase === 'revealing') {
      this.turnLabel.textContent = `🎁 ${this.nameOf(state, currentPicker)} 차례`;
      const left = Math.max(1, this.maxAttempts - failCount);
      this.attempts.textContent = left === 1 ? '⭐ 이번엔 꼭 잡혀요!' : `남은 기회 ${left}`;
    } else {
      this.turnLabel.textContent = '';
      this.attempts.textContent = '';
      this.timerEl.textContent = '';
    }

    if (this.revealShowing) return;

    switch (phase) {
      case 'register':
        return this.showRegister();
      case 'chooseTurn':
        return this.showChooseTurn(state);
      case 'controlling':
        return state.paused ? this.showPaused() : this.hide();
      case 'dropping':
      case 'revealing':
        return this.hide();
      case 'finished':
        return this.showFinished(state);
    }
  }

  hide(): void {
    this.overlay.classList.remove('on');
    this.overlay.innerHTML = '';
  }

  private show(html: string): void {
    this.overlay.innerHTML = html;
    this.overlay.classList.add('on');
  }

  private showRegister(): void {
    const rows = this.draftNames
      .map(
        (n, i) =>
          `<div class="name-row"><input data-i="${i}" maxlength="10" placeholder="이름 ${i + 1}" value="${esc(n)}" />` +
          `<button data-del="${i}" aria-label="삭제">×</button></div>`,
      )
      .join('');
    this.show(`<div class="panel">
      <h1>🎄 선물 교환 인형 뽑기</h1>
      <p>참가자 이름을 입력해 주세요. (2~15명)</p>
      <div class="names">${rows}</div>
      <div class="error" id="reg-error"></div>
      <div class="row">
        <button class="btn" id="add-name">+ 사람 추가</button>
        <button class="btn primary" id="start-game">게임 시작</button>
      </div></div>`);

    this.overlay.querySelectorAll<HTMLInputElement>('input[data-i]').forEach((input) => {
      input.addEventListener('input', () => (this.draftNames[Number(input.dataset.i)] = input.value));
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('button[data-del]').forEach((b) => {
      b.addEventListener('click', () => {
        this.draftNames.splice(Number(b.dataset.del), 1);
        this.showRegister();
      });
    });
    $('add-name').addEventListener('click', () => {
      this.draftNames.push('');
      this.showRegister();
    });
    $('start-game').addEventListener('click', () => {
      const people: Person[] = this.draftNames
        .filter((n) => n.trim())
        .map((name) => ({ id: crypto.randomUUID(), name: name.trim() }));
      const check = this.ctrl.validatePeople(people);
      if (!check.ok) {
        $('reg-error').textContent = check.reason;
        return;
      }
      this.ctrl.dispatch({ type: 'startGame', people });
    });
  }

  private resultsList(state: GameState): string {
    if (state.facts.assignments.length === 0) return '';
    const items = state.facts.assignments
      .map((a) => `<li>${esc(this.nameOf(state, a.picker))}가 뽑은 → 🎁 ${esc(this.nameOf(state, a.giftOwner))}의 선물</li>`)
      .join('');
    return `<ul class="results">${items}</ul>`;
  }

  private showChooseTurn(state: GameState): void {
    const picked = new Set(state.facts.assignments.map((a) => a.picker));
    const buttons = state.facts.people
      .filter((p) => !picked.has(p.id))
      .map((p) => `<button class="btn green" data-pick="${p.id}">${esc(p.name)}</button>`)
      .join('');
    this.show(`<div class="panel">
      <h2>누가 뽑을까요?</h2>
      <div class="pickers">${buttons}</div>
      ${this.resultsList(state)}
      <div class="row" style="margin-top:12px"><button class="btn" id="new-game">새 게임</button></div>
      </div>`);
    this.overlay.querySelectorAll<HTMLButtonElement>('button[data-pick]').forEach((b) => {
      b.addEventListener('click', () => this.ctrl.dispatch({ type: 'startTurn', picker: b.dataset.pick! }));
    });
    this.bindNewGame();
  }

  private showPaused(): void {
    this.show(`<div class="panel" style="text-align:center">
      <h2>잠깐 멈췄어요</h2>
      <p>같은 자리에서 이어서 할 수 있어요.</p>
      <button class="btn primary" id="resume">계속하기</button></div>`);
    $('resume').addEventListener('click', () => this.ctrl.dispatch({ type: 'resume' }));
  }

  private showFinished(state: GameState): void {
    this.show(`<div class="panel">
      <h2>🎄 모두 뽑았어요!</h2>
      ${this.resultsList(state)}
      <div class="row" style="margin-top:12px"><button class="btn" id="new-game">새 게임</button></div>
      </div>`);
    this.bindNewGame();
  }

  private bindNewGame(): void {
    $('new-game')?.addEventListener('click', () => {
      // Phase 1에서 2단계 확인 화면으로 교체 (R007)
      if (window.confirm('지금까지의 결과가 모두 지워집니다. 새 게임을 시작할까요?')) {
        this.draftNames = ['', '', ''];
        this.ctrl.newGame();
      }
    });
  }

  /** 공개 연출: 드럼롤 → 이름 */
  showReveal(state: GameState, done: () => void): void {
    const last = state.facts.assignments[state.facts.assignments.length - 1];
    if (!last) return done();
    this.revealShowing = true;
    this.show(`<div class="reveal"><div class="sub">두구두구두구…</div></div>`);
    setTimeout(() => {
      this.show(`<div class="reveal">
        <div class="sub">${esc(this.nameOf(state, last.picker))}가 뽑은 인형은</div>
        <div class="big">${esc(this.nameOf(state, last.giftOwner))}의 선물!</div></div>`);
      setTimeout(() => {
        this.revealShowing = false;
        done();
      }, 3000);
    }, 1500);
  }

  /** 꽝 연출: 드럼롤 → 꽝 카드 → 같은 사람 다시 도전 (ADR-013) */
  showDud(done: () => void): void {
    this.revealShowing = true;
    this.show(`<div class="reveal"><div class="sub">두구두구두구…</div></div>`);
    setTimeout(() => {
      this.show(`<div class="reveal">
        <div class="big">꽝!</div>
        <div class="sub">아깝다! 다시 도전!</div></div>`);
      setTimeout(() => {
        this.revealShowing = false;
        done();
      }, 2000);
    }, 1200);
  }

  showCorrupted(onReset: () => void): void {
    this.show(`<div class="panel"><h2>저장된 게임을 이어갈 수 없어요</h2>
      <p>저장된 데이터가 손상되었어요. 새 게임을 시작해 주세요.</p>
      <button class="btn primary" id="reset">새 게임</button></div>`);
    $('reset').addEventListener('click', onReset);
  }
}
