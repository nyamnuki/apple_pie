import ItemToken from './ItemToken';
import Character from '../../../components/characters/Character';
import { useTight } from './PlayScale';
import { range, useSequence, type FieldMode } from './useSequence';
import { CHARACTERS, type CharacterId } from '../../../data/characters/characters';
import { useI18n } from '../../../i18n';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'share' }>;

// 나눠 받는 두 친구
const FRIENDS: CharacterId[] = ['lulu', 'momo'];

const PlateCount = ({ n }: { n: string }) => (
  <span aria-hidden="true" className="text-3xl font-bold tabular-nums">
    {n}
  </span>
);

// 똑같이 나누기: 위의 물건을 하나씩 누르면 두 친구 접시에 번갈아 하나씩 놓인다.
// 접시마다 받은 수를 크게 보여 줘서, 다 나누면 두 수가 같은 것을 볼 수 있다.
export default function ShareField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const order = range(scene.total);
  const { picked, pick } = useSequence({ steps: scene.total, mode, demoOrder: order, onDone });
  const tight = useTight(); // 낮은 놀이판: 장면이 한눈에 들어오게
  const tiny = scene.total > 20 && mode === 'static'; // 물건이 아주 많으면 보기만 하는 그림은 더 작게
  const plates = FRIENDS.map((_, f) => picked.filter((_, k) => k % 2 === f));

  return (
    <div className={`flex w-full max-w-full flex-col items-center ${tight ? 'gap-2' : 'gap-3'}`}>
      {/* 나눌 물건 (나눠 준 자리는 점선으로 비워 둔다: 자리가 움직이지 않아 잘못 누르지 않게) */}
      <div className={`flex flex-wrap justify-center ${tight ? 'gap-1.5' : 'gap-2'}`}>
        {order.map((i) =>
          picked.includes(i) ? (
            <span key={i} data-given className="h-12 w-12 rounded-2xl border-2 border-dashed border-bark/20" aria-hidden="true" />
          ) : (
            <ItemToken key={i} item={scene.item} compact tight={tight} tiny={tiny} onClick={mode === 'interactive' ? () => pick(i) : undefined} label={t('math.a11y.shareItem')} />
          ),
        )}
      </div>
      {/* 두 친구의 접시 */}
      <div className="grid w-full grid-cols-2 gap-3">
        {plates.map((list, f) => (
          <div
            key={FRIENDS[f]}
            role="group"
            data-plate={f}
            aria-label={t('math.a11y.plate', { name: tKey(CHARACTERS[FRIENDS[f]].nameKey), n: formatNumber(list.length) })}
            className={`flex flex-col items-center rounded-[2rem] bg-white/70 ring-4 ring-mist ${tight ? 'p-1.5' : 'gap-1 p-2'}`}
          >
            {/* 낮은 놀이판에서는 받은 수를 친구 옆에 (아래에 두면 판 밖으로 밀린다) */}
            <div className="flex items-center gap-2">
              <Character id={FRIENDS[f]} expression={list.length > 0 ? 'happy' : 'default'} size={tight ? 44 : 56} />
              {tight && <PlateCount n={formatNumber(list.length)} />}
            </div>
            <div className={`flex flex-wrap justify-center gap-0.5 ${tight && mode === 'static' ? '' : 'min-h-[40px]'}`}>
              {list.map((i) => (
                <span key={i} className="animate-pop">
                  <ItemToken item={scene.item} size={26} compact />
                </span>
              ))}
            </div>
            {!tight && <PlateCount n={formatNumber(list.length)} />}
          </div>
        ))}
      </div>
    </div>
  );
}
