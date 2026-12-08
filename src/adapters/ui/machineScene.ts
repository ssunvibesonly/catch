// 유리창 안쪽 렌더러 + 연출 각본 (Phaser). 결과를 받아 재생만 한다 (ADR-005).
// 논리 좌표(1000 x 750)를 그대로 캔버스 크기로 쓰고, CSS가 유리창 크기에 맞춰 늘린다 (AD-F007).
import Phaser from 'phaser';
import { dollUrl } from '../../config/game';
import type { DropOutcome, GameConfig, GameState, PlacedDoll } from '../../core/types';

const CLAW_REST_Y = 150; // 집게 머리(캡)의 기본 높이
const ROD_TOP = 0;

export interface MachineHooks {
  chute(on: boolean): void;
}

export class MachineScene extends Phaser.Scene {
  private claw!: Phaser.GameObjects.Container;
  private rod!: Phaser.GameObjects.Rectangle;
  private armL!: Phaser.GameObjects.Graphics;
  private armR!: Phaser.GameObjects.Graphics;
  private dollObjs: Phaser.GameObjects.Image[] = [];
  private animating = false;
  private lastDollsKey = '';
  private pending?: GameState;
  private hooks: MachineHooks = { chute: () => {} };

  constructor(private readonly config: GameConfig) {
    super('machine');
  }

  setHooks(h: MachineHooks): void {
    this.hooks = h;
  }

  preload(): void {
    for (const d of this.config.dolls) {
      this.load.svg(d.look, dollUrl(d.look), { width: 240, height: d.look.startsWith('gift-') ? 240 : 280 });
    }
  }

  create(): void {
    // 집게 줄(금속 막대)
    this.rod = this.add.rectangle(this.config.machine.clawStartX, ROD_TOP, 18, CLAW_REST_Y, 0xf3d9bd).setOrigin(0.5, 0);
    this.rod.setStrokeStyle(3, 0xad7d68);

    // 팔 (금속): 캡 아래에서 바깥으로 벌어졌다가 안쪽으로 굽는 모양
    const arm = (dir: 1 | -1) => {
      const g = this.add.graphics();
      g.lineStyle(16, 0xe1b49e, 1);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(dir * 46, 52);
      g.lineTo(dir * 32, 104);
      g.strokePath();
      g.lineStyle(6, 0xfff0d5, 0.8);
      g.beginPath();
      g.moveTo(dir * 4, 4);
      g.lineTo(dir * 44, 50);
      g.strokePath();
      return g;
    };
    this.armL = arm(-1);
    this.armR = arm(1);
    this.armL.setPosition(-22, 20);
    this.armR.setPosition(22, 20);

    // 캡: 빨간 둥근 사각형 + 크림색 별
    const cap = this.add.graphics();
    cap.fillStyle(0xba3a3a, 1);
    cap.fillRoundedRect(-62, -30, 124, 60, 26);
    cap.fillStyle(0xf77d70, 1);
    cap.fillRoundedRect(-58, -30, 116, 34, 22);
    const star = this.add.star(0, -2, 5, 8, 18, 0xfff0d9);

    this.claw = this.add.container(this.config.machine.clawStartX, CLAW_REST_Y, [this.armL, this.armR, cap, star]);
    this.claw.setDepth(10);
    this.rod.setDepth(9);
    this.openArms(true);

    if (this.pending) this.renderState(this.pending);
  }

  private openArms(open: boolean, duration = 0): void {
    const angle = open ? 0.18 : -0.12;
    if (duration === 0) {
      this.armL.rotation = angle;
      this.armR.rotation = -angle;
      return;
    }
    this.tweens.add({ targets: this.armL, rotation: angle, duration });
    this.tweens.add({ targets: this.armR, rotation: -angle, duration });
  }

  private syncRod(): void {
    this.rod.x = this.claw.x;
    this.rod.height = Math.max(0, this.claw.y - 20 - ROD_TOP);
  }

  private makeDoll(d: PlacedDoll, back: boolean): Phaser.GameObjects.Image {
    const isGift = d.look.startsWith('gift-');
    const w = (isGift ? 150 : 190) * (back ? 0.85 : 1);
    const img = this.add.image(d.x, d.y, d.look).setOrigin(0.5, 1);
    img.setDisplaySize(w, w * (img.height / img.width));
    img.setDepth(back ? 1 : 2);
    return img;
  }

  /** 상태를 그린다. 연출 중에는 집게·인형 위치를 건드리지 않는다 */
  renderState(state: GameState): void {
    if (!this.claw) {
      this.pending = state;
      return;
    }
    const scene = state.scene;
    const key = scene ? JSON.stringify(scene.dolls) : '';
    if (key !== this.lastDollsKey && !this.animating) {
      this.dollObjs.forEach((o) => o.destroy());
      const frontY = this.config.machine.floorY;
      this.dollObjs = scene ? scene.dolls.map((d) => this.makeDoll(d, d.y < frontY)) : [];
      this.lastDollsKey = key;
    }
    if (!this.animating) {
      this.claw.x = scene?.clawX ?? this.config.machine.clawStartX;
      this.claw.y = CLAW_REST_Y;
      this.syncRod();
    }
  }

  /** 하강 → 잡기 → (선물·꽝) 출구로 / (놓침) 미끄러짐 → 출발 위치로. 꽝인지는 팝업에서 공개 */
  playOutcome(outcome: DropOutcome, done: () => void): void {
    this.animating = true;
    const target = outcome.dollIndex !== undefined ? this.dollObjs[outcome.dollIndex] : undefined;
    const grabY = target ? target.y - target.displayHeight * 0.72 : this.config.machine.floorY - 160;
    const startX = this.config.machine.clawStartX;
    const tween = (cfg: Phaser.Types.Tweens.TweenBuilderConfig) =>
      new Promise<void>((resolve) =>
        this.tweens.add({ ...cfg, onUpdate: () => this.syncRod(), onComplete: () => resolve() }),
      );

    const run = async () => {
      this.openArms(true, 150);
      await tween({ targets: this.claw, y: grabY, duration: 900, ease: 'Sine.easeIn' });
      this.openArms(false, 220);
      await new Promise((r) => this.time.delayedCall(260, r));

      if ((outcome.success || outcome.dud) && target) {
        target.setDepth(11);
        const dy = target.y - this.claw.y;
        const follow = () => (target.y = this.claw.y + dy);
        await tween({ targets: this.claw, y: CLAW_REST_Y + 40, duration: 850, ease: 'Sine.easeOut', onUpdate: follow } as never);
        target.y = this.claw.y + dy;
        await Promise.all([
          tween({ targets: this.claw, x: startX, duration: 700, ease: 'Sine.easeInOut' }),
          tween({ targets: target, x: startX, duration: 700, ease: 'Sine.easeInOut' }),
        ]);
        this.openArms(true, 150);
        this.hooks.chute(true);
        await tween({ targets: target, y: this.config.machine.height + 120, scale: target.scale * 0.5, alpha: 0, duration: 600, ease: 'Quad.easeIn' });
        this.hooks.chute(false);
        await tween({ targets: this.claw, y: CLAW_REST_Y, duration: 300 });
      } else {
        // 놓침: 인형이 살짝 들렸다가 떨어진다
        if (target) {
          this.tweens.add({ targets: target, y: target.y - 70, yoyo: true, duration: 380, ease: 'Quad.easeOut' });
        }
        await tween({ targets: this.claw, y: CLAW_REST_Y, duration: 850, ease: 'Sine.easeOut' });
        this.openArms(true, 150);
        await tween({ targets: this.claw, x: startX, duration: 600, ease: 'Sine.easeInOut' });
      }
      this.animating = false;
      this.lastDollsKey = ''; // 다음 render에서 바닥을 다시 그림
      done();
    };
    void run();
  }
}

export function createGame(parent: string, config: GameConfig): { game: Phaser.Game; scene: MachineScene } {
  const scene = new MachineScene(config);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    transparent: true,
    width: config.machine.width,
    height: config.machine.height,
    // 무대 전체를 CSS로 확대하므로 Phaser는 크기를 바꾸지 않는다 (style.css의 #game canvas)
    scale: { mode: Phaser.Scale.NONE },
    scene,
  });
  return { game, scene };
}
