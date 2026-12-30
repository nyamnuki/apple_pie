import { useEffect, useState, type CSSProperties } from 'react';
import { paintWorld, paintBarrier, WIDTH, HEIGHT, BARRIER_W, BARRIER_H } from './paintWorld';
import { paintLulu, LULU_W, LULU_H, type Facing } from './lulu';
import { paintOpponent, OPPONENT_W, OPPONENT_H, type OpponentId } from './opponents';

// ===== 도트 그림을 화면에 놓기 =====
// 점 배열(RGBA)을 한 번 그림 주소(PNG)로 바꿔 담아 두고 <img> 로 보여 준다.
// 확대할 때는 점이 번지지 않게 (pixelated). 1배보다 작게 줄일 때만 부드럽게 줄인다 (점이 빠져 보이지 않게).
// 크기는 화면의 진짜 점으로 잰다: 아이폰은 한 칸이 진짜 점 2~3개라, 지도를 0.9배로 놓아도 실제로는 2.7배로 키우는 것이다.
// 예전에는 이때도 부드럽게 늘려서 폰에서 지도가 흐릿했다 (2026-12-30).

const urls = new Map<string, string>();

function toUrl(key: string, data: Uint8ClampedArray, w: number, h: number): string | null {
  const hit = urls.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
  const url = canvas.toDataURL('image/png');
  urls.set(key, url);
  return url;
}

export const isCrisp = (scale: number, dpr: number) => scale * dpr >= 1;
export const pixelStyle = (scale: number): CSSProperties => ({ imageRendering: isCrisp(scale, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1) ? 'pixelated' : 'auto' });

// 큰 지도 그림: 처음 한 번 그리는 데 시간이 조금 걸려서, 화면을 먼저 보이고 바로 다음에 그린다
export function worldUrlNow(): string | null {
  return urls.get('world') ?? null;
}
export function useWorldUrl(): string | null {
  const [url, setUrl] = useState<string | null>(worldUrlNow);
  useEffect(() => {
    if (url) return;
    const id = window.setTimeout(() => setUrl(toUrl('world', paintWorld(), WIDTH, HEIGHT)), 0);
    return () => window.clearTimeout(id);
  }, [url]);
  return url;
}

// 지도에 가기 전(방에 있을 때 등) 한가할 때 미리 그려 두기
export function prewarmWorld() {
  if (typeof window === 'undefined' || urls.has('world')) return;
  const run = () => toUrl('world', paintWorld(), WIDTH, HEIGHT);
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 });
  else window.setTimeout(run, 1500);
}

export const luluUrl = (facing: Facing, step: 0 | 1) => toUrl(`lulu-${facing}-${step}`, paintLulu(facing, step), LULU_W, LULU_H);
export const opponentUrl = (id: OpponentId) => toUrl(`opp-${id}`, paintOpponent(id), OPPONENT_W, OPPONENT_H);
export const barrierUrl = () => toUrl('barrier', paintBarrier(), BARRIER_W, BARRIER_H);

// 발이 (x, y) 에 닿게 서 있는 도트 인물 (x, y 는 지도 점 좌표 × scale)
export function Standing({ url, w, h, x, y, scale, flip = false, className = '', z = 0 }: { url: string | null; w: number; h: number; x: number; y: number; scale: number; flip?: boolean; className?: string; z?: number }) {
  if (!url) return null;
  return (
    <span className="pointer-events-none absolute block" style={{ left: x, top: y, width: 0, height: 0, zIndex: z }} aria-hidden="true">
      <span className="absolute bottom-0 left-0 block" style={{ transform: `translateX(-50%) scaleX(${flip ? -1 : 1})` }}>
        <img src={url} alt="" draggable={false} className={`block max-w-none select-none ${className}`} style={{ width: w * scale, height: h * scale, ...pixelStyle(scale) }} />
      </span>
    </span>
  );
}

// 상대 친구 (다른 화면에서 크게 보여 줄 때)
export function OpponentPortrait({ id, size, className = '' }: { id: OpponentId; size: number; className?: string }) {
  const url = opponentUrl(id);
  if (!url) return null;
  const scale = size / OPPONENT_H;
  return <img src={url} alt="" aria-hidden="true" draggable={false} className={`block max-w-none select-none ${className}`} style={{ width: OPPONENT_W * scale, height: size, ...pixelStyle(scale) }} />;
}
