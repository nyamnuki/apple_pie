import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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

// 놀이판(section) 크기가 바뀌면 배율을 다시 잰다. 놀이판의 바로 안쪽에 둔다.
// 놀이판은 제 자리에서 찾는다: 부모가 준 ref 는 이 효과가 처음 돌 때 아직 비어 있어서, 첫 단계가 재지 않은 크기로 그려졌다
export default function PlayScale({ pieces, children }: { pieces: number; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const el = rootRef.current?.parentElement;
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
  }, [pieces]);
  return (
    <ScaleContext.Provider value={scale}>
      <TightContext.Provider value={tight}>
        <div ref={rootRef} data-play-scale={scale.toFixed(2)} data-tight={tight ? '' : undefined} className="flex min-h-full w-full items-center justify-center">
          {children}
        </div>
      </TightContext.Provider>
    </ScaleContext.Provider>
  );
}
