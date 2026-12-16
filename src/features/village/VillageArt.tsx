import { assetUrl } from '../../data/assets/assetRegistry';
import { useAssetStatus } from '../../services/assets/useAssetStatus';
import type { RegionId } from '../../types/resources';
import { PAINTED_MAPS, villageArtPath } from './paintedMaps';
import { MAP_ASPECT, WALK_RADIUS } from './walk';

// 걸어 다니는 마을 그림: 마을마다 수채화 한 장 (paintedMaps.ts, 제미나이로 그린 새 그림).
// 그림을 못 불러오면 마을 색 바탕 위에 걸을 수 있는 길만 옅게 그려서, 그래도 걸어 다닐 수 있게 한다.

// 화면 바탕 (장면 밖 그라데이션, Tailwind)
export const GROUND_TINT: Record<RegionId, { shell: string }> = {
  acornVillage: { shell: 'from-moss/70 via-cream to-moss' },
  moonlightForest: { shell: 'from-lavender/80 via-mist/60 to-lavender' },
  crystalCave: { shell: 'from-mist/80 via-cream to-mist' },
  sunnyMeadow: { shell: 'from-apricot/60 via-cream to-moss' },
  windyHill: { shell: 'from-petal/50 via-cream to-moss' },
  rainbowLake: { shell: 'from-mist/70 via-cream to-sage/60' },
  appleOrchard: { shell: 'from-sage/60 via-cream to-moss' },
};

// 마을 그림 한 장. 그림이 떴는지(painted)를 알려 준다 (안 떴으면 장소 단추에 바탕색을 깐다)
export function useVillageArt(region: RegionId) {
  const url = assetUrl(villageArtPath(region));
  const status = useAssetStatus(url);
  return { url, painted: status === 'ok' };
}

export function VillageBackdrop({ region, url, painted }: { region: RegionId; url: string; painted: boolean }) {
  if (painted) return <img src={url} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none" />;
  return (
    <svg viewBox={`0 0 100 ${100 * MAP_ASPECT}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full bg-moss/40" aria-hidden="true">
      {PAINTED_MAPS[region].paths.map((line, i) => (
        <polyline key={i} points={line.map(([x, y]) => `${x},${y * MAP_ASPECT}`).join(' ')} fill="none" stroke="#F4E6C8" strokeWidth={WALK_RADIUS * 2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
