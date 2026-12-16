import { useEffect, useRef } from 'react';
import type { RegionId } from '../../types/resources';
import type { Place, VillageMap } from './layout';
import { pixels, type Palette } from './pixel';
import { HEIGHT, WIDTH, paintVillage } from './paint';

// 걸어 다니는 마을 그림: 옛날 도트 RPG 마을 느낌의 픽셀 그림 (코드로 그림, 새 그림 파일 없음).
// 땅·나무·건물은 paint.ts 가 캔버스 한 장에 그린다 (한 칸 = 24점). 짙은 갈색 테두리 (docs/ART_BIBLE.md '마을 탐험 화면' 예외).

const OUTLINE = '#3A2A20';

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

// 마을 그림 한 장 (캔버스). 잠긴 출구 모양이 바뀌면 다시 그린다
export function VillageCanvas({ map, locked }: { map: VillageMap; locked: (p: Place) => boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const lockKey = map.places.map((p) => (locked(p) ? 1 : 0)).join('');
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const data = paintVillage({ map, locked });
    ctx.putImageData(new ImageData(data, WIDTH, HEIGHT), 0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, lockKey]);
  return <canvas ref={ref} width={WIDTH} height={HEIGHT} className="absolute inset-0 h-full w-full [image-rendering:pixelated]" aria-hidden="true" />;
}

// ===== 도트 루루 (12×16): 아래·위·옆, 걸음 두 동작 =====
export type Facing = 'down' | 'up' | 'left' | 'right';
const LULU_PALETTE: Palette = { o: OUTLINE, w: '#FBF1DF', p: '#F3C6D2', g: '#A8C3A0', G: '#7FA376', e: '#3B2E25', f: '#E99AB0', b: '#B9855A', s: 'rgba(91,70,54,0.2)' };
const HEAD_DOWN = ['  oo    oo  ', ' owpo  opwo ', ' owpo  opwo ', ' owwo fowwo ', ' oowwwwwwoo ', 'owwwwwwwwwwo', 'owwewwwwewwo', 'owpwwoowwpwo', ' owwwwwwwwo '];
const HEAD_UP = ['  oo    oo  ', ' owwo  owwo ', ' owwo  owwo ', ' owwo fowwo ', ' oowwwwwwoo ', 'owwwwwwwwwwo', 'owwwwwwwwwwo', 'owwwwwwwwwwo', ' owwwwwwwwo '];
const HEAD_SIDE = ['    oo oo   ', '   opwoowo  ', '   opwoowo  ', '   owwoowof ', '  oowwwwwwo ', ' owwwwwwwwwo', ' owwwwwwwewo', ' owwwwwwwwpo', '  owwwwwwwo '];
const BODY = [' oggggggggo ', 'oggGgbbgGggo', 'oggggggggggo', ' oggggggggo '];
const BODY_UP = [' oggggggggo ', 'oggGggggGggo', 'oggggggggggo', ' oggggggggo '];
const FEET = [
  ['  owo  owo  ', '  oo    oo  ', '  ssssssss  '],
  ['   owo owo  ', '   oo   oo  ', '  ssssssss  '],
];

export function luluRows(facing: Facing, step: 0 | 1): string[] {
  const head = facing === 'down' ? HEAD_DOWN : facing === 'up' ? HEAD_UP : HEAD_SIDE;
  const body = facing === 'up' ? BODY_UP : BODY;
  const rows = [...head, ...body, ...FEET[step]];
  return facing === 'left' ? rows.map((r) => [...r].reverse().join('')) : rows;
}

export function PixelLulu({ facing, step, height }: { facing: Facing; step: 0 | 1; height: number }) {
  const rows = luluRows(facing, step);
  return (
    <svg viewBox={`0 0 12 ${rows.length}`} width={(height * 12) / rows.length} height={height} shapeRendering="crispEdges" aria-hidden="true">
      {pixels(rows, LULU_PALETTE, 0, 0, 'lulu')}
    </svg>
  );
}
