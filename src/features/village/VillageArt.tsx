import { useEffect, useRef } from 'react';
import type { Place, SceneId, VillageMap } from './layout';
import { CRITTER_H, CRITTER_W, paintCritter, type CritterId } from './critters';
import { LULU_H, LULU_W, paintLulu, type Facing } from './lulu';
import { HEIGHT, WIDTH, paintVillage } from './paint';

// 걸어 다니는 마을 그림: 옛날 도트 RPG 마을 느낌의 픽셀 그림 (코드로 그림, 새 그림 파일 없음).
// 땅·나무·건물은 paint.ts 가 캔버스 한 장에 그린다 (한 칸 = 32점). 짙은 갈색 테두리 (docs/ART_BIBLE.md '마을 탐험 화면' 예외).

// 화면 바탕 (장면 밖 그라데이션, Tailwind)
export const GROUND_TINT: Record<SceneId, { shell: string }> = {
  acornVillage: { shell: 'from-moss/70 via-cream to-moss' },
  moonlightForest: { shell: 'from-lavender/80 via-mist/60 to-lavender' },
  crystalCave: { shell: 'from-mist/80 via-cream to-mist' },
  sunnyMeadow: { shell: 'from-apricot/60 via-cream to-moss' },
  windyHill: { shell: 'from-petal/50 via-cream to-moss' },
  rainbowLake: { shell: 'from-mist/70 via-cream to-sage/60' },
  appleOrchard: { shell: 'from-sage/60 via-cream to-moss' },
  festival: { shell: 'from-petal/60 via-cream to-apricot/60' },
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

// ===== 도트 루루: 배경과 같은 크기의 점 (lulu.ts) =====
export type { Facing };

export function PixelLulu({ facing, step, height }: { facing: Facing; step: 0 | 1; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, LULU_W, LULU_H);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(paintLulu(facing, step)), LULU_W, LULU_H), 0, 0);
  }, [facing, step]);
  return <canvas ref={ref} width={LULU_W} height={LULU_H} style={{ height, width: (height * LULU_W) / LULU_H }} className="block [image-rendering:pixelated]" aria-hidden="true" />;
}

// 응원석 친구 한 명 (critters.ts, 루루와 같은 점 크기)
export function CritterSprite({ id, height }: { id: CritterId; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(paintCritter(id)), CRITTER_W, CRITTER_H), 0, 0);
  }, [id]);
  return <canvas ref={ref} width={CRITTER_W} height={CRITTER_H} style={{ height, width: (height * CRITTER_W) / CRITTER_H }} className="block [image-rendering:pixelated]" aria-hidden="true" />;
}
