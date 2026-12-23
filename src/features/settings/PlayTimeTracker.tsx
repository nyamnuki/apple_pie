import { useEffect, useRef } from 'react';
import { savePlayTime } from './playTime';

const IDLE_SECONDS = 120; // 이만큼 아무것도 누르지 않으면 세지 않는다 (켜 둔 채 자리를 비운 때)
const FLUSH_SECONDS = 15; // 이만큼 모이면 적는다

// 화면이 보이고 아이가 노는 동안만 1초씩 센다. 화면에는 아무것도 그리지 않는다.
// paused: 어른 화면을 보는 동안은 세지 않는다.
export default function PlayTimeTracker({ paused = false }: { paused?: boolean }) {
  const pending = useRef(0);
  const lastInput = useRef(Date.now());
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const flush = () => {
      if (pending.current > 0) savePlayTime(pending.current);
      pending.current = 0;
    };
    const onInput = () => {
      lastInput.current = Date.now();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
      else lastInput.current = Date.now();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || pausedRef.current) return;
      if (Date.now() - lastInput.current > IDLE_SECONDS * 1000) return;
      pending.current += 1;
      if (pending.current >= FLUSH_SECONDS) flush();
    }, 1000);
    window.addEventListener('pointerdown', onInput, true);
    window.addEventListener('keydown', onInput, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', onInput, true);
      window.removeEventListener('keydown', onInput, true);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  return null;
}
