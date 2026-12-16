import { assetUrl } from '../../data/assets/assetRegistry';
import { useAssetStatus } from '../../services/assets/useAssetStatus';
import { FESTIVAL_ART_PATH } from './paintedMaps';
import type { PlazaMap } from './festivalLayout';
import { MAP_ASPECT, WALK_RADIUS } from './walk';

// 천하제일 수학대회 광장 그림: 마을과 같은 수채화 한 장 (제미나이로 그림, paintedMaps.ts 의 FESTIVAL_ART_PATH).
// 그림을 못 불러오면 축제 색 바탕 위에 걸을 수 있는 길만 옅게 그려서, 그래도 걸어 다닐 수 있게 한다.

// 화면 바탕 (장면 밖 그라데이션, Tailwind)
export const PLAZA_TINT = 'from-petal/60 via-cream to-apricot/60';

export function useFestivalArt() {
  const url = assetUrl(FESTIVAL_ART_PATH);
  const status = useAssetStatus(url);
  return { url, painted: status === 'ok' };
}

export function FestivalBackdrop({ map, url, painted }: { map: PlazaMap; url: string; painted: boolean }) {
  if (painted) return <img src={url} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none" />;
  return (
    <svg viewBox={`0 0 100 ${100 * MAP_ASPECT}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full bg-petal/40" aria-hidden="true">
      {map.paths.map((line, i) => (
        <polyline key={i} points={line.map(([x, y]) => `${x},${y * MAP_ASPECT}`).join(' ')} fill="none" stroke="#F4E6C8" strokeWidth={WALK_RADIUS * 2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
