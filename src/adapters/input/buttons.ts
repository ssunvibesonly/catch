// 화면 버튼 입력 → 공통 명령 (ADR-006). 누르고 있는 동안 move 명령을 반복해서 보낸다.
// Phase 1에서 터치 조이스틱과 키보드가 같은 명령 형태로 추가된다.
import type { Command } from '../../core/types';

export function bindButtons(dispatch: (cmd: Command) => void): void {
  const hold = (id: string, dir: 'left' | 'right') => {
    const el = document.getElementById(id)!;
    let handle: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      if (handle !== undefined) clearInterval(handle);
      handle = undefined;
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      stop();
      dispatch({ type: 'move', dir });
      handle = setInterval(() => dispatch({ type: 'move', dir }), 40);
    });
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
    el.addEventListener('lostpointercapture', stop);
  };
  hold('btn-left', 'left');
  hold('btn-right', 'right');
  document.getElementById('btn-drop')!.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dispatch({ type: 'drop' });
  });
}
