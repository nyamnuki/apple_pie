import { X } from '../../../components/icons';
import AssetIcon from '../../../components/AssetIcon';
import { MATH_ITEMS } from '../../../data/math/items';
import type { MathItemId } from '../../../types/math';
import { scaledPx, usePlayScale } from './PlayScale';

interface Props {
  item: MathItemId;
  badge?: number | string; // 오른쪽 위 숫자 (센 순서)
  removed?: boolean; // 덜어 낸 물건 (흐리게 + ✕)
  leaving?: boolean; // 곧 덜어 낼 물건 (점선 테두리)
  onClick?: () => void; // 있으면 누를 수 있는 버튼이 된다
  label?: string; // 누를 수 있을 때 화면 읽기용 이름
  size?: number;
  compact?: boolean; // 물건이 많을 때 작은 칸 (56px, 놀이판이 넓으면 같이 커진다)
  tight?: boolean; // 낮은 놀이판에서 한눈에 들어오게 한 단계 더 작게 (48px 까지)
  tiny?: boolean; // 낮은 놀이판에 아주 많을 때 (40px). 누를 수 없는 그림에만: 누르면 48px 를 지킨다
}

// 수학 장면의 물건 하나 (사과, 꽃 등). 누르기 영역은 최소 56px (많으면 56, 적으면 64). 놀이판이 넓으면 최대 2배.
export default function ItemToken({ item, badge, removed, leaving, onClick, label, size: sizeProp, compact, tight, tiny: small }: Props) {
  const scale = usePlayScale();
  const tiny = small && tight && !onClick;
  const framePx = tiny ? 40 : tight ? (compact ? 48 : 56) : Math.max(56, scaledPx(compact ? 56 : 64, scale));
  const icon = sizeProp != null ? scaledPx(sizeProp, scale) : tiny ? 32 : tight ? (compact ? 36 : 44) : scaledPx(compact ? 42 : 52, scale);
  const { emoji, assetPath } = MATH_ITEMS[item];
  const frameStyle = { width: framePx, height: framePx };
  const body = (
    <>
      <span className={`flex items-center justify-center transition-all duration-300 ${removed ? 'scale-75 opacity-30' : ''}`}>
        <AssetIcon path={assetPath} emoji={emoji} size={icon} />
      </span>
      {badge !== undefined && !removed && (
        <span className="absolute -right-1 -top-1 flex h-7 min-w-7 animate-pop items-center justify-center rounded-full bg-wood px-1 text-base font-bold text-cream">
          {badge}
        </span>
      )}
      {removed && (
        <span className="absolute inset-0 flex items-center justify-center text-bark/85">
          <X size={Math.min(36, framePx - 8)} strokeWidth={3} aria-hidden />
        </span>
      )}
    </>
  );
  const frame = `relative flex items-center justify-center rounded-2xl ${leaving ? 'border-4 border-dashed border-oak/70' : ''}`;

  if (onClick)
    return (
      <button type="button" data-token="" onClick={onClick} aria-label={label} style={frameStyle} className={`${frame} bg-cream/70 shadow-pop-sm transition-transform active:scale-90`}>
        {body}
      </button>
    );
  return (
    <span data-token="" className={frame} style={frameStyle} aria-hidden="true">
      {body}
    </span>
  );
}
