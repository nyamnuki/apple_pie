import { useEffect, useRef, useState } from 'react';
import { voiceBusy } from '../services/speech/speech';

// 아이가 문제 앞에서 가만히 있는지: 이만큼 아무것도 누르지 않으면 true, 다시 누르면 false.
// 말하는 중이거나, 창이 떠 있거나, 앱을 내려 둔 동안은 세지 않고 처음부터 다시 기다린다.
export const STILL_MS = 20_000;

// on: 지금 아이가 할 차례인지 (아니면 기다리지 않는다)
export function useStill(onStill: () => void, on = true): boolean {
  const [still, setStill] = useState(false);
  const callback = useRef(onStill);
  callback.current = onStill;
  useEffect(() => {
    if (!on) return setStill(false);
    let timer = 0;
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.hidden || voiceBusy() || document.querySelector('[role="dialog"], [role="alertdialog"]')) return wait();
        setStill(true);
        callback.current();
      }, STILL_MS);
    };
    const moved = () => {
      setStill(false);
      wait();
    };
    wait();
    window.addEventListener('pointerdown', moved, true);
    window.addEventListener('keydown', moved, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', moved, true);
      window.removeEventListener('keydown', moved, true);
    };
  }, [on]);
  return still;
}
