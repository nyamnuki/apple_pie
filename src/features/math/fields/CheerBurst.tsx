import AssetIcon from '../../../components/AssetIcon';
import { MATH_ITEMS } from '../../../data/math/items';
import type { MathItemId, MathScene } from '../../../types/math';

// 맞힌 뒤 한 줄로 모아 보여줄 물건. 한 줄에 다 들어가면 최대 8개만 (나머지는 큰 숫자가 말한다).
export function cheerItems(scene: MathScene): { item: MathItemId; n: number } | null {
  switch (scene.kind) {
    case 'count':
      return { item: scene.item, n: scene.total };
    case 'add':
      return { item: scene.item, n: scene.start + scene.add };
    case 'subtract':
      return { item: scene.item, n: Math.max(0, scene.start - scene.remove) };
    case 'groups':
      return { item: scene.item, n: scene.groups * scene.size + scene.ones };
    case 'pairs':
    case 'share':
      return { item: scene.item, n: scene.total };
    case 'double':
      return { item: scene.item, n: scene.n * 2 };
    case 'equalGroups':
    case 'times':
      return { item: scene.item, n: scene.groups * scene.size };
    case 'array':
      return { item: scene.item, n: scene.rows * scene.cols };
    case 'makeTen':
      return { item: scene.item, n: 10 };
    case 'pattern':
      return scene.unit[0] ? { item: scene.unit[0], n: Math.min(scene.shown, 8) } : null;
    default:
      return null;
  }
}

// 20개까지는 있는 그대로 모아 보여 준다 (많으면 두 줄). 그보다 많으면 개수가 안 맞게 잘리지 않고 큰 숫자만.
const LINE = 20;

// 정답이면 센 물건이 통통 튀며 모이고, 숫자가 커진다 (약 1초, CSS 한 번).
// 움직임 줄이기에서는 애니메이션을 붙이지 않는다 (index.css).
export default function CheerBurst({ scene, label }: { scene: MathScene; label: string }) {
  const pack = cheerItems(scene);
  const shown = pack && pack.n > 0 && pack.n <= LINE ? pack.n : 0;
  const art = pack ? MATH_ITEMS[pack.item] : null;
  const icon = shown > 12 ? 28 : shown > 8 ? 36 : 48;
  return (
    <div className="flex w-full flex-col items-center gap-3" data-cheer="1">
      {art && shown > 0 && (
        <div className={`flex max-w-full items-center justify-center gap-1 ${shown > 8 ? 'flex-wrap' : 'flex-nowrap'}`}>
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} className="cheer-token" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
              <AssetIcon path={art.assetPath} emoji={art.emoji} size={icon} />
            </span>
          ))}
        </div>
      )}
      <p className="cheer-number text-6xl font-bold leading-none text-wood" data-cheer-number="">
        {label}
      </p>
    </div>
  );
}
