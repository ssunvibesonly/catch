// HTML 화면 — 양옆 패널(지금 차례, 뽑은 선물), 받침대 안내, 팝업(등록·차례 선택·결과·일시정지·엔딩).
// 컨트롤러 상태를 읽어 그리기만 하고, 상태 변경은 명령으로만 요청한다.
import type { GameController } from '../../app/controller';
import { dollNames, dollUrl } from '../../config/game';
import type { Assignment, GameState, Person } from '../../core/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** 받침이 있으면 "이가", 없으면 "가" */
function ga(name: string): string {
  const last = name.charCodeAt(name.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return `${name}가`;
  return (last - 0xac00) % 28 === 0 ? `${name}가` : `${name}이가`;
}

export class Screens {
  private readonly overlay = $<HTMLDivElement>('overlay');
  private readonly status = $<HTMLParagraphElement>('status');
  private readonly turnCard = $<HTMLDivElement>('turn-card');
  private readonly dropBtn = $<HTMLButtonElement>('btn-drop');
  private readonly joystick = $<HTMLButtonElement>('joystick');
  private draftNames: string[] = ['', '', ''];
  private modalBusy = false; // 공개·꽝 연출 중에는 단계 화면으로 덮어쓰지 않는다
  private confirmNewGame = false;
  private ctrl!: GameController;
  private last?: GameState;

  constructor(
    private readonly maxAttempts: number,
    private readonly turnMs: number,
  ) {}

  bind(ctrl: GameController): void {
    this.ctrl = ctrl;
    $('btn-home').addEventListener('click', () => {
      this.confirmNewGame = true;
      if (this.last) this.render(this.last);
    });
  }

  private nameOf(state: GameState, id?: string): string {
    return state.facts.people.find((p) => p.id === id)?.name ?? '';
  }

  setTimer(ms: number): void {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    $('timer-text').textContent = `${sec}초`;
    const bar = $('timer-bar');
    bar.style.width = `${Math.max(0, Math.min(100, (ms / this.turnMs) * 100))}%`;
    bar.classList.toggle('warn', sec <= 5);
  }

  render(state: GameState): void {
    this.last = state;
    const { phase, currentPicker, failCount } = state.facts;
    const inTurn = phase === 'controlling' || phase === 'dropping' || phase === 'revealing';

    // 왼쪽: 지금 차례
    this.turnCard.hidden = !inTurn;
    if (inTurn) {
      $('turn-name').textContent = this.nameOf(state, currentPicker);
      const left = Math.max(1, this.maxAttempts - failCount);
      $('chance-dots').innerHTML = Array.from({ length: this.maxAttempts }, (_, i) =>
        `<i class="dot${i < this.maxAttempts - left ? ' used' : ''}"></i>`,
      ).join('');
    }

    // 오른쪽: 뽑은 선물
    $('history-list').innerHTML = state.facts.assignments
      .slice()
      .reverse()
      .map((a) => `<li><span>${esc(this.nameOf(state, a.picker))}</span><b>${esc(this.nameOf(state, a.giftOwner))}의 선물</b></li>`)
      .join('');
    const picked = new Set(state.facts.assignments.map((a) => a.picker));
    const remaining = state.facts.people.filter((p) => !picked.has(p.id));
    $('remain-text').textContent =
      phase === 'register' ? '아직 시작 전이에요' : remaining.length ? `남은 사람 ${remaining.length}명` : '모두 뽑았어요!';

    // 받침대: 버튼과 안내
    const canControl = phase === 'controlling' && !state.paused;
    this.dropBtn.disabled = !canControl;
    this.joystick.disabled = !canControl;
    this.status.textContent = this.statusText(state);

    if (this.confirmNewGame) return this.showConfirmNewGame();
    if (this.modalBusy) return;

    switch (phase) {
      case 'register':
        return this.showRegister();
      case 'chooseTurn':
        return this.showChooseTurn(state);
      case 'controlling':
        return state.paused ? this.showPaused(state) : this.hide();
      case 'dropping':
      case 'revealing':
        return this.hide();
      case 'finished':
        return this.showFinished(state);
    }
  }

  private statusText(state: GameState): string {
    const name = this.nameOf(state, state.facts.currentPicker);
    switch (state.facts.phase) {
      case 'register':
        return '친구들과 함께 선물을 뽑아보세요!';
      case 'chooseTurn':
        return '누가 뽑을지 골라 주세요';
      case 'controlling':
        if (state.paused) return '잠깐 멈췄어요';
        return state.facts.failCount >= this.maxAttempts - 1
          ? `${name} 차례! 이번엔 꼭 선물이 나와요`
          : `${name} 차례예요. 조이스틱으로 움직이고 뽑기 시작을 눌러요!`;
      case 'dropping':
        return '집게가 내려가요…';
      case 'revealing':
        return '두근두근…';
      case 'finished':
        return '모든 선물의 주인이 정해졌어요!';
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

  // ── 이름 등록 ──
  private showRegister(): void {
    const rows = this.draftNames
      .map(
        (n, i) =>
          `<label class="name-row"><input data-i="${i}" maxlength="8" placeholder="이름 ${i + 1}" value="${esc(n)}" aria-label="이름 ${i + 1}" />` +
          `<button data-del="${i}" aria-label="이름 ${i + 1} 삭제">×</button></label>`,
      )
      .join('');
    this.show(`<div class="dialog">
      <span class="eyebrow">CHRISTMAS PARTY</span>
      <h2>누가 함께하나요?</h2>
      <p>참가자 이름을 적어 주세요. 2명부터 15명까지 함께할 수 있어요.</p>
      <div class="names">${rows}<button class="add-name" id="add-name">+ 친구 추가</button></div>
      <div class="error" id="reg-error"></div>
      <button class="btn gold full" id="start-game">게임 시작</button>
    </div>`);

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
      const inputs = this.overlay.querySelectorAll<HTMLInputElement>('input[data-i]');
      inputs[inputs.length - 1]?.focus();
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

  // ── 차례 선택 ──
  private showChooseTurn(state: GameState): void {
    const picked = new Set(state.facts.assignments.map((a) => a.picker));
    const buttons = state.facts.people
      .filter((p) => !picked.has(p.id))
      .map((p) => `<button class="btn gold" data-pick="${p.id}">${esc(p.name)}</button>`)
      .join('');
    this.show(`<div class="dialog wide">
      <span class="eyebrow">NEXT TURN</span>
      <h2>누가 뽑을까요?</h2>
      <div class="pickers">${buttons}</div>
    </div>`);
    this.overlay.querySelectorAll<HTMLButtonElement>('button[data-pick]').forEach((b) => {
      b.addEventListener('click', () => this.ctrl.dispatch({ type: 'startTurn', picker: b.dataset.pick! }));
    });
  }

  // ── 일시정지 (ADR-007의 화면. 3초 카운트다운은 Phase 1 단계 2에서) ──
  private showPaused(state: GameState): void {
    this.show(`<div class="dialog">
      <span class="eyebrow">PAUSED</span>
      <h2>잠깐 멈췄어요</h2>
      <p>${esc(this.nameOf(state, state.facts.currentPicker))} 차례를 같은 자리에서 이어서 할 수 있어요.</p>
      <button class="btn gold full" id="resume">계속하기</button>
    </div>`);
    $('resume').addEventListener('click', () => this.ctrl.dispatch({ type: 'resume' }));
  }

  // ── 새 게임 확인 (R007) ──
  private showConfirmNewGame(): void {
    this.show(`<div class="dialog">
      <span class="eyebrow">NEW GAME</span>
      <h2>처음으로 돌아갈까요?</h2>
      <p class="hot">지금까지 뽑은 결과가 모두 지워져요.</p>
      <div class="row">
        <button class="btn" id="cancel-new">계속 하던 게임 하기</button>
        <button class="btn red" id="confirm-new">모두 지우고 새 게임</button>
      </div>
    </div>`);
    $('cancel-new').addEventListener('click', () => {
      this.confirmNewGame = false;
      if (this.last) this.render(this.last);
    });
    $('confirm-new').addEventListener('click', () => {
      this.confirmNewGame = false;
      this.draftNames = ['', '', ''];
      this.ctrl.newGame();
    });
  }

  // ── 결과 연출 ──
  /** 당첨: 드럼롤 → 인형과 주인 공개 */
  showReveal(state: GameState, done: () => void): void {
    const last = state.facts.assignments[state.facts.assignments.length - 1];
    if (!last) return done();
    this.modalBusy = true;
    const picker = this.nameOf(state, last.picker);
    this.show(`<div class="dialog"><span class="eyebrow">MERRY CHRISTMAS</span>
      <p>${esc(ga(picker))} 뽑은 인형은…</p><div class="drum">두구두구두구</div></div>`);
    setTimeout(() => {
      this.show(`<div class="dialog">
        <span class="eyebrow">MERRY CHRISTMAS</span>
        <img class="doll-pic" src="${dollUrl(last.doll)}" alt="${esc(dollNames[last.doll] ?? '인형')}" />
        <p>${esc(ga(picker))} 뽑은 인형은</p>
        <h2 class="big">${esc(this.nameOf(state, last.giftOwner))}의 선물!</h2>
        <button class="btn gold full" id="reveal-ok">다음 차례</button>
      </div>`);
      $('reveal-ok').addEventListener('click', () => {
        this.modalBusy = false;
        done();
      });
    }, 1600);
  }

  /** 꽝: 드럼롤 → 꽝 카드 → 같은 사람 다시 도전 (ADR-013) */
  showDud(state: GameState, done: () => void): void {
    this.modalBusy = true;
    const picker = this.nameOf(state, state.facts.currentPicker);
    const left = Math.max(1, this.maxAttempts - state.facts.failCount);
    const dots = Array.from({ length: this.maxAttempts }, (_, i) =>
      `<i class="dot${i < this.maxAttempts - left ? ' used' : ''}"></i>`,
    ).join('');
    this.show(`<div class="dialog"><span class="eyebrow">MERRY CHRISTMAS</span>
      <p>${esc(ga(picker))} 잡은 건…</p><div class="drum">두구두구두구</div></div>`);
    setTimeout(() => {
      this.show(`<div class="dialog cold">
        <span class="eyebrow">OH NO</span>
        ${SNOWMAN}
        <h2 class="big">꽝!</h2>
        <p class="hot">아깝다! 다시 도전!</p>
        <div class="dots"><span>남은 기회</span>${dots}</div>
        <button class="btn red full" id="dud-ok">다시 도전</button>
      </div>`);
      $('dud-ok').addEventListener('click', () => {
        this.modalBusy = false;
        done();
      });
    }, 1300);
  }

  // ── 엔딩 ──
  private showFinished(state: GameState): void {
    const items = state.facts.assignments
      .map(
        (a: Assignment) => `<div class="item">
          <img src="${dollUrl(a.doll)}" alt="${esc(dollNames[a.doll] ?? '인형')}" />
          <div class="tag"><small>${esc(ga(this.nameOf(state, a.picker)))} 뽑은</small><b>${esc(this.nameOf(state, a.giftOwner))}의 선물</b></div>
        </div>`,
      )
      .join('');
    this.show(`<div class="dialog wide">
      <span class="eyebrow">CHRISTMAS PARTY</span>
      <h2>모두 뽑았어요!</h2>
      <div class="ending">${items}</div>
      <div class="row"><button class="btn" id="new-game">새 게임</button></div>
    </div>`);
    $('new-game').addEventListener('click', () => {
      this.confirmNewGame = true;
      this.render(state);
    });
  }

  showCorrupted(onReset: () => void): void {
    this.show(`<div class="dialog"><span class="eyebrow">OOPS</span>
      <h2>저장된 게임을 이어갈 수 없어요</h2>
      <p>저장된 데이터가 손상되었어요. 새 게임을 시작해 주세요.</p>
      <button class="btn gold full" id="reset">새 게임</button></div>`);
    $('reset').addEventListener('click', onReset);
  }
}

// 꽝 카드의 원본 눈사람 (산타 모자)
const SNOWMAN = `<svg viewBox="0 0 300 300" width="150" height="150" role="img" aria-label="산타 모자를 쓴 눈사람">
<ellipse cx="150" cy="290" rx="90" ry="8" fill="#000" opacity="0.08"/>
<circle cx="150" cy="210" r="80" fill="#fff" stroke="#C9D6E6" stroke-width="5"/>
<circle cx="150" cy="106" r="62" fill="#fff" stroke="#C9D6E6" stroke-width="5"/>
<rect x="92" y="148" width="116" height="20" rx="10" fill="#37684B"/>
<rect x="168" y="154" width="22" height="48" rx="9" fill="#37684B"/>
<circle cx="128" cy="100" r="7" fill="#3B2F2C"/><circle cx="172" cy="100" r="7" fill="#3B2F2C"/>
<path d="M150 112 L186 120 L150 125 Z" fill="#F29A4A"/>
<path d="M136 140 Q150 132 164 140" stroke="#3B2F2C" stroke-width="4" fill="none" stroke-linecap="round"/>
<g transform="rotate(14 150 56)"><path d="M96 62 Q110 0 158 0 Q178 2 186 26 L204 62 Z" fill="#C8414B"/>
<rect x="88" y="54" width="122" height="20" rx="10" fill="#fff"/><circle cx="188" cy="22" r="12" fill="#fff"/></g>
</svg>`;
