import { useEffect, useRef } from 'react';
import type { PlazaMap, PlazaPlace } from './festivalLayout';
import { CRITTER_H, CRITTER_W, paintCritter, type CritterId } from './critters';
import { LULU_H, LULU_W, paintLulu, type Facing } from './lulu';
import { HEIGHT, WIDTH, paintPlaza } from './paint';

// 천하제일 수학대회 광장 그림: 2단계의 도트 그림 (코드로 그림, 새 그림 파일 없음).
// 땅·나무·무대는 paint.ts 가 캔버스 한 장에 그린다 (한 칸 = 32점). 마을 7곳은 수채화 그림(VillageArt.tsx)이다.

// 화면 바탕 (장면 밖 그라데이션, Tailwind)
export const PLAZA_TINT = 'from-petal/60 via-cream to-apricot/60';

// 광장 그림 한 장 (캔버스). 잠긴 출구 모양이 바뀌면 다시 그린다
export function PlazaCanvas({ map, locked }: { map: PlazaMap; locked: (p: PlazaPlace) => boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const lockKey = map.places.map((p) => (locked(p) ? 1 : 0)).join('');
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const data = paintPlaza({ map, locked });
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
