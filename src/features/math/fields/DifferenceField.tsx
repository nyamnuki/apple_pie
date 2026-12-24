import ItemToken from './ItemToken';
import CountBubble from './CountBubble';
import { useTight } from './PlayScale';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'difference' }>;

// 몇 개 더 많을까: 두 줄을 한 칸씩 위아래로 세운다. 아래 줄 물건을 누르면 위 물건과 짝(막대로 이어짐).
// 다 짝지으면 짝 없는 위 줄 물건에 1, 2, 3… 번호, 아래 동그라미가 '몇 개 더'.
export default function DifferenceField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t, formatNumber } = useI18n();
  const { picked, pick, finished } = useSequence({ steps: scene.b, mode, demoOrder: range(scene.b), onDone });
  const tight = useTight(); // 낮은 놀이판: 장면이 한눈에 들어오게
  // 낮은 놀이판에 짝이 많으면 보기만 하는 그림은 칸을 작게: 여섯씩 두 줄이면 통째로 줄이지 않아도 들어온다
  const tiny = tight && scene.a > 6 && mode !== 'interactive';
  const showExtra = finished && mode !== 'static';

  return (
    <div className={`flex flex-col items-center ${tight ? 'gap-2' : 'gap-4'}`}>
      {/* 한 칸 = 한 짝. 칸마다 테두리를 둘러, 줄이 접혀도 위아래 짝이 한 덩어리로 보이게 한다 */}
      <div className={`flex max-w-full flex-wrap justify-center gap-x-1.5 ${tight ? 'gap-y-2' : 'gap-y-4'}`}>
        {range(scene.a).map((i) => {
          const paired = picked.includes(i);
          const extra = i >= scene.b;
          return (
            <div key={i} className={`flex ${tiny ? 'w-[2.75rem]' : 'w-[3.25rem]'} flex-col items-center rounded-2xl ${tight ? 'py-0.5' : 'py-1'} ring-2 ${paired ? 'bg-apricot/60 ring-wood/40' : 'bg-cream/70 ring-oak/30'}`} data-column={i}>
              <ItemToken compact tight={tight} tiny={tiny} item={scene.itemA} badge={showExtra && extra ? formatNumber(i - scene.b + 1) : undefined} />
              {/* 짝을 지으면 위아래를 잇는 막대 */}
              <span className={`${tight ? 'h-1.5' : 'h-3'} w-1 rounded ${paired ? 'bg-wood' : 'bg-transparent'}`} aria-hidden="true" />
              {i < scene.b ? (
                <ItemToken
                  compact
                  tight={tight}
                  tiny={tiny}
                  item={scene.itemB}
                  onClick={mode === 'interactive' && !paired ? () => pick(i) : undefined}
                  label={t('math.a11y.matchItem')}
                />
              ) : (
                <span className={`${tiny ? 'h-10 w-10' : 'h-12 w-12'} rounded-2xl border-4 border-dashed border-bark/20`} aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
      {showExtra && <CountBubble value={scene.a - scene.b} sayOnShow />}
    </div>
  );
}
