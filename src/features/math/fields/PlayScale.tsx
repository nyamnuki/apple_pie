import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { boardScale, isTight, nextShrink } from './playScale';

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
// shrink: 장면이 판보다 길면 먼저 조이고, 그래도 길면 통째로 줄여 한눈에 보이게 한다.
// 줄이는 만큼 넓게 펼쳐서(너비 100%/배율) 한 줄에 더 들어가게 하므로, 덜 줄여도 된다.
// 셀 물건이 판 아래에 숨으면 아이가 틀리게 세기 때문. 수업의 만져 보기만 누를 자리가 작아지지 않게 쓰지 않는다
export default function PlayScale({ pieces, shrink = false, children }: { pieces: number; shrink?: boolean; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ by: 1, height: 0 });
  const [scale, setScale] = useState(1);
  const [tight, setTight] = useState(false);
  // 줄이기의 기억: 어떤 장면을, 얼마나 낮은 판에서, 조였는지. 한 번 줄이면 그 장면에서는 다시 키우지 않는다
  // (줄여서 짧아졌다고 다시 풀면 끝없이 오가고, 시범을 보는 동안 크기가 출렁인다). 판이 눈에 띄게 높아지면 처음부터 다시
  const memo = useRef({ scene: '', room: 0, squeezed: false });
  useLayoutEffect(() => {
    const el = rootRef.current?.parentElement;
    const content = contentRef.current;
    if (!el || !content) return;
    const measure = () => {
      const style = getComputedStyle(el);
      const width = el.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      const room = el.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const nextScale = boardScale(width, room, pieces);
      setScale((prev) => (Math.abs(prev - nextScale) < 0.02 ? prev : nextScale));

      const m = memo.current;
      const scene = `${pieces}-${shrink}`;
      let by = fit.by;
      if (m.scene !== scene || room > m.room * 1.08) {
        memo.current = { scene, room, squeezed: false };
        by = 1;
      } else m.room = Math.min(m.room, room);
      const height = content.offsetHeight; // 줄이기(transform) 전의 높이
      const over = shrink && by === fit.by && height * by > room + 1;
      if (over && width < 500) memo.current.squeezed = true;
      const wantTight = isTight(width, room) || (memo.current.squeezed && width < 500);
      setTight(wantTight);
      // 조인 모습으로 그려 본 뒤에도 넘칠 때만 줄인다. 바뀌면 이 효과가 다시 돌아 맞을 때까지 되풀이한다 (화면에 그리기 전에)
      if (over && wantTight === tight) by = nextShrink(by, height, room);
      setFit((prev) => (prev.by === by && prev.height === height ? prev : { by, height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(content);
    return () => ro.disconnect();
  }, [pieces, shrink, fit.by, tight, scale]);
  return (
    <ScaleContext.Provider value={scale}>
      <TightContext.Provider value={tight}>
        <div ref={rootRef} data-play-scale={scale.toFixed(2)} data-tight={tight ? '' : undefined} className="flex min-h-full w-full items-center justify-center">
          <div className="w-full" style={fit.by < 1 ? shrunkBox(Math.ceil(fit.height * fit.by)) : undefined}>
            <div ref={contentRef} data-scene="" data-shrink={fit.by < 1 ? fit.by : undefined} className="flex w-full justify-center" style={fit.by < 1 ? { width: `${100 / fit.by}%`, transform: `scale(${fit.by})`, transformOrigin: 'top left' } : undefined}>
              {children}
            </div>
          </div>
        </div>
      </TightContext.Provider>
    </ScaleContext.Provider>
  );
}
