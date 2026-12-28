import AssetIcon from '../../../components/AssetIcon';
import CountBubble from './CountBubble';
import { MATH_ITEMS } from '../../../data/math/items';
import { range, useSequence, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import { scaledPx, usePlayScale } from './PlayScale';
import type { MathItemId } from '../../../types/math';

// 같은 수씩 담긴 바구니. 바구니를 누르면 그 수만큼 이어 센다 (2, 4, 6… / 3, 6, 9…).
// showSign: 곱하기 표시를 그림 위에 같이 보여 준다 (차례는 언어마다: 한국어 '한 묶음의 수 × 묶음 수', 영어 '묶음 수 × 한 묶음의 수'). 답은 여전히 그림을 세어 구한다.
export default function EqualGroupsField({
  scene,
  mode,
  onDone,
  showSign = false,
}: {
  scene: { item: MathItemId; groups: number; size: number };
  mode: FieldMode;
  onDone?: () => void;
  showSign?: boolean;
}) {
  const { t, formatNumber } = useI18n();
  const order = range(scene.groups);
  const { picked, pick } = useSequence({ steps: order.length, mode, demoOrder: order, onDone });
  const counted = picked.length * scene.size;
  const { emoji, assetPath } = MATH_ITEMS[scene.item];
  const many = scene.groups * scene.size > 12 || scene.groups > 4;
  const icon = scaledPx(many ? 22 : 30, usePlayScale());

  return (
    <div className="flex w-full max-w-full flex-col items-center gap-3">
      {showSign && (
        <p data-times-sign className="rounded-full bg-cream/90 px-4 py-1 text-3xl font-bold text-wood [@media(max-height:500px)]:text-2xl" aria-label={t('math.a11y.timesSign', { groups: formatNumber(scene.groups), size: formatNumber(scene.size) })}>
          {t('math.timesExpr', { groups: formatNumber(scene.groups), size: formatNumber(scene.size) })}
        </p>
      )}
      <div className="flex max-w-full flex-wrap items-center justify-center gap-2">
        {order.map((g) => {
          const n = picked.indexOf(g);
          const body = (
            <>
              <span className={`grid gap-0.5 ${scene.size > 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {range(scene.size).map((k) => (
                  <AssetIcon key={k} path={assetPath} emoji={emoji} size={icon} />
                ))}
              </span>
              {n >= 0 && (
                <span className="absolute -right-2 -top-2 flex h-7 min-w-7 animate-pop items-center justify-center rounded-full bg-wood px-1 text-base font-bold text-cream">
                  {formatNumber((n + 1) * scene.size)}
                </span>
              )}
            </>
          );
          const frame = `relative flex min-h-14 min-w-14 items-center justify-center rounded-2xl border-4 p-1.5 ${n >= 0 ? 'border-wood/60 bg-apricot/50' : 'border-dashed border-oak/60 bg-cream/70'}`;
          return mode === 'interactive' && n < 0 ? (
            <button key={g} type="button" onClick={() => pick(g)} aria-label={t('math.a11y.countBasket', { n: formatNumber(scene.size) })} className={`${frame} shadow-pop-sm transition-transform active:scale-95`}>
              {body}
            </button>
          ) : (
            <span key={g} className={frame} aria-hidden="true">
              {body}
            </span>
          );
        })}
      </div>
      {mode !== 'static' && <CountBubble value={counted} />}
    </div>
  );
}
