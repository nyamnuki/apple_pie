import AssetIcon from '../../../components/AssetIcon';
import { ArrowLeft, ArrowRight } from '../../../components/icons';
import { MATH_ITEMS } from '../../../data/math/items';
import { useSequence, range, type FieldMode } from './useSequence';
import { useI18n } from '../../../i18n';
import type { MathScene } from '../../../types/math';

type Scene = Extract<MathScene, { kind: 'ordinal' }>;

// 몇 번째: 왼쪽이 맨 앞인 한 줄. 맨 앞부터 차례로만 누를 수 있어서 언제나 앞에서부터 센다 (1, 2, 3…).
// 뒤에서 세는 문제(from: 'back')는 맨 뒤(오른쪽)부터 차례로.
// 시범(확인하기·같이 세기)에서는 찾는 자리에 오면 그 친구를 둥근 테두리로 표시한다.
export default function OrdinalField({ scene, mode, onDone }: { scene: Scene; mode: FieldMode; onDone?: () => void }) {
  const { t, formatNumber } = useI18n();
  const n = scene.items.length;
  const back = scene.from === 'back';
  const { picked, pick } = useSequence({ steps: n, mode, demoOrder: range(n), onDone });
  const showTarget = (mode === 'demo' || mode === 'revealed') && picked.includes(scene.position - 1);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-end gap-1 border-b-8 border-dotted border-oak/50 px-1 pb-1 min-[400px]:gap-2 [@media(max-height:500px)_and_(max-width:700px)]:!gap-1">
        {scene.items.map((item, i) => {
          const step = back ? n - 1 - i : i; // 몇 번째로 세는 친구인지 (0부터)
          const counted = picked.includes(step);
          const next = mode === 'interactive' && step === picked.length; // 다음 차례만 누를 수 있다
          const target = showTarget && step === scene.position - 1;
          const { emoji, assetPath } = MATH_ITEMS[item];
          const body = (
            <>
              <AssetIcon path={assetPath} emoji={emoji} size={38} />
              {counted && (
                <span className="absolute -right-1 -top-2 flex h-6 min-w-6 animate-pop items-center justify-center rounded-full bg-wood px-1 text-sm font-bold text-cream">{formatNumber(step + 1)}</span>
              )}
            </>
          );
          const frame = `relative flex h-11 w-11 min-[400px]:h-14 min-[400px]:w-14 [@media(max-height:500px)_and_(max-width:700px)]:!h-11 [@media(max-height:500px)_and_(max-width:700px)]:!w-11 items-center justify-center rounded-2xl ${target ? 'ring-4 ring-wood' : ''} ${counted ? 'bg-apricot/60' : ''}`;
          // 좁은 폰에서는 친구가 44px 라서, 사이 틈까지(4px) 눌리게 넓힌다
          return next ? (
            <button key={item} type="button" onClick={() => pick(step)} aria-label={t(back ? 'math.a11y.lineItemBack' : 'math.a11y.lineItem')} className={`${frame} bg-cream shadow-pop-sm before:absolute before:-inset-1 before:content-['']`} data-line={i}>
              {body}
            </button>
          ) : (
            <span key={item} className={frame} aria-hidden="true" data-line={i} data-target={target || undefined}>
              {body}
            </span>
          );
        })}
      </div>
      {/* 맨 앞 표시 (왼쪽). 뒤에서 셀 때는 맨 뒤(오른쪽)도 눈에 띄게 */}
      <div className="flex w-full items-center gap-1 text-base font-bold" aria-hidden="true">
        <ArrowLeft size={20} />
        {t('math.front')}
        {back && (
          <span className="ml-auto flex items-center gap-1 rounded-full bg-sun px-2">
            {t('math.back')}
            <ArrowRight size={20} />
          </span>
        )}
      </div>
      <span className="sr-only">{t('math.a11y.lineInfo', { total: formatNumber(n) })}</span>
    </div>
  );
}
