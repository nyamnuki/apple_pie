import { createContext, useContext, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { boardScale, isTight } from './playScale';

const ScaleContext = createContext(1);
const TightContext = createContext(false);

// 놀이판 짧은 변으로 정한 배율 (1~2). 공급자가 없으면 지금 크기.
export function usePlayScale(): number {
  return useContext(ScaleContext);
}

// 놀이판이 낮아서 장면을 조여야 하는지
export const useTight = () => useContext(TightContext);

export function scaledPx(px: number, scale: number): number {
  return Math.round(px * scale);
}

// 놀이판(section) 크기가 바뀌면 배율을 다시 잰다.
export default function PlayScale({ boardRef, pieces, children }: { boardRef: RefObject<HTMLElement | null>; pieces: number; children: ReactNode }) {
  const [scale, setScale] = useState(1);
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const measure = () => {
      const style = getComputedStyle(el);
      const padX = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
      const padY = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
      const next = boardScale(el.clientWidth - padX, el.clientHeight - padY, pieces);
      setTight(isTight(el.clientWidth - padX, el.clientHeight - padY));
      setScale((prev) => (Math.abs(prev - next) < 0.02 ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [boardRef, pieces]);
  return (
    <ScaleContext.Provider value={scale}>
      <TightContext.Provider value={tight}>
        <div data-play-scale={scale.toFixed(2)} data-tight={tight ? '' : undefined} className="flex min-h-full w-full items-center justify-center">
          {children}
        </div>
      </TightContext.Provider>
    </ScaleContext.Provider>
  );
}
