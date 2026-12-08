// 뽑기 기계 렌더러 + 연출 각본 (Phaser). 결과를 받아 재생만 한다 (ADR-005).
// 코어의 논리 좌표(1000 x 600)를 Phaser Scale FIT으로 화면 크기에 맞춘다 (F007).
import Phaser from 'phaser';
import type { DropOutcome, GameConfig, GameState, PlacedDoll } from '../../core/types';

// 자리 표시용 색상 (실제 인형 그림은 Phase 1 단계 3에서 public/dolls/ PNG로 교체)
const PALETTE = [0xf4d6b0, 0xffffff, 0xf7c6d0, 0xb9d7f2, 0xd8c3a5, 0xf9f1c7];

export class MachineScene extends Phaser.Scene {
  private claw!: Phaser.GameObjects.Container;
  private rope!: Phaser.GameObjects.Rectangle;
  private dollObjs: Phaser.GameObjects.Container[] = [];
  private animating = false;
  private lastDollsKey = '';

  constructor(private readonly config: GameConfig) {
    super('machine');
  }

  create(): void {
    const { width, height, floorY } = this.config.machine;
    // 기계 몸체
    this.add.rectangle(width / 2, height / 2, width - 20, height - 20, 0x2f4a63).setStrokeStyle(8, 0xc0392b);
    this.add.rectangle(width / 2, 40, width - 20, 40, 0xc0392b);
    this.add.rectangle(width / 2, floorY + 55, width - 40, 50, 0x23394d);
    // 출구
    this.add.rectangle(80, floorY + 10, 110, 120, 0x1b2a38).setStrokeStyle(4, 0xf2b544);

    this.rope = this.add.rectangle(0, 60, 4, 0, 0xdddddd).setOrigin(0.5, 0);
    const head = this.add.rectangle(0, 0, 60, 16, 0xcfd8dc);
    const left = this.add.rectangle(-22, 18, 8, 30, 0xcfd8dc).setAngle(15);
    const right = this.add.rectangle(22, 18, 8, 30, 0xcfd8dc).setAngle(-15);
    this.claw = this.add.container(this.config.machine.clawStartX, 90, [head, left, right]);
    this.updateRope();
  }

  private updateRope(): void {
    this.rope.x = this.claw.x;
    this.rope.height = Math.max(0, this.claw.y - 60);
  }

  private makeDoll(d: PlacedDoll): Phaser.GameObjects.Container {
    if (d.look.startsWith('gift-')) return this.makeGift(d);
    const lookIndex = Math.max(0, this.config.dolls.findIndex((s) => s.look === d.look));
    const color = PALETTE[lookIndex % PALETTE.length];
    const body = this.add.circle(0, 0, 32, color).setStrokeStyle(3, 0x3a3a3a);
    const eyeL = this.add.circle(-10, -4, 3, 0x222222);
    const eyeR = this.add.circle(10, -4, 3, 0x222222);
    const hat = this.add.triangle(0, -40, -22, 12, 22, 12, 6, -18, 0xc0392b);
    const pom = this.add.circle(6, -58, 6, 0xffffff);
    const brim = this.add.rectangle(0, -26, 48, 10, 0xffffff);
    return this.add.container(d.x, d.y, [body, eyeL, eyeR, hat, brim, pom]);
  }

  /** 선물상자 (자리 표시) — 실제 그림은 public/dolls/gift-*.png로 교체 예정 */
  private makeGift(d: PlacedDoll): Phaser.GameObjects.Container {
    const colors: Record<string, number> = { 'gift-red': 0xd9485a, 'gift-green': 0x5e9e7c, 'gift-blue': 0x8db8d6 };
    const fill = colors[d.look] ?? 0xd9485a;
    const box = this.add.rectangle(0, 4, 56, 48, fill).setStrokeStyle(3, 0x3a3a3a);
    const lid = this.add.rectangle(0, -22, 62, 12, fill).setStrokeStyle(3, 0x3a3a3a);
    const ribbonV = this.add.rectangle(0, -2, 10, 64, 0xfbe8a2);
    const ribbonH = this.add.rectangle(0, 4, 56, 9, 0xfbe8a2);
    const bowL = this.add.ellipse(-9, -32, 16, 11, 0xfbe8a2);
    const bowR = this.add.ellipse(9, -32, 16, 11, 0xfbe8a2);
    return this.add.container(d.x, d.y, [box, lid, ribbonV, ribbonH, bowL, bowR]);
  }

  /** 상태를 그린다. 연출 중에는 집게·인형 위치를 건드리지 않는다 */
  renderState(state: GameState): void {
    if (!this.claw) return;
    const scene = state.scene;
    const key = scene ? JSON.stringify(scene.dolls) : '';
    if (key !== this.lastDollsKey && !this.animating) {
      this.dollObjs.forEach((o) => o.destroy());
      this.dollObjs = scene ? scene.dolls.map((d) => this.makeDoll(d)) : [];
      this.lastDollsKey = key;
    }
    if (!this.animating && scene) {
      this.claw.x = scene.clawX;
      this.claw.y = 90;
      this.updateRope();
    }
  }

  /** 하강 → (선물·꽝) 들어 올려 출구로 / (놓침) 미끄러짐 → 복귀. 꽝인지는 캡슐을 열어야 알 수 있다 */
  playOutcome(outcome: DropOutcome, done: () => void): void {
    this.animating = true;
    const { floorY } = this.config.machine;
    const target = outcome.dollIndex !== undefined ? this.dollObjs[outcome.dollIndex] : undefined;
    const update = () => this.updateRope();

    this.tweens.add({
      targets: this.claw,
      y: floorY - 45,
      duration: 900,
      ease: 'Sine.easeIn',
      onUpdate: update,
      onComplete: () => {
        if ((outcome.success || outcome.dud) && target) {
          this.tweens.add({
            targets: [this.claw, target],
            y: '-=300',
            duration: 800,
            ease: 'Sine.easeOut',
            onUpdate: update,
            onComplete: () => {
              this.tweens.add({
                targets: [this.claw, target],
                x: 80,
                duration: 700,
                onUpdate: update,
                onComplete: () => {
                  this.tweens.add({
                    targets: target,
                    y: floorY + 10,
                    alpha: 0,
                    duration: 400,
                    onComplete: () => this.finish(done),
                  });
                },
              });
            },
          });
        } else {
          // 미끄러짐: 인형이 조금 들렸다가 떨어진다
          if (target) {
            this.tweens.add({ targets: target, y: '-=60', yoyo: true, duration: 350, ease: 'Quad.easeOut' });
          }
          this.tweens.add({
            targets: this.claw,
            y: 90,
            delay: 300,
            duration: 800,
            onUpdate: update,
            onComplete: () => this.finish(done),
          });
        }
      },
    });
  }

  private finish(done: () => void): void {
    this.animating = false;
    this.lastDollsKey = ''; // 다음 render에서 인형을 다시 그림
    done();
  }
}

export function createGame(parent: string, config: GameConfig): { game: Phaser.Game; scene: MachineScene } {
  const scene = new MachineScene(config);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#1d2b3a',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: config.machine.width,
      height: config.machine.height,
    },
    scene,
  });
  return { game, scene };
}
