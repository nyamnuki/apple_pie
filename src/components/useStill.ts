import { useEffect, useRef, useState } from 'react';
import { voiceBusy } from '../services/speech/speech';

// 아이가 문제 앞에서 가만히 있는지: 이만큼 아무것도 누르지 않으면 true, 다시 누르면 false.
// 말하는 중이거나, 창이 떠 있거나, 앱을 내려 둔 동안은 세지 않고 처음부터 다시 기다린다.
export const STILL_MS = 20_000;

// 기다리는 시계는 하나만: 말풍선(안내 한 번 더)과 힌트 단추(살짝 흔들기)가 같은 순간에 알린다.
// 저마다 세면 한쪽이 말하기 시작한 것을 다른 쪽이 '말하는 중'으로 보고 20초를 더 기다린다.
type Listener = (still: boolean) => void;
const listeners = new Set<Listener>();
let timer = 0;

const tell = (still: boolean) => [...listeners].forEach((l) => l(still));
function wait() {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    if (document.hidden || voiceBusy() || document.querySelector('[role="dialog"], [role="alertdialog"]')) return wait();
    tell(true);
  }, STILL_MS);
}
function moved() {
  tell(false);
  wait();
}
function join(l: Listener): () => void {
  if (listeners.size === 0) {
    window.addEventListener('pointerdown', moved, true);
    window.addEventListener('keydown', moved, true);
  }
  listeners.add(l);
  wait(); // 새로 나온 문제는 처음부터 기다린다
  return () => {
    listeners.delete(l);
    if (listeners.size > 0) return;
    window.clearTimeout(timer);
    window.removeEventListener('pointerdown', moved, true);
    window.removeEventListener('keydown', moved, true);
  };
}

// on: 지금 아이가 할 차례인지 (아니면 기다리지 않는다)
export function useStill(onStill: () => void, on = true): boolean {
  const [still, setStill] = useState(false);
  const callback = useRef(onStill);
  callback.current = onStill;
  useEffect(() => {
    if (!on) return setStill(false);
    return join((now) => {
      setStill(now);
      if (now) callback.current();
    });
  }, [on]);
  return still;
}
