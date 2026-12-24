import AssetIcon from '../../../components/AssetIcon';
import CountBubble from './CountBubble';
import { MATH_ITEMS } from '../../../data/math/items';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import { scaledPx, usePlayScale, useTight } from './PlayScale';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'array' }>;

// 칸 배열: 줄을 누르면 그 줄의 수만큼 이어 센다. 줄 사이가 드러나게 한 줄씩 띠로 둔다.
export default function ArrayField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t, formatNumber } = useI18n();
  const order = range(scene.rows);
  const { picked, pick } = useSequence({ steps: order.length, mode, demoOrder: order, onDone });
  const counted = picked.length * scene.cols;
  const { emoji, assetPath } = MATH_ITEMS[scene.item];
  const many = scene.rows * scene.cols > 12;
  // 낮은 놀이판에서 보기만 하는 그림은 줄을 얇게 붙인다: 다섯 줄도 물건을 줄이지 않고 한눈에 (누르는 줄은 56px 그대로)
  const thin = useTight() && mode !== 'interactive';
  const icon = scaledPx(many ? 22 : 32, usePlayScale());

  return (
    <div className={`flex w-full max-w-full flex-col items-center ${thin ? 'gap-1.5' : 'gap-3'}`}>
      <div className={`flex w-full max-w-full flex-col items-stretch ${thin ? 'gap-1' : 'gap-2'}`}>
        {order.map((row) => {
          const n = picked.indexOf(row);
          const body = (
            <>
              <span className="flex flex-1 flex-wrap items-center justify-center gap-1">
                {range(scene.cols).map((k) => (
                  <AssetIcon key={k} path={assetPath} emoji={emoji} size={icon} />
                ))}
              </span>
              {n >= 0 && (
                <span className="flex h-7 min-w-7 shrink-0 animate-pop items-center justify-center rounded-full bg-wood px-1 text-base font-bold text-cream">
                  {formatNumber((n + 1) * scene.cols)}
                </span>
              )}
            </>
          );
          const frame = `flex items-center gap-2 rounded-2xl px-2 ${thin ? 'border-2' : 'min-h-14 border-4 py-1'} ${n >= 0 ? 'border-wood/60 bg-apricot/50' : 'border-dashed border-oak/60 bg-cream/70'}`;
          return mode === 'interactive' && n < 0 ? (
            <button key={row} type="button" onClick={() => pick(row)} aria-label={t('math.a11y.countRow', { n: formatNumber(scene.cols) })} className={`${frame} shadow-pop-sm transition-transform active:scale-[0.98]`}>
              {body}
            </button>
          ) : (
            <span key={row} className={frame} aria-hidden="true">
              {body}
            </span>
          );
        })}
      </div>
      {mode !== 'static' && <CountBubble value={counted} />}
    </div>
  );
}
