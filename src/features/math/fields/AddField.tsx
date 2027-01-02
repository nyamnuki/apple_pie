import { useLayoutEffect, useRef, useState } from 'react';
import { Plus } from '../../../components/icons';
import ItemToken from './ItemToken';
import TenBox, { BOX_FROM } from './TenBox';
import CountBubble from './CountBubble';
import { usePlayScale, useTight, scaledPx } from './PlayScale';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'add' }>;

// 두 묶음과 사이 기호가 한 줄에 들어가는지. 들어가면 [묶음] + [묶음], 아니면 기호를 두 묶음 사이 가운데에 둔다.
// (flex-wrap 으로 두면 기호만 위 묶음 오른쪽에 남고 아래 묶음이 다음 줄로 내려간다)
export function groupsNeedStack(childWidths: readonly number[], gap: number, containerWidth: number): boolean {
  if (childWidths.length < 2) return false;
  if (containerWidth <= 0) return true;
  const needed = childWidths.reduce((sum, w) => sum + w, 0) + gap * (childWidths.length - 1);
  return needed > containerWidth + 1;
}

function gapPx(el: HTMLElement) {
  const raw = getComputedStyle(el).columnGap;
  if (raw === 'normal') return 0;
  const n = Number.parseFloat(raw);
  if (!Number.isFinite(n)) return 0;
  if (raw.endsWith('rem')) return n * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return n;
}

// 더하기: 처음 묶음(왼쪽)에 기다리는 물건(오른쪽)을 하나씩 옮기며 이어 센다
export default function AddField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t, formatNumber } = useI18n();
  const scale = usePlayScale();
  const tight = useTight();
  const compact = scene.start + scene.add > 10; // 물건이 많으면 조금 작게
  const { picked, pick } = useSequence({ steps: scene.add, mode, demoOrder: range(scene.add), onDone });
  const showNumbers = mode !== 'static';
  // 처음 묶음이 크면 꽉 찬 10 묶음은 10 상자로 (큰 수에서도 화면에 들어오게)
  const boxes = scene.start >= BOX_FROM ? Math.floor(scene.start / 10) : 0;
  const ones = scene.start - boxes * 10;
  const waiting = picked.length < scene.add;
  const rowRef = useRef<HTMLDivElement>(null);
  // 기본은 세로(기호가 두 묶음 사이). 한 줄에 들어가면 가로로 바꾼다.
  const [stacked, setStacked] = useState(true);

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const measure = () => {
      const kids = [...el.children] as HTMLElement[];
      const next = groupsNeedStack(
        kids.map((kid) => kid.offsetWidth), // 놀이판이 장면을 줄여도(PlayScale shrink) 바뀌지 않는 너비
        gapPx(el),
        el.clientWidth,
      );
      setStacked((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const kid of el.children) ro.observe(kid);
    return () => ro.disconnect();
  }, [waiting, picked.length, scene.start, scene.add, compact, scale, tight]);

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-4">
      <div
        ref={rowRef}
        data-add-layout={stacked ? 'stack' : 'row'}
        className={`flex w-full min-w-0 items-center justify-center ${tight ? 'gap-0.5' : 'gap-3'} ${stacked ? 'flex-col' : 'flex-row flex-nowrap'}`}
      >
        {/* 처음 묶음 + 옮겨 온 물건. 세로로 쌓이면 놀이판 너비까지, 나란히면 칸의 절반까지.
            다 옮기면 옆에 아무것도 없으므로 놀이판 너비를 다 쓴다: 절반만 쓰면 한두 개씩 길게 쌓여 아래가 가려졌다 (2027-01-02) */}
        <div className={`flex w-fit flex-wrap justify-center gap-2 rounded-3xl bg-wheat/70 ${tight ? 'p-1' : 'min-h-[88px] p-3'} ${stacked || !waiting ? 'max-w-full' : 'max-w-[min(20rem,45%)]'}`}>
          {range(boxes).map((b) => (
            <TenBox key={`b${b}`} item={scene.item} badge={showNumbers ? formatNumber((b + 1) * 10) : undefined} />
          ))}
          {range(ones).map((i) => (
            <ItemToken compact={compact} tight={tight} key={`s${i}`} item={scene.item} badge={showNumbers ? formatNumber(boxes * 10 + i + 1) : undefined} />
          ))}
          {picked.map((i, n) => (
            <ItemToken compact={compact} tight={tight} key={`a${i}`} item={scene.item} badge={formatNumber(scene.start + n + 1)} />
          ))}
        </div>

        {waiting && (
          <>
            <span className="shrink-0">
              <Plus size={tight ? 20 : scaledPx(36, scale)} strokeWidth={3} aria-hidden />
            </span>
            {/* 기다리는 물건. 칸보다 넓으면 안에서 줄바꿈한다. */}
            <div className={`flex w-fit flex-wrap justify-center gap-2 rounded-3xl border-4 border-dashed border-oak/40 ${tight ? 'p-1' : 'min-h-[88px] p-2'} ${stacked ? 'max-w-full' : 'max-w-[min(20rem,45%)]'}`}>
              {range(scene.add)
                .filter((i) => !picked.includes(i))
                .map((i) => (
                  <ItemToken compact={compact} tight={tight} key={`w${i}`} item={scene.item} onClick={mode === 'interactive' ? () => pick(i) : undefined} label={t('math.a11y.addItem')} />
                ))}
            </div>
          </>
        )}
      </div>
      {/* 낮은 놀이판에서는 다 옮긴 뒤에만 보인다: 그 전에는 물건마다 붙은 숫자로 센다. (소리로 세어 주는 일은 숨어서도 한다) */}
      {showNumbers && (
        <div className={tight && waiting ? 'sr-only' : undefined}>
          <CountBubble value={scene.start + picked.length} />
        </div>
      )}
    </div>
  );
}
