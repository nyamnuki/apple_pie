import { useEffect, useState } from 'react';
import { useSound } from './SoundProvider';

const QUERY = '(prefers-reduced-motion: reduce)';

function deviceReduce(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches;
}

// 앱 스위치나 기기 설정 중 하나라도 켜면 움직임을 줄인다.
export function useReduceMotion(): boolean {
  const { reduceMotion } = useSound();
  const [device, setDevice] = useState(deviceReduce);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return;
    const on = () => setDevice(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduceMotion || device;
}
