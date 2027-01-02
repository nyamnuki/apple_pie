import { useState } from 'react';
import ItemToken from './ItemToken';
import TenBox, { BOX_FROM } from './TenBox';
import CountBubble from './CountBubble';
import { useTight } from './PlayScale';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import { itemNameKey } from '../../../data/math/items';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'subtract' }>;

// 10개씩 끊어 놓기 (한 줄에 5개, 두 줄이 10칸 상자 하나). '10에서 빼기'가 눈에 보이게 한다.
export const tenFrames = (indices: readonly number[]) =>
  Array.from({ length: Math.ceil(indices.length / 10) }, (_, f) => indices.slice(f * 10, f * 10 + 10));

// 빼기: 물건을 눌러 덜어 내고, 다 덜어 내면 남은 물건에 숫자를 붙여 센다
// selfCount: 문제 그림(static)에서도 아이가 덜어 낼 물건을 직접 눌러 볼 수 있다 (해 보기 처음부터).
//   다시 누르면 되돌린다. 다 덜어 내도 번호·'남은 수' 말풍선은 띄우지 않는다 (답은 아이가 고른다).
// hideLeaving: 덜어 낼 물건의 점선 표시를 숨긴다 (도전 단계 1부터: 점선 없는 것만 세면 답이 나오지 않게)
export default function SubtractField({
  scene,
  mode,
  onDone,
  selfCount = false,
  hideLeaving = false,
}: {
  scene: Scene;
  mode: FieldMode;
  onDone?: () => void;
  selfCount?: boolean;
  hideLeaving?: boolean;
}) {
  const { t, formatNumber } = useI18n();
  const all = range(scene.start);
  // 자동 진행할 때는 끝에서부터 덜어 낸다
  const { picked, pick, finished } = useSequence({ steps: scene.remove, mode, demoOrder: [...all].reverse(), onDone });
  // 문제 그림에서 아이가 직접 덜어 내 본 물건 (진행·점수와 상관없는 연습)
  const tally = selfCount && mode === 'static';
  const [tried, setTried] = useState<number[]>([]);
  const toggle = (i: number) => setTried((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));
  const gone = tally ? tried : picked;
  const remaining = all.filter((i) => !gone.includes(i));
  // 처음 수가 크면 덜어 내지 않는 앞쪽의 꽉 찬 10 묶음은 10 상자로 (덜어 낼 물건은 모두 낱개로 남긴다)
  const boxes = scene.start >= BOX_FROM ? Math.floor((scene.start - scene.remove) / 10) : 0;
  const loose = all.filter((i) => i >= boxes * 10);
  const looseLeft = remaining.filter((i) => i >= boxes * 10);
  // 물건이 다섯 개 넘으면 작은 칸 (한 줄에 5개씩이 좁은 화면에도 들어가게)
  const compact = scene.start > 5;
  const tight = useTight(); // 낮은 놀이판: 덜어 낼 물건이 아래로 숨지 않게
  const item = t(itemNameKey(scene.item));

  return (
    <div className={`flex flex-col items-center ${tight ? 'gap-2' : 'gap-4'}`}>
      <div className={`flex max-w-full flex-wrap items-start justify-center rounded-3xl bg-wheat/70 ${tight || scene.start > 24 ? 'gap-1.5 p-2' : 'gap-3 p-3'}`}>
        {range(boxes).map((b) => (
          <TenBox key={`b${b}`} item={scene.item} badge={finished && mode !== 'static' ? formatNumber((b + 1) * 10) : undefined} />
        ))}
        {tenFrames(loose).map((frame) => (
          <div key={frame[0]} data-ten-frame="" className={`grid grid-cols-5 ${tight ? 'gap-1.5' : 'gap-2'}`}>
            {frame.map((i) => {
              const removed = gone.includes(i);
              const leftIndex = looseLeft.indexOf(i);
              const canTap = tally || (mode === 'interactive' && !removed && !finished);
              return (
                <ItemToken
                  compact={compact}
                  tight={tight}
                  key={i}
                  item={scene.item}
                  removed={removed}
                  // 문제만 보여줄 때는 덜어 낼 물건(끝에서부터)에 점선 표시 (도전 단계가 오르면 숨긴다)
                  leaving={mode === 'static' && !hideLeaving && !removed && i >= scene.start - scene.remove}
                  badge={finished && mode !== 'static' && leftIndex >= 0 ? formatNumber(boxes * 10 + leftIndex + 1) : undefined}
                  onClick={canTap ? () => (tally ? toggle(i) : pick(i)) : undefined}
                  label={t('math.a11y.removeItem', { item, n: formatNumber(i + 1) })}
                />
              );
            })}
          </div>
        ))}
      </div>
      {mode !== 'static' && finished && <CountBubble value={remaining.length} sayOnShow />}
    </div>
  );
}
