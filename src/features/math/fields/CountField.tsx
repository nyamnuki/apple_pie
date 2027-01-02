import ItemToken from './ItemToken';
import CountBubble from './CountBubble';
import { useTight } from './PlayScale';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'count' }>;

// 수 세기: 물건을 하나씩 누르면 센 순서대로 숫자가 붙는다
// selfCount: 문제 그림(static)에서도 아이가 물건을 짚어 가며 셀 수 있게 한다 (해 보기 처음부터).
//   번호는 붙지만 '모두 몇 개' 말풍선은 띄우지 않고, 다 세도 끝났다고 알리지 않는다 (답은 아이가 고른다).
export default function CountField({ scene, mode, onDone, selfCount = false }: { scene: Scene; mode: FieldMode; onDone?: () => void; selfCount?: boolean }) {
  const { t, formatNumber } = useI18n();
  const compact = scene.total > 10; // 물건이 많으면 조금 작게
  const tight = useTight(); // 낮은 놀이판: 셀 물건이 아래로 숨지 않게
  const many = scene.total > 24; // 사이를 좁혀 물건을 크게: 어려움의 높은 단계는 놀이판에 맞추느라 물건이 손가락보다 작아진다 (2027-01-02)
  const order = range(scene.total);
  const tally = selfCount && mode === 'static';
  const { picked, pick } = useSequence({ steps: scene.total, mode: tally ? 'interactive' : mode, demoOrder: order, onDone: tally ? undefined : onDone });

  return (
    <div className={`flex flex-col items-center ${tight ? 'gap-2' : 'gap-4'}`}>
      <div className={`flex max-w-full flex-wrap justify-center ${many ? 'gap-1' : tight ? 'gap-1.5' : 'gap-3'}`}>
        {order.map((i) => {
          const n = picked.indexOf(i);
          return (
            <ItemToken
              compact={compact}
              // 56px 보다 작아지지는 않는다
              tight={tight && !compact}
              key={i}
              item={scene.item}
              badge={n >= 0 ? formatNumber(n + 1) : undefined}
              onClick={(mode === 'interactive' || tally) && n < 0 ? () => pick(i) : undefined}
              label={t('math.a11y.countItem')}
            />
          );
        })}
      </div>
      {mode !== 'static' && <CountBubble value={picked.length} />}
    </div>
  );
}
