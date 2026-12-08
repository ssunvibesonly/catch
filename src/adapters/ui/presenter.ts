// PresenterPort 구현 — HTML 화면 + Phaser 유리창을 묶는다. 결과를 받아 재생만 한다 (ADR-005).
import type { PresenterPort } from '../../app/ports';
import type { DropOutcome, GameState } from '../../core/types';
import type { MachineScene } from './machineScene';
import type { Screens } from './screens';

export class Presenter implements PresenterPort {
  private onAnimationDone: () => void = () => {};

  constructor(
    private readonly screens: Screens,
    private readonly machine: MachineScene,
  ) {
    const chute = document.querySelector('.chute');
    machine.setHooks({ chute: (on) => chute?.classList.toggle('active', on) });
  }

  setAnimationDoneHandler(fn: () => void): void {
    this.onAnimationDone = fn;
  }

  render(state: GameState): void {
    this.screens.render(state);
    this.machine.renderState(state);
  }

  playOutcome(outcome: DropOutcome, state: GameState): void {
    this.machine.playOutcome(outcome, () => {
      if (outcome.success) {
        this.screens.showReveal(state, () => this.onAnimationDone());
      } else if (outcome.dud) {
        this.screens.showDud(state, () => this.onAnimationDone());
      } else {
        this.onAnimationDone();
      }
    });
  }

  replayReveal(state: GameState): void {
    this.screens.showReveal(state, () => this.onAnimationDone());
  }
}
