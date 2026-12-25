import ItemToken from './ItemToken';
import CountBubble from './CountBubble';
import AssetIcon from '../../../components/AssetIcon';
import { MATH_ITEMS } from '../../../data/math/items';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import { scaledPx, usePlayScale, useTight } from './PlayScale';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'groups' }>;

// 묶어 세기: 묶음을 누르면 묶음 크기만큼, 낱개를 누르면 1 씩 늘어난다.
// 배지에는 '누른 순간까지 센 수'가 붙는다 (2, 4, 6… 또는 10, 20, 21…).
// 순서: 0 ~ groups-1 은 묶음, 그 뒤는 낱개
export default function GroupsField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t, formatNumber } = useI18n();
  const order = range(scene.groups + scene.ones);
  const { picked, pick } = useSequence({ steps: order.length, mode, demoOrder: order, onDone });
  const valueOf = (i: number) => (i < scene.groups ? scene.size : 1);
  // 누른 순서대로 더한 수
  const runningTotal = (upTo: number) => picked.slice(0, upTo + 1).reduce((sum, i) => sum + valueOf(i), 0);
  const counted = picked.reduce((sum, i) => sum + valueOf(i), 0);
  const { emoji, assetPath } = MATH_ITEMS[scene.item];
  const scale = usePlayScale();
  const tight = useTight(); // 낮은 놀이판: 장면이 한눈에 들어오게
  const ten = scene.size >= 10;
  const five = scene.size === 5;
  const dice = tight && window.innerHeight <= 600 ? 20 : 24; // 가장 낮은 화면(아이폰 SE)에서는 5묶음이 한 줄에 넷씩 들어가게

  // 낮은 놀이판의 5묶음은 촘촘하게 (누르는 단계는 빼고): 주사위 눈을 바짝 붙이고, 따로 있는 것도 묶음만 한 칸에 두 줄로 모은다.
  // 묶음이 일곱 개만 돼도 두 줄이라, 넉넉하게 그리면 줄어든 그림이 세기 어려울 만큼 작아졌다
  // 2묶음이 아주 많을 때도 (어려운 단계의 40묶음): 테두리와 틈을 줄여 한 줄에 더 놓는다
  const slim = scene.size === 2 && scene.groups > 15 && tight && mode !== 'interactive';
  const dense = five && tight && mode !== 'interactive';

  return (
    <div className={`flex flex-col items-center ${tight ? 'gap-2' : 'gap-4'}`}>
      <div className={`flex max-w-full flex-wrap items-center justify-center ${dense && scene.groups > 12 ? 'gap-1' : slim ? 'gap-1.5' : tight ? 'gap-2' : 'gap-3'}`}>
        {range(scene.groups).map((g) => {
          const n = picked.indexOf(g);
          const body = (
            <>
              {/* 10묶음은 5개씩 두 줄 (10칸 틀), 5묶음은 주사위 눈 모양 (3×3 의 네 귀퉁이와 가운데), 2묶음은 나란히 */}
              {dense ? (
                <Dice size={dice}>{(size) => <AssetIcon path={assetPath} emoji={emoji} size={size} />}</Dice>
              ) : five ? (
                <span className="grid grid-cols-3 gap-0.5">
                  {range(9).map((k) =>
                    k % 2 === 0 ? <AssetIcon key={k} path={assetPath} emoji={emoji} size={scaledPx(dice, scale)} /> : <span key={k} style={{ width: dice, height: dice }} />,
                  )}
                </span>
              ) : (
                <span className={`grid gap-0.5 ${ten ? 'grid-cols-5' : 'grid-cols-2'}`} data-ten-group={ten ? '' : undefined}>
                  {range(scene.size).map((k) => (
                    <AssetIcon key={k} path={assetPath} emoji={emoji} size={slim ? 28 : scaledPx(ten ? 22 : 34, scale)} />
                  ))}
                </span>
              )}
              {n >= 0 && (
                <span className="absolute -right-2 -top-2 flex h-7 min-w-7 animate-pop items-center justify-center rounded-full bg-wood px-1 text-base font-bold text-cream">
                  {formatNumber(runningTotal(n))}
                </span>
              )}
            </>
          );
          const frame = `relative flex items-center justify-center ${dense || slim ? 'rounded-xl border-2 p-px' : `min-h-14 min-w-14 rounded-2xl border-4 ${tight ? 'p-0.5' : 'p-1.5'}`} ${n >= 0 ? 'border-wood/60 bg-apricot/50' : 'border-dashed border-oak/60 bg-cream/70'}`;
          return mode === 'interactive' && n < 0 ? (
            <button
              key={g}
              type="button"
              onClick={() => pick(g)}
              aria-label={t('math.a11y.countGroup', { n: formatNumber(scene.size) })}
              className={`${frame} shadow-pop-sm transition-transform active:scale-95`}
            >
              {body}
            </button>
          ) : (
            <span key={g} className={frame} aria-hidden="true">
              {body}
            </span>
          );
        })}
        {dense && scene.ones > 0 && (
          <span className={`grid ${scene.ones > 1 ? 'grid-cols-2' : ''}`} aria-hidden="true">
            {range(scene.ones).map((k) => {
              const n = picked.indexOf(scene.groups + k);
              return (
                <span key={k} data-token="" className="relative flex items-center justify-center" style={{ width: dice + 8, height: dice + 8 }}>
                  <AssetIcon path={assetPath} emoji={emoji} size={dice + 4} />
                  {/* 바로 옆 그림을 가리지 않게 마지막으로 센 것에만 번호 */}
                  {n >= 0 && n === picked.length - 1 && (
                    <span className="absolute -right-2 -top-2 flex h-7 min-w-7 animate-pop items-center justify-center rounded-full bg-wood px-1 text-base font-bold text-cream">{formatNumber(runningTotal(n))}</span>
                  )}
                </span>
              );
            })}
          </span>
        )}
        {(dense ? [] : range(scene.ones)).map((k) => {
          const i = scene.groups + k;
          const n = picked.indexOf(i);
          return (
            <ItemToken
              key={i}
              tight={tight}
              tiny={scene.ones > 4}
              compact={tight && scene.ones > 4}
              item={scene.item}
              badge={n >= 0 ? formatNumber(runningTotal(n)) : undefined}
              onClick={mode === 'interactive' && n < 0 ? () => pick(i) : undefined}
              label={t('math.a11y.countItem')}
            />
          );
        })}
      </div>
      {mode !== 'static' && <CountBubble value={counted} />}
    </div>
  );
}

// 주사위 눈 다섯: 네 귀퉁이와 가운데. 그림 두 개 반 너비 안에 서로 겹치지 않게
function Dice({ size, children }: { size: number; children: (size: number) => JSX.Element }) {
  const far = size * 1.5;
  const mid = far / 2;
  return (
    <span className="relative block" style={{ width: size + far, height: size + far }}>
      {[
        [0, 0],
        [far, 0],
        [mid, mid],
        [0, far],
        [far, far],
      ].map(([left, top], k) => (
        <span key={k} className="absolute" style={{ left, top }}>
          {children(size)}
        </span>
      ))}
    </span>
  );
}
