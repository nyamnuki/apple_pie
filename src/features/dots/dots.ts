import { readString, writeString } from '../../services/storage/localStore';

// ===== 점 이어 그림 그리기 =====
// 수를 차례대로 누르면 점이 이어져 숨은 그림이 나온다. 뛰어 세기를 배우는 바람 언덕의 덤 놀이.
//  - 한 번에 그림 3개. 시간 제한·벌칙 없음. 틀리게 누르면 그 자리에서 기다린다
//  - 단계 0: 1부터 하나씩 / 1: 다른 수부터 하나씩 / 2: 2씩 / 3: 5씩과 10씩
//  - 단계 1부터는 차례에 없는 수가 섞인다: 테두리를 따라 돌기만 해서는 맞지 않고 수를 읽어야 한다
//  - 단계는 따로 된 칸(mathTown.dots)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export interface Spot {
  x: number;
  y: number;
}
export const BOX = { w: 200, h: 140 };
export const EDGE = 17; // 점은 칸 가장자리에서 이만큼 안쪽에 (단추가 잘리지 않게)
export const APART = 34; // 점 사이: 너비 375 폰(칸 너비 323px)에서 55px. 더 좁은 폰에서는 tapCells 가 누르는 자리를 나눈다
export const ROUNDS = 3;
export const MAX_STAGE = 3;
export const DOTS_KEY = 'mathTown.dots';

export type PictureId = 'star' | 'house' | 'fish' | 'boat' | 'heart' | 'mushroom' | 'cat' | 'apple' | 'crown';
const xy = (...n: number[]): Spot[] => Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[i * 2], y: n[i * 2 + 1] }));

const starSpots = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 === 0 ? 58 : 29;
  const a = (-90 + i * 36) * (Math.PI / 180);
  return { x: Math.round((100 + r * Math.cos(a)) * 10) / 10, y: Math.round((76 + r * Math.sin(a)) * 10) / 10 };
});

// 그림마다 잇는 차례대로 놓은 점. 마지막 점은 처음 점으로 저절로 이어진다
export const PICTURES: Record<PictureId, readonly Spot[]> = {
  star: starSpots,
  house: xy(100, 17, 134, 37, 168, 55, 168, 89, 168, 123, 122, 123, 78, 123, 32, 123, 32, 89, 32, 55, 66, 37),
  fish: xy(18, 72, 52, 38, 98, 26, 146, 54, 183, 24, 178, 72, 183, 118, 146, 90, 98, 118, 52, 106),
  boat: xy(100, 17, 124, 54, 146, 88, 183, 88, 156, 123, 100, 123, 44, 123, 17, 88, 58, 88, 78, 54),
  heart: xy(100, 48, 124, 22, 158, 22, 180, 50, 164, 84, 132, 104, 100, 123, 68, 104, 36, 84, 20, 50, 42, 22, 76, 22),
  mushroom: xy(100, 17, 144, 28, 178, 62, 128, 74, 132, 123, 68, 123, 72, 74, 22, 62, 56, 28),
  cat: xy(36, 17, 72, 38, 128, 38, 164, 17, 172, 58, 160, 96, 128, 123, 72, 123, 40, 96, 28, 58),
  apple: xy(100, 34, 136, 22, 170, 44, 172, 84, 146, 114, 100, 123, 54, 114, 28, 84, 30, 44, 64, 22),
  crown: xy(24, 28, 62, 68, 100, 18, 138, 68, 176, 28, 172, 76, 160, 122, 120, 122, 80, 122, 40, 122, 28, 76),
};
export const PICTURE_IDS = Object.keys(PICTURES) as PictureId[];

// ===== 누르는 자리 =====
// 점마다 둘레의 빈 곳까지 넓게 누를 수 있게 하되, 이웃한 점과는 꼭 한가운데에서 나눈다:
// 어디를 눌러도 손가락에서 가장 가까운 점이 눌리고, 두 점의 자리가 겹치는 일이 없다.
export const TAP = 64; // 둘레가 비어 있을 때 누르는 동그라미의 지름
const TAP_LEAST = 48; // 칸 가장자리에 있는 점의 단추도 이보다 작아지지 않는다
const SIDES = 24; // 동그라미를 이만큼 모난 도형으로 자른다

export interface TapCell {
  left: number; // 단추 상자의 자리와 크기 (px)
  top: number;
  width: number;
  height: number;
  at: Spot; // 상자 안에서 점의 한가운데
  shape: Spot[]; // 상자 안에서 손가락을 받는 자리 (볼록한 도형)
  apart: number; // 가장 가까운 점까지의 거리
}

// 화면에 놓인 점들(px)과 그림 칸의 크기(px) → 점마다 누르는 자리
export function tapCells(spots: readonly Spot[], box: { w: number; h: number }): TapCell[] {
  const r = TAP / 2;
  // 그림 칸 밖으로는 나가지 않게
  const reach = (toEdge: number) => Math.max(TAP_LEAST / 2, Math.min(r, toEdge));
  return spots.map((p, i) => {
    let shape: Spot[] = Array.from({ length: SIDES }, (_, k) => ({ x: r * Math.cos((k * 2 * Math.PI) / SIDES), y: r * Math.sin((k * 2 * Math.PI) / SIDES) }));
    let apart = Infinity;
    for (const [j, q] of spots.entries()) {
      if (j === i) continue;
      const d = { x: q.x - p.x, y: q.y - p.y };
      apart = Math.min(apart, Math.hypot(d.x, d.y));
      shape = nearSide(shape, d);
    }
    const left = reach(p.x);
    const top = reach(p.y);
    return {
      left: p.x - left,
      top: p.y - top,
      width: left + reach(box.w - p.x),
      height: top + reach(box.h - p.y),
      at: { x: left, y: top },
      shape: shape.map((v) => ({ x: v.x + left, y: v.y + top })),
      apart,
    };
  });
}
// 볼록한 도형에서 (0,0) 이 d 보다 가까운 쪽만 남긴다
function nearSide(shape: Spot[], d: Spot): Spot[] {
  const half = (d.x * d.x + d.y * d.y) / 2;
  const over = (v: Spot) => v.x * d.x + v.y * d.y - half; // 0 보다 크면 d 에 더 가깝다
  const out: Spot[] = [];
  for (const [i, a] of shape.entries()) {
    const b = shape[(i + 1) % shape.length];
    const oa = over(a);
    const ob = over(b);
    if (oa <= 0) out.push(a);
    if (oa < 0 !== ob < 0 && oa !== ob) {
      const t = oa / (oa - ob);
      if (t > 0 && t < 1) out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

export interface Round {
  picture: PictureId;
  start: number;
  step: number;
  extras: { at: Spot; n: number }[]; // 차례에 없는 수
}
export const lengthOf = (r: Round) => PICTURES[r.picture].length;
export const numberAt = (r: Round, i: number) => r.start + r.step * i;

type Rand = () => number;
const pick = <T,>(list: readonly T[], rand: Rand) => list[Math.floor(rand() * list.length)];
function mixed<T>(list: readonly T[], rand: Rand): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y) >= APART;
// 그림의 점들과 겹치지 않는 빈자리 몇 곳
export function freeSpots(picture: PictureId, count: number, rand: Rand): Spot[] {
  const grid: Spot[] = [];
  for (let x = EDGE; x <= BOX.w - EDGE; x += 6) for (let y = EDGE; y <= BOX.h - EDGE; y += 6) grid.push({ x, y });
  const out: Spot[] = [];
  for (const spot of mixed(grid, rand)) {
    if (out.length >= count) break;
    if ([...PICTURES[picture], ...out].every((q) => far(spot, q))) out.push(spot);
  }
  return out;
}

// 차례에 없는 수: 뛰어 셀 때는 사이에 낀 수(2, 4, 6 사이의 5), 하나씩 셀 때는 처음보다 작거나 끝보다 큰 수
function strangers(start: number, step: number, length: number, count: number, rand: Rand): number[] {
  const last = start + step * (length - 1);
  if (step === 1) return mixed([start - 2, start - 1, last + 1, last + 2].filter((n) => n > 0), rand).slice(0, count);
  const between: number[] = [];
  for (let n = start; n < last; n++) if ((n - start) % step !== 0) between.push(n);
  return mixed(between, rand).slice(0, count);
}

const EXTRAS = 3;
export function dotRounds(stage: number, rand: Rand = Math.random): Round[] {
  const s = Math.max(0, Math.min(MAX_STAGE, stage));
  const steps = s < 2 ? [1, 1, 1] : s === 2 ? [2, 2, 2] : [5, 10, 5];
  const pictures = mixed(PICTURE_IDS, rand);
  return steps.slice(0, ROUNDS).map((step, i) => {
    // 10씩은 100까지만 (수 이름 녹음도 100까지 있다): 점이 10개 넘는 그림은 쓰지 않는다
    const at = pictures.findIndex((p) => step < 10 || PICTURES[p].length <= 10);
    const [picture] = pictures.splice(at, 1);
    const length = PICTURES[picture].length;
    const start = s === 0 ? 1 : s === 1 ? 4 + Math.floor(rand() * 10) : step === 2 ? (i === 0 ? 2 : pick([4, 6, 8, 10, 12], rand)) : step;
    const spots = s === 0 ? [] : freeSpots(picture, EXTRAS, rand);
    const numbers = strangers(start, step, length, spots.length, rand);
    return { picture, start, step, extras: numbers.map((n, k) => ({ at: spots[k], n })) };
  });
}

// 거의 다 스스로 찾았으면 다음 단계로 (그림 하나에 한 번쯤은 잘못 눌러도 된다)
export const nextStage = (stage: number, wrong: number) => (wrong <= ROUNDS ? Math.min(MAX_STAGE, stage + 1) : stage);
export function parseStage(text: string | null): number {
  try {
    const s = (JSON.parse(text ?? 'null') as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isInteger(s) ? Math.max(0, Math.min(MAX_STAGE, s)) : 0;
  } catch {
    return 0;
  }
}
export const readStage = () => parseStage(readString(DOTS_KEY));
export const writeStage = (stage: number) => writeString(DOTS_KEY, JSON.stringify({ stage }));
