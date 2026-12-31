import { C, Canvas, rgb, type RGB } from './pixel';

// 도트 루루: 큰 지도와 같은 크기의 점으로 그린다 (가로 30 × 세로 44점, 지도 한 칸 = 32점).
// 둥근 모양(머리·귀·몸·망토·발)을 겹쳐 놓고, 바깥은 짙은 테두리, 안쪽은 왼쪽 위가 밝게 칠한다.
// 아래·위·옆(오른쪽, 왼쪽은 뒤집기) × 걸음 두 동작.

export const LULU_W = 30;
export const LULU_H = 44;
export type Facing = 'down' | 'up' | 'left' | 'right';

const FUR = ['#CDB494', '#E6D4B8', '#F7ECDA', '#FFFBF2'].map(rgb);
const PINK = ['#D98CA4', '#E9A9BC', '#F3C6D2', '#FBE0E8'].map(rgb);
const CAPE = ['#4E7A4A', '#6E9966', '#8FB585', '#B6D2AA'].map(rgb);
const EYE = rgb('#2A1E18');
const CHEEK = rgb('#F2A8B8');
const FLOWER = rgb('#E98AB0');

export interface Part {
  x: number;
  y: number;
  rx: number;
  ry: number;
  shades: RGB[];
  line?: boolean; // 앞에 놓인 부분의 윤곽선을 안쪽에도 그린다
  clipTop?: number; // 이 줄보다 위는 그리지 않음
  edge?: RGB; // 안쪽 윤곽 색 (없으면 짙은 갈색)
}

function parts(facing: 'down' | 'up' | 'side', step: 0 | 1): Part[] {
  const lift = (k: number) => (step === k ? -1 : 0);
  if (facing === 'side') {
    const fa = step ? 12 : 10;
    const fb = step ? 17 : 20;
    return [
      { x: 13, y: 8, rx: 3, ry: 7, shades: FUR.slice(0, 3) }, // 뒤 귀
      { x: fa, y: 40 + lift(0), rx: 3.4, ry: 2.4, shades: FUR },
      { x: 7, y: 33, rx: 2.8, ry: 2.6, shades: FUR }, // 꼬리
      { x: 15, y: 33, rx: 8, ry: 8, shades: FUR, line: true },
      { x: 14, y: 30, rx: 9, ry: 6.5, shades: CAPE, edge: CAPE[0], line: true, clipTop: 25 },
      { x: fb, y: 40 + lift(1), rx: 3.4, ry: 2.4, shades: FUR, line: true },
      { x: 19, y: 32, rx: 2.4, ry: 3.4, shades: FUR, line: true }, // 팔
      { x: 15.5, y: 18, rx: 10.5, ry: 9.5, shades: FUR, line: true },
      { x: 18, y: 7.5, rx: 3.3, ry: 7.2, shades: FUR, line: true }, // 앞 귀
      { x: 18.3, y: 8, rx: 1.5, ry: 5, shades: PINK },
    ];
  }
  const back = facing === 'up';
  const list: Part[] = [
    { x: 11, y: 40 + lift(0), rx: 3.4, ry: 2.4, shades: FUR },
    { x: 19, y: 40 + lift(1), rx: 3.4, ry: 2.4, shades: FUR },
    { x: 15, y: 33, rx: 8.5, ry: 8, shades: FUR, line: true },
  ];
  if (back) list.push({ x: 15, y: 32, rx: 9.5, ry: 8.5, shades: CAPE, edge: CAPE[0], line: true, clipTop: 25 });
  else list.push({ x: 15, y: 29, rx: 9.5, ry: 5.5, shades: CAPE, edge: CAPE[0], line: true, clipTop: 26 });
  list.push(
    { x: 6.5, y: 32, rx: 2.4, ry: 3.4, shades: FUR, line: true },
    { x: 23.5, y: 32, rx: 2.4, ry: 3.4, shades: FUR, line: true },
    { x: 15, y: 18, rx: 11, ry: 9.5, shades: FUR, line: true },
    { x: 10, y: 7.5, rx: 3.3, ry: 7.2, shades: FUR, line: true },
    { x: 20, y: 7.5, rx: 3.3, ry: 7.2, shades: FUR, line: true },
  );
  if (!back) list.push({ x: 10, y: 8, rx: 1.5, ry: 5, shades: PINK }, { x: 20, y: 8, rx: 1.5, ry: 5, shades: PINK });
  if (back) list.push({ x: 15, y: 38, rx: 2.6, ry: 2.4, shades: FUR, line: true }); // 꼬리
  return list;
}

// 입 (점 자리): 양 끝이 가운데보다 위
export const LULU_SMILE: readonly (readonly [number, number])[] = [
  [13, 22],
  [14, 23],
  [15, 23],
  [16, 22],
];

const cache = new Map<string, Uint8ClampedArray>();

export function paintLulu(facing: Facing, step: 0 | 1): Uint8ClampedArray {
  const key = `${facing}${step}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const kind = facing === 'down' ? 'down' : facing === 'up' ? 'up' : 'side';
  const ps = parts(kind, step);
  const cv = new Canvas(LULU_W, LULU_H);
  // 그림자
  cv.ellipse(15, 42.5, 9, 2, C.shadow, 0.28);
  drawParts(cv, ps);
  // 얼굴과 장식
  if (kind === 'down') {
    for (const ex of [10, 19]) {
      cv.rect(ex, 18, ex + 1, 21, EYE);
      cv.set(ex, 18, C.cream);
    }
    cv.rect(7, 23, 8, 23, CHEEK);
    cv.rect(21, 23, 22, 23, CHEEK);
    // 웃는 입: 입꼬리가 위로 (2026-12-30: 거꾸로 그려져 찡그린 얼굴이었다)
    for (const [x, y] of LULU_SMILE) cv.set(x, y, EYE);
    // 망토 도토리 단추
    cv.rect(14, 30, 15, 31, C.wood[2]);
    cv.rect(14, 29, 15, 29, C.wood[0]);
  } else if (kind === 'side') {
    cv.rect(21, 18, 22, 21, EYE);
    cv.set(21, 18, C.cream);
    cv.rect(23, 23, 24, 23, CHEEK);
    cv.set(25, 21, EYE);
  }
  // 귀에 꽃 한 송이
  const fx = kind === 'side' ? 21 : 22;
  for (const [dx, dy] of [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ])
    cv.set(fx + dx, 12 + dy, FLOWER);
  cv.set(fx, 12, C.gold);

  // 왼쪽은 오른쪽을 뒤집어서
  if (facing === 'left') {
    const flipped = new Uint8ClampedArray(cv.data.length);
    for (let y = 0; y < LULU_H; y++)
      for (let x = 0; x < LULU_W; x++) {
        const a = (y * LULU_W + x) * 4;
        const b = (y * LULU_W + (LULU_W - 1 - x)) * 4;
        for (let k = 0; k < 4; k++) flipped[b + k] = cv.data[a + k];
      }
    cache.set(key, flipped);
    return flipped;
  }
  cache.set(key, cv.data);
  return cv.data;
}

// 둥근 부분들을 겹쳐 칠한다: 바깥은 짙은 테두리, 앞 부분은 뒤 부분과 닿는 곳에 윤곽, 안은 왼쪽 위가 밝게
export function drawParts(cv: Canvas, ps: Part[], soft: RGB[] = [PINK[0], PINK[1], PINK[2], PINK[3]]) {
  const isSoft = (p: Part) => p.shades === PINK || soft.includes(p.shades[0]);
  // 어느 부분이 맨 앞인지
  const owner = (x: number, y: number) => {
    let o = -1;
    ps.forEach((p, i) => {
      if (p.clipTop !== undefined && y < p.clipTop) return;
      const dx = (x + 0.5 - p.x) / p.rx;
      const dy = (y + 0.5 - p.y) / p.ry;
      if (dx * dx + dy * dy <= 1) o = i;
    });
    return o;
  };
  for (let y = 0; y < cv.h; y++)
    for (let x = 0; x < cv.w; x++) {
      const o = owner(x, y);
      if (o < 0) continue;
      if (owner(x + 1, y) < 0 || owner(x - 1, y) < 0 || owner(x, y + 1) < 0 || owner(x, y - 1) < 0) {
        cv.set(x, y, C.ink);
        continue;
      }
      const p = ps[o];
      // 앞 부분의 윤곽 (뒤 부분과 맞닿는 곳)
      if (p.line && [owner(x + 1, y), owner(x - 1, y), owner(x, y + 1), owner(x, y - 1)].some((n) => n >= 0 && n < o && !isSoft(ps[n]))) {
        cv.set(x, y, p.edge ?? C.ink);
        continue;
      }
      const l = (-(x + 0.5 - p.x) / p.rx) * 0.55 + (-(y + 0.5 - p.y) / p.ry) * 0.7;
      const n = p.shades.length;
      const i = l > 0.7 ? n - 1 : l > 0.05 ? n - 2 : l > -0.55 ? Math.max(0, n - 3) : 0;
      cv.set(x, y, p.shades[Math.max(0, i)]);
    }
}
