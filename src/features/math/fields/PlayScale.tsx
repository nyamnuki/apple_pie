import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { boardScale, isTight, shrinkToFit } from './playScale';

const ScaleContext = createContext(1);
const TightContext = createContext(false);

// 놀이판 짧은 변으로 정한 배율 (1~2). 공급자가 없으면 지금 크기.
export function usePlayScale(): number {
  return useContext(ScaleContext);
}

// 놀이판이 낮아서 장면을 조여야 하는지
export const useTight = () => useContext(TightContext);

// 줄인 장면을 담는 칸. 넘친 것을 잘라 두지 않으면 사파리가 줄이기 전 높이를 기억해서 빈 곳까지 밀린다.
// 위아래 4px 는 물건 위로 살짝 나온 번호가 잘리지 않게 (놀이판 안쪽 여백 안이라 자리는 그대로)
const EDGE = 4;
const shrunkBox = (height: number): CSSProperties => ({ boxSizing: 'border-box', height: height + EDGE * 2, padding: `${EDGE}px 0`, margin: `-${EDGE}px 0`, overflow: 'hidden' });

export function scaledPx(px: number, scale: number): number {
  return Math.round(px * scale);
}

// 놀이판(section) 크기가 바뀌면 배율을 다시 잰다. 놀이판의 바로 안쪽에 둔다.
// 놀이판은 제 자리에서 찾는다: 부모가 준 ref 는 이 효과가 처음 돌 때 아직 비어 있어서, 첫 단계가 재지 않은 크기로 그려졌다
// shrink: 장면이 판보다 길면 먼저 조이고, 그래도 길면 통째로 줄여 한눈에 보이게 한다 (한 문제씩 푸는 화면: PlayBoard).
// 셀 물건이 판 아래에 숨으면 아이가 틀리게 세기 때문. 수업 화면은 누를 자리가 작아지지 않게 쓰지 않는다
export default function PlayScale({ pieces, shrink = false, children }: { pieces: number; shrink?: boolean; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ by: 1, height: 0 });
  const [scale, setScale] = useState(1);
  const [tight, setTight] = useState(false);
  const squeezed = useRef(false);
  useLayoutEffect(() => {
    const el = rootRef.current?.parentElement;
    if (!el) return;
    const measure = () => {
      const style = getComputedStyle(el);
      const padX = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
      const padY = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
      const next = boardScale(el.clientWidth - padX, el.clientHeight - padY, pieces);
      const roomH = el.clientHeight - padY;
      const natural = contentRef.current?.offsetHeight ?? 0; // 줄이기(transform) 전의 높이라 줄여도 바뀌지 않는다
      // 한 번 조이면 그대로 둔다: 조여서 짧아졌다고 다시 풀면 끝없이 오간다
      if (contentRef.current && natural > roomH + 1 && el.clientWidth - padX < 500) squeezed.current = true;
      setTight(isTight(el.clientWidth - padX, roomH) || (squeezed.current && el.clientWidth - padX < 500));
      const by = shrinkToFit(natural, roomH);
      setFit((prev) => (prev.by === by && prev.height === natural ? prev : { by, height: natural }));
      setScale((prev) => (Math.abs(prev - next) < 0.02 ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (contentRef.current) ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, [pieces, shrink]);
  return (
    <ScaleContext.Provider value={scale}>
      <TightContext.Provider value={tight}>
        <div ref={rootRef} data-play-scale={scale.toFixed(2)} data-tight={tight ? '' : undefined} className="flex min-h-full w-full items-center justify-center">
          {shrink ? (
            <div className="w-full" style={fit.by < 1 ? shrunkBox(Math.ceil(fit.height * fit.by)) : undefined}>
              <div ref={contentRef} data-scene="" data-shrink={fit.by < 1 ? fit.by : undefined} className="flex w-full justify-center" style={fit.by < 1 ? { transform: `scale(${fit.by})`, transformOrigin: 'top center' } : undefined}>
                {children}
              </div>
            </div>
          ) : (
            children
          )}
        </div>
      </TightContext.Provider>
    </ScaleContext.Provider>
  );
}
