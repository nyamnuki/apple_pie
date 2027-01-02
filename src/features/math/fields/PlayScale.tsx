import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { boardScale, isTight, shrinkToFit, widenToFit } from './playScale';
import { watchNearTaps } from './nearTap';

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
// 셀 물건이 판 아래에 숨으면 아이가 틀리게 세기 때문. 수업의 만져 보기만 다 누를 때까지 누를 자리가 작아지지 않게 쓰지 않는다
export default function PlayScale({ pieces, shrink = false, children }: { pieces: number; shrink?: boolean; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ by: 1, height: 0, wide: false });
  const [scale, setScale] = useState(1);
  const [tight, setTight] = useState(false);
  const squeezed = useRef(false);
  const again = useRef<() => void>(() => {});
  const redraws = useRef(0);
  useLayoutEffect(() => {
    const el = rootRef.current?.parentElement;
    if (!el) return;
    squeezed.current = false;
    const measure = () => {
      const style = getComputedStyle(el);
      const padX = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
      const padY = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
      const next = boardScale(el.clientWidth - padX, el.clientHeight - padY, pieces);
      const roomH = el.clientHeight - padY;
      const content = contentRef.current;
      // 장면을 by 배로 줄이는 대신 그만큼 넓게 펼쳤을 때의 높이 (1이면 놀이판 너비 그대로). 잰 뒤에는 되돌려 놓는다
      const heightAt = (by: number) => {
        if (!content) return 0;
        const before = content.style.width;
        content.style.width = by === 1 ? '' : `${100 / by}%`; // 그릴 때와 똑같이: px 로 재면 반올림 1px 차이로 한 줄에 놓이는 수가 달라진다
        const height = content.offsetHeight; // 줄이기(transform) 전의 높이라 줄여도 바뀌지 않는다
        content.style.width = before;
        return height;
      };
      const natural = heightAt(1);
      // 한 번 조이면 그대로 둔다: 조여서 짧아졌다고 다시 풀면 끝없이 오간다
      if (shrink && natural > roomH + 1 && el.clientWidth - padX < 500) squeezed.current = true;
      setTight(isTight(el.clientWidth - padX, roomH) || (squeezed.current && el.clientWidth - padX < 500));
      const plain = shrink ? shrinkToFit(natural, roomH) : 1;
      // 줄여야 하면: 한 줄에 더 놓이게 펼쳐서 덜 줄인다 (누르는 칸이 그만큼 커진다). 펼쳐도 나아지지 않으면 그대로 줄인다
      const spread = plain < 1 ? widenToFit(heightAt, roomH) : 0;
      const wide = spread >= plain;
      const by = wide ? spread : plain;
      const height = wide ? heightAt(by) : natural;
      setFit((prev) => (prev.by === by && prev.height === height && prev.wide === wide ? prev : { by, height, wide }));
      setScale((prev) => (Math.abs(prev - next) < 0.02 ? prev : next));
    };
    const fresh = () => {
      redraws.current = 0;
      measure();
    };
    again.current = measure;
    fresh();
    const ro = new ResizeObserver(fresh);
    ro.observe(el);
    if (contentRef.current) ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, [pieces, shrink]);
  // 칸 사이를 누르면 가장 가까운 칸이 눌린다 (nearTap.ts)
  useEffect(() => {
    const el = rootRef.current?.parentElement;
    return el ? watchNearTaps(el) : undefined;
  }, []);
  // 조이거나 줄여서 다시 그린 모습으로 바로 한 번 더 잰다: 크기 알림(ResizeObserver)만 기다리면 조이기 전에 잰 배율이 남을 때가 있다
  useLayoutEffect(() => {
    if (redraws.current++ < 6) again.current();
  }, [tight, scale, fit]);
  return (
    <ScaleContext.Provider value={scale}>
      <TightContext.Provider value={tight}>
        <div ref={rootRef} data-play-scale={scale.toFixed(2)} data-tight={tight ? '' : undefined} className="flex min-h-full w-full items-center justify-center">
          <div className="w-full" style={fit.by < 1 ? shrunkBox(Math.ceil(fit.height * fit.by)) : undefined}>
            <div ref={contentRef} data-scene="" data-shrink={fit.by < 1 ? fit.by : undefined} className="flex w-full justify-center" style={fit.by < 1 ? { width: fit.wide ? `${100 / fit.by}%` : undefined, transform: `scale(${fit.by})`, transformOrigin: fit.wide ? 'top left' : 'top center' } : undefined}>
              {children}
            </div>
          </div>
        </div>
      </TightContext.Provider>
    </ScaleContext.Provider>
  );
}
