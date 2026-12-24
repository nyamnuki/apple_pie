import { useEffect, useState, type RefObject } from 'react';
import { VIEW_H, VIEW_W } from './iso';

// 손가락으로 누르기 쉬운 크기 (화면에서 46px)를 방 그림 좌표로. 방은 휴대폰에서 줄어 보이므로 그만큼 커진다.
// 이웃한 것까지 덮지 않게 두 칸 가까이(230)까지만.
const TAP_PX = 46;
const TAP_MAX = 230;

// boxRef: 방 그림이 꽉 차게 들어 있는 칸. 아직 재지 못했으면 null
export function useTapSize(boxRef: RefObject<HTMLElement | null>): number | null {
  const [tap, setTap] = useState<number | null>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => {
      const scale = Math.min(box.clientWidth / VIEW_W, box.clientHeight / VIEW_H);
      if (scale > 0) setTap(Math.min(TAP_MAX, Math.ceil(TAP_PX / scale)));
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, [boxRef]);
  return tap;
}
