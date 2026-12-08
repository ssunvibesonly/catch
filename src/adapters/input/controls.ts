// 입력 어댑터 — 조이스틱(드래그), 키보드, "뽑기 시작!" 버튼을 공통 명령으로 바꾼다 (ADR-006).
// 누르고 있는 동안 move 명령을 반복해서 보낸다. 판단은 하지 않는다(무시 여부는 상태 머신이 정함).
import type { Command } from '../../core/types';

const REPEAT_MS = 40;

export function bindControls(dispatch: (cmd: Command) => void): void {
  const joystick = document.getElementById('joystick') as HTMLButtonElement;
  const knob = document.getElementById('knob')!;
  const stick = document.getElementById('stick')!;
  const drop = document.getElementById('btn-drop') as HTMLButtonElement;

  let dir: 'left' | 'right' | null = null;
  let handle: ReturnType<typeof setInterval> | undefined;

  const setDir = (next: 'left' | 'right' | null, tilt = 0) => {
    knob.style.transform = `translateX(${tilt}px)`;
    stick.style.transform = `rotate(${tilt / 2}deg)`;
    if (next === dir) return;
    dir = next;
    if (handle !== undefined) clearInterval(handle);
    handle = undefined;
    if (dir) {
      dispatch({ type: 'move', dir });
      handle = setInterval(() => dir && dispatch({ type: 'move', dir }), REPEAT_MS);
    }
  };

  // 조이스틱: 누른 위치에서 좌우로 끈 방향으로 움직인다. 화면이 확대돼 있어도 방향만 쓰므로 무관
  let startX = 0;
  joystick.addEventListener('pointerdown', (e) => {
    if (joystick.disabled) return;
    e.preventDefault();
    joystick.setPointerCapture(e.pointerId);
    const rect = joystick.getBoundingClientRect();
    startX = rect.left + rect.width / 2;
    const dx = e.clientX - startX;
    setDir(dx < -6 ? 'left' : dx > 6 ? 'right' : null, Math.max(-26, Math.min(26, dx)));
  });
  joystick.addEventListener('pointermove', (e) => {
    if (!joystick.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - startX;
    setDir(dx < -6 ? 'left' : dx > 6 ? 'right' : null, Math.max(-26, Math.min(26, dx)));
  });
  const release = () => setDir(null, 0);
  joystick.addEventListener('pointerup', release);
  joystick.addEventListener('pointercancel', release);
  joystick.addEventListener('lostpointercapture', release);

  drop.addEventListener('pointerdown', (e) => {
    if (drop.disabled) return;
    e.preventDefault();
    release();
    dispatch({ type: 'drop' });
  });

  // 키보드 (노트북): 방향키로 이동, 스페이스로 뽑기 (AD-F003)
  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      dispatch({ type: 'move', dir: e.key === 'ArrowLeft' ? 'left' : 'right' });
    } else if (e.key === ' ' && !drop.disabled) {
      e.preventDefault();
      dispatch({ type: 'drop' });
    }
  });

  // 화면이 가려지면 누르던 조작을 풀어 준다
  document.addEventListener('visibilitychange', release);
}
