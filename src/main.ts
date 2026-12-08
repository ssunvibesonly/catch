// 조립 — 어댑터를 포트에 연결한다. 로직은 넣지 않는다.
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { GameController } from './app/controller';
import { bindButtons } from './adapters/input/buttons';
import { WallClockTimer } from './adapters/input/turnTimer';
import { CryptoRandom } from './adapters/random/cryptoRandom';
import { LocalStorageAdapter } from './adapters/storage/localStorageAdapter';
import { createGame } from './adapters/ui/machineScene';
import { Presenter } from './adapters/ui/presenter';
import { Screens } from './adapters/ui/screens';
import { gameConfig } from './config/game';

document.getElementById('version')!.textContent = `v${__APP_VERSION__}`;

// 오프라인 보관. 새 버전 안내창(권장 업데이트)은 Phase 1 단계 3에서 추가한다.
registerSW({ immediate: true });

const { game, scene } = createGame('game', gameConfig);
const screens = new Screens(gameConfig.maxAttempts);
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
bindButtons((cmd) => ctrl.dispatch(cmd));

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
