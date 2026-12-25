import { readString, writeString } from '../../services/storage/localStore';

// ===== 숫자 카드로 수 만들기 =====
// 숫자 카드 두 장을 앞자리와 뒷자리에 놓아 두 자리 수를 만든다. 같은 카드라도 놓는 자리에 따라 크기가 달라진다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다
//  - 단계 0: 카드 두 장으로 큰 수와 작은 수를 번갈아 / 1: 카드 세 장, 0도 나온다 / 2: 카드 네 장, 50처럼 정해진 수에 가장 가까운 수도
//  - 단계는 따로 된 칸(mathTown.cards)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const CARDS_KEY = 'mathTown.cards';

export type Goal = 'big' | 'small' | 'near';
export interface CardsRound {
  goal: Goal;
  target: number; // near 일 때 가까이 갈 수, 아니면 0
  cards: number[]; // 서로 다른 숫자 카드
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const pick = <T,>(list: readonly T[], rand: () => number) => list[Math.floor(rand() * list.length)];

// 만들 수 있는 두 자리 수 모두 (0은 맨 앞에 놓지 않는다)
export const madeOf = (cards: readonly number[]) => cards.flatMap((a) => (a === 0 ? [] : cards.filter((b) => b !== a).map((b) => a * 10 + b)));
export function answer(r: CardsRound): number {
  const all = madeOf(r.cards);
  if (r.goal === 'big') return Math.max(...all);
  if (r.goal === 'small') return Math.min(...all);
  return [...all].sort((a, b) => Math.abs(a - r.target) - Math.abs(b - r.target))[0];
}
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: CardsRound) => (r.goal === 'big' ? 1000 : r.goal === 'small' ? 2000 : 3000) + answer(r);
// 묻는 말이 달라졌는지 볼 때 (bonus/newAsk.ts)
export const askOf = (r: CardsRound) => `${r.goal}${r.target}`;

function deal(count: number, zero: boolean, rand: () => number): number[] {
  const out: number[] = zero ? [0] : [];
  while (out.length < count) {
    const n = 1 + Math.floor(rand() * 9);
    if (!out.includes(n)) out.push(n);
  }
  // 놓인 차례가 답을 알려 주지 않게 섞는다
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 가까운 수 문제: 답이 하나뿐이고, 가장 큰 수나 가장 작은 수가 답은 아니게 (늘 하던 대로 놓아서는 맞지 않게)
function near(rand: () => number): CardsRound {
  for (;;) {
    const cards = deal(4, rand() < 0.3, rand);
    const target = 10 * (3 + Math.floor(rand() * 6));
    const all = madeOf(cards);
    const gaps = all.map((n) => Math.abs(n - target)).sort((a, b) => a - b);
    const r: CardsRound = { goal: 'near', target, cards };
    const best = answer(r);
    if (gaps[0] > 0 && gaps[0] < gaps[1] && best !== Math.max(...all) && best !== Math.min(...all)) return r;
  }
}

export function cardsRounds(stage: number, rand: () => number = Math.random): CardsRound[] {
  const s = clampStage(stage);
  const turn = rand() < 0.5 ? 0 : 1; // 큰 수부터인지 작은 수부터인지
  const out: CardsRound[] = [];
  while (out.length < ROUNDS) {
    const i = out.length;
    // 마지막 단계는 가까운 수 셋 사이에 큰 수와 작은 수가 하나씩
    const plain = (((s === 2 ? (i - 1) / 2 : i) + turn) % 2 === 0 ? 'big' : 'small') as Goal;
    const r: CardsRound = s === 2 && i % 2 === 0 ? near(rand) : { goal: plain, target: 0, cards: deal(s + 2, s > 0 && (plain === 'small' ? rand() < 0.6 : pick([true, false, false], rand)), rand) };
    if (out.some((o) => answer(o) === answer(r) || askOf(o) + [...o.cards].sort().join() === askOf(r) + [...r.cards].sort().join())) continue;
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
export const readStage = () => parseStage(readString(CARDS_KEY));
export const writeStage = (stage: number) => writeString(CARDS_KEY, JSON.stringify({ stage: clampStage(stage) }));
