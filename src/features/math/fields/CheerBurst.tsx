import AssetIcon from '../../../components/AssetIcon';
import { NoCountBubble } from './CountBubble';
import SceneField from './SceneField';
import { MATH_ITEMS } from '../../../data/math/items';
import type { MathItemId, MathScene } from '../../../types/math';

// 맞힌 뒤 한곳에 모아 보여줄 물건. 답이 곧 물건의 개수인 장면만: 그림의 개수와 아래 큰 수가 늘 같다.
// 나머지(10 만들기, 나누기, 규칙, 시계, 길이 …)는 null: 다 해 본 모습의 문제 그림을 그대로 두고 답을 함께 보여 준다.
// 그림이 사라지거나 답이 아닌 물건이 모이면 아이가 답을 그림과 견줄 수 없다 (2027-01-02)
export function cheerItems(scene: MathScene): { item: MathItemId; n: number } | null {
  const pack = (item: MathItemId, n: number) => (n > 0 && n <= LINE ? { item, n } : null);
  switch (scene.kind) {
    case 'count':
      return pack(scene.item, scene.total);
    case 'add':
      return pack(scene.item, scene.start + scene.add);
    case 'subtract':
      return pack(scene.item, scene.start - scene.remove);
    case 'groups':
      return pack(scene.item, scene.groups * scene.size + scene.ones);
    case 'double':
      return pack(scene.item, scene.n * 2);
    case 'equalGroups':
    case 'times':
      return pack(scene.item, scene.groups * scene.size);
    case 'array':
      return pack(scene.item, scene.rows * scene.cols);
    default:
      return null;
  }
}

// 20개까지는 있는 그대로 모아 보여 준다 (많으면 두 줄). 그보다 많으면 묶어 센 문제 그림을 그대로 둔다.
const LINE = 20;

// 정답이면 센 물건이 통통 튀며 모이고, 숫자가 커진다 (약 1초, CSS 한 번).
// 움직임 줄이기에서는 애니메이션을 붙이지 않는다 (index.css).
export default function CheerBurst({ scene, label }: { scene: MathScene; label: string }) {
  const pack = cheerItems(scene);
  const shown = pack?.n ?? 0;
  const art = pack ? MATH_ITEMS[pack.item] : null;
  const icon = shown > 12 ? 28 : shown > 8 ? 36 : 48;
  return (
    <div className="flex w-full flex-col items-center gap-3" data-cheer="1">
      {art ? (
        <div className={`flex max-w-full items-center justify-center gap-1 ${shown > 8 ? 'flex-wrap' : 'flex-nowrap'}`} data-cheer-items={shown}>
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} className="cheer-token" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
              <AssetIcon path={art.assetPath} emoji={art.emoji} size={icon} />
            </span>
          ))}
        </div>
      ) : (
        <div className="flex w-full justify-center" data-cheer-scene={scene.kind}>
          <NoCountBubble.Provider value>
            <SceneField scene={scene} mode="revealed" />
          </NoCountBubble.Provider>
        </div>
      )}
      <p className={`cheer-number ${art ? 'text-6xl' : 'text-5xl'} font-bold leading-none text-wood`} data-cheer-number="">
        {label}
      </p>
    </div>
  );
}
