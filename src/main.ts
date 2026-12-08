// 조립 — 어댑터를 포트에 연결한다. 로직은 넣지 않는다.
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { GameController } from './app/controller';
import { bindControls } from './adapters/input/controls';
import { WallClockTimer } from './adapters/input/turnTimer';
import { CryptoRandom } from './adapters/random/cryptoRandom';
import { LocalStorageAdapter } from './adapters/storage/localStorageAdapter';
import { createGame } from './adapters/ui/machineScene';
import { Presenter } from './adapters/ui/presenter';
import { Screens } from './adapters/ui/screens';
import { gameConfig } from './config/game';

document.getElementById('version')!.textContent = `v${__APP_VERSION__}`;

// 1280x720 무대를 화면 크기에 맞춰 확대·가운데 정렬 (폰, 노트북, TV 미러링 공통)
const stage = document.getElementById('stage')!;
function fit(): void {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  const ox = (window.innerWidth - 1280 * s) / 2;
  const oy = (window.innerHeight - 720 * s) / 2;
  stage.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
}
window.addEventListener('resize', fit);
fit();

// 오프라인 보관. 새 버전 안내창(권장 업데이트)은 Phase 1 단계 3에서 추가한다.
registerSW({ immediate: true });

const { game, scene } = createGame('game', gameConfig);
const screens = new Screens(gameConfig.maxAttempts, gameConfig.turnMs);
const presenter = new Presenter(screens, scene);
const timer = new WallClockTimer();
const storage = new LocalStorageAdapter();

const ctrl = new GameController({
  config: gameConfig,
  storage,
  random: new CryptoRandom(),
  timer,
  presenter,
});

screens.bind(ctrl);
presenter.setAnimationDoneHandler(() => ctrl.dispatch({ type: 'animationDone' }));
timer.onTick((ms) => screens.setTimer(ms));
bindControls((cmd) => ctrl.dispatch(cmd));

// Phaser 장면이 준비된 뒤 저장본을 불러온다
game.events.once('ready', () => {
  const result = ctrl.load();
  if (result === 'corrupted') {
    screens.showCorrupted(() => {
      storage.clear();
      ctrl.load();
    });
  }
});
