import { readString, writeString } from '../../services/storage/localStore';

// ===== 자로 길이 재기 =====
// 자의 눈금을 읽어 몇 cm인지 안다. 물건이 0에서 시작하지 않으면 끝의 수가 길이가 아니라는 것까지.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다
//  - 단계 0: 0에 맞춘 물건 / 1: 0에 맞추지 않은 물건 (보기에 끝의 수가 꼭 있다) / 2: 두 리본의 길이 차이
//  - 단계는 따로 된 칸(mathTown.ruler)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const RULER_KEY = 'mathTown.ruler';
export const LAST = 12; // 자의 마지막 수

export const THINGS = ['pencil', 'ribbon', 'twig'] as const;
export type Thing = (typeof THINGS)[number];
export interface RulerRound {
  thing: Thing;
  start: number; // 물건이 시작하는 눈금
  len: number;
  other: number; // 단계 2: 짧은 리본의 길이. 0 이면 물건이 하나
  picks: number[]; // 보기 넷, 작은 수부터
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
export const answer = (r: RulerRound) => r.len - r.other;
// 1cm씩 뛰며 셀 곳: 물건 전체, 두 리본이면 더 긴 만큼만
export const hopsFrom = (r: RulerRound) => r.start + r.other;
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: RulerRound) => answer(r) + r.start * 0.1;

const between = (lo: number, hi: number, rand: () => number) => lo + Math.floor(rand() * (hi - lo + 1));

// 보기 넷: 맞는 수와 가까운 수들, 그리고 꼭 넣을 틀린 수 하나(잘못 읽기 쉬운 것).
// 맞는 수보다 작은 것을 몇 개 넣을지부터 정한다: 가운데 수만 골라서는 맞지 않게
function picksFor(right: number, trap: number | null, rand: () => number): number[] {
  const side = (list: number[]) => (trap !== null && list.some((n) => Math.sign(n - right) === Math.sign(trap - right)) ? [trap, ...list.filter((n) => n !== trap)] : list);
  const less = side([right - 1, right - 2, right - 3].filter((n) => n >= 1));
  const more = side([right + 1, right + 2, right + 3].filter((n) => n <= LAST));
  const low = trap !== null && trap < right ? 1 : 0;
  const high = trap !== null && trap > right ? 2 : 3;
  const ways = [0, 1, 2, 3].filter((k) => k >= low && k <= high && k <= less.length && 3 - k <= more.length);
  const k = ways[Math.floor(rand() * ways.length)];
  return [right, ...less.slice(0, k), ...more.slice(0, 3 - k)].sort((a, b) => a - b);
}

export function rulerRounds(stage: number, rand: () => number = Math.random): RulerRound[] {
  const s = clampStage(stage);
  const out: RulerRound[] = [];
  while (out.length < ROUNDS) {
    let r: RulerRound;
    if (s === 2) {
      const other = between(2, 7, rand);
      const more = between(2, 5, rand);
      r = { thing: 'ribbon', start: 0, len: other + more, other, picks: picksFor(more, other === more ? other + more : rand() < 0.5 ? other : other + more, rand) };
    } else {
      const start = s === 0 ? 0 : between(1, 4, rand);
      const len = between(3, s === 0 ? 10 : 7, rand);
      r = { thing: THINGS[Math.floor(rand() * THINGS.length)], start, len, other: 0, picks: picksFor(len, s === 0 ? null : start + len, rand) };
    }
    // 같은 문제가 없고, 같은 답은 나란히 나오지 않게
    if (out.some((o) => o.len === r.len && o.start === r.start && o.other === r.other)) continue;
    if (out.length > 0 && answer(out[out.length - 1]) === answer(r)) continue;
    out.push(r);
  }
  return out;
}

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
export const readStage = () => parseStage(readString(RULER_KEY));
export const writeStage = (stage: number) => writeString(RULER_KEY, JSON.stringify({ stage: clampStage(stage) }));
