import { readString, writeString } from '../../services/storage/localStore';

// ===== 크기대로 차례차례 =====
// 길이, 키, 물의 양, 넓이, 무게를 눈으로 견주어 셋을 차례대로 누른다 (1학년 '비교하기').
// 앱에는 블록으로 길이를 재는 수업만 있고, 직접 견주는 놀이는 없었다.
//  - 단계가 오르면 겉보기에 속기 쉬운 것: 시작하는 곳이 다른 리본, 받침 위에 선 꽃, 폭이 다른 컵, 모양이 다른 종이, 작지만 무거운 상자와 시소 두 개
//  - 힌트를 보거나 한 번 틀리면 견주기 쉽게 끝을 맞추거나 칸을 그려 준다. 한 판에 두 번 틀리면 같이 놓는다
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음
//  - 단계 0~2 는 따로 된 칸(mathTown.sizes)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const SIZES_KEY = 'mathTown.sizes';

export const KINDS = ['length', 'height', 'water', 'area', 'weight'] as const;
export type Kind = (typeof KINDS)[number];
// size: 견주는 값. x·y 는 그림에 쓰는 값
//  length: x 시작하는 곳, y 구불구불한 횟수 / height: y 받침 높이 / water: x 컵 폭, y 물 높이 / area: x 가로 칸, y 세로 칸
//  weight: x 상자 크기, y 0 이면 용수철에 매달기, 1 이면 시소 두 개로 견주기
export interface Item {
  size: number;
  x: number;
  y: number;
}
export interface SizeRound {
  kind: Kind;
  from: 'big' | 'small'; // 큰 것부터, 작은 것부터
  items: Item[];
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const shuffled = <T>(list: readonly T[], rand: () => number): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const three = (list: readonly number[], rand: () => number) => shuffled(list, rand).slice(0, 3);
const biggest = (items: Item[], by: (i: Item) => number) => items.reduce((a, b) => (by(b) > by(a) ? b : a));

export const LEFT = 14; // 리본이 맞춰 서는 자리 (그림 너비 300)
export const SPAN = 272; // 구불구불한 줄의 처음부터 끝까지

function makeItems(kind: Kind, stage: number, rand: () => number): Item[] {
  if (kind === 'length') {
    if (stage === 0) return three([100, 145, 190, 235, 272], rand).map((size) => ({ size, x: LEFT, y: 0 }));
    // 줄의 처음과 끝은 같고 구불구불한 만큼 길다
    if (stage === 2) return three([0, 2, 4, 7], rand).map((y) => ({ size: SPAN + y * 24, x: LEFT, y }));
    // 오른쪽 끝이 제일 먼 것이 제일 길지는 않게
    for (;;) {
      const items = three([110, 140, 170, 200], rand).map((size) => ({ size, x: LEFT + Math.floor(rand() * (SPAN - size)), y: 0 }));
      if (biggest(items, (i) => i.x + i.size) !== biggest(items, (i) => i.size)) return items;
    }
  }
  if (kind === 'height') {
    if (stage === 0) return three([44, 72, 100, 128], rand).map((size) => ({ size, x: 0, y: 0 }));
    // 꼭대기는 나란하고 받침 높이가 다르다
    if (stage === 2) return three([128, 106, 84, 62], rand).map((size) => ({ size, x: 0, y: 128 - size }));
    // 꼭대기가 제일 높은 것이 제일 큰 것은 아니게
    for (;;) {
      const bases = shuffled([0, 22, 44], rand);
      const items = three([48, 64, 80], rand).map((size, i) => ({ size, x: 0, y: bases[i] }));
      const tops = new Set(items.map((i) => i.size + i.y));
      if (tops.size === 3 && biggest(items, (i) => i.size + i.y) !== biggest(items, (i) => i.size)) return items;
    }
  }
  if (kind === 'water') {
    if (stage === 0) return three([18, 42, 66, 90], rand).map((y) => ({ size: y * 60, x: 60, y }));
    const y = 45 + Math.floor(rand() * 4) * 10;
    return three(stage === 1 ? [28, 50, 72, 94] : [34, 49, 64, 79, 94], rand).map((x) => ({ size: x * y, x, y }));
  }
  if (kind === 'weight') {
    if (stage === 0) return three([1, 2, 3, 4, 5], rand).map((size) => ({ size, x: 30, y: 0 }));
    // 가장 큰 상자가 가장 무겁지는 않게
    for (;;) {
      const boxes = shuffled([20, 29, 38], rand);
      const items = three([1, 2, 3, 4, 5], rand).map((size, i) => ({ size, x: boxes[i], y: stage === 2 ? 1 : 0 }));
      if (biggest(items, (i) => i.x) !== biggest(items, (i) => i.size)) return items;
    }
  }
  if (stage === 0) return three([2, 3, 4, 6], rand).map((x) => ({ size: x * x, x, y: x }));
  if (stage === 1) return three([2, 3, 4, 5, 6], rand).map((n) => (rand() < 0.5 ? { size: n * 3, x: n, y: 3 } : { size: n * 3, x: 3, y: n }));
  // 길쭉한 것이 제일 넓지는 않게, 칸 수는 둘 넘게 차이 나게
  for (;;) {
    const items = Array.from({ length: 3 }, () => ({ x: 1 + Math.floor(rand() * 6), y: 1 + Math.floor(rand() * 6), size: 0 })).map((i) => ({ ...i, size: i.x * i.y }));
    const sizes = items.map((i) => i.size).sort((a, b) => a - b);
    if (sizes[0] < 4 || sizes[2] > 20 || sizes[1] - sizes[0] < 2 || sizes[2] - sizes[1] < 2) continue;
    if (biggest(items, (i) => Math.max(i.x, i.y)) !== biggest(items, (i) => i.size)) return items;
  }
}

export function sizeRounds(stage: number, rand: () => number = Math.random): SizeRound[] {
  const s = clampStage(stage);
  const kinds = shuffled(KINDS, rand);
  const small = shuffled(s === 0 ? [false, false, false, false, true] : [false, false, false, true, true], rand);
  // 무게는 늘 무거운 것부터: 내려간 것을 찾는 놀이라서, 그리고 안내 글에 쓸 글자가 앱 글꼴에 없다
  return kinds.map((kind, i) => ({ kind, from: small[i] && kind !== 'weight' ? 'small' : 'big', items: makeItems(kind, s, rand) }));
}

// 눌러야 할 차례 (그림 번호)
export const orderOf = (r: SizeRound): number[] => r.items.map((_, i) => i).sort((a, b) => (r.from === 'big' ? r.items[b].size - r.items[a].size : r.items[a].size - r.items[b].size));
// 시소 두 개: 가장 무거운 것과 가운데, 가운데와 가장 가벼운 것. 먼저 나온 그림을 왼쪽에 놓는다 (왼쪽이 늘 무겁지 않게)
export function seesaws(r: SizeRound): [number, number][] {
  const [a, b, c] = orderOf(r);
  const pairs = [[a, b], [b, c]].map((p) => p.sort((x, y) => x - y) as [number, number]);
  return a < c ? pairs : pairs.reverse();
}
// 같은 문제인지 견줄 때 쓰는 수
export const roundValue = (r: SizeRound) => r.items.reduce((n, i) => (n * 9973 + i.size * 7 + i.x * 3 + i.y) % 1000003, KINDS.indexOf(r.kind) * 2 + (r.from === 'big' ? 0 : 1));

export function nextStage(stage: number, firstTries: number): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1);
  if (firstTries <= 1) return clampStage(stage - 1);
  return clampStage(stage);
}
export function parseStage(text: string | null): number {
  try {
    const s = (JSON.parse(text ?? 'null') as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s) : 0;
  } catch {
    return 0;
  }
}
export const readStage = () => parseStage(readString(SIZES_KEY));
export const writeStage = (stage: number) => writeString(SIZES_KEY, JSON.stringify({ stage: clampStage(stage) }));
