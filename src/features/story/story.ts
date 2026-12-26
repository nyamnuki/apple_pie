import type { MathItemId } from '../../types/math';
import { readString, writeString } from '../../services/storage/localStore';

// ===== 이야기 셈 =====
// 짧은 이야기를 듣고, 맞는 식을 먼저 고른 다음 답을 고른다. 셈은 할 줄 알아도 언제 더하고 언제 빼는지는 따로 배워야 한다.
//  - 이야기는 다섯 가지: 늘어나기(add), 모으기(both)는 더하기 / 줄어들기(away), 비교하기(more), 얼마나 늘었나(grew)는 빼기
//  - '더'라는 말만 듣고 더하기를 고르지 않게, 마지막 단계에는 '더'가 나오는 빼기 이야기를 섞는다
//  - 식은 넷 가운데서 고른다: 이야기의 두 수로 된 더하기와 빼기, 이야기에 없는 수가 든 더하기와 빼기

export const STORY_KEY = 'mathTown.story';
export const ROUNDS = 5;
export const MAX_STAGE = 2;

export type Kind = 'add' | 'both' | 'away' | 'more' | 'grew';
export type Op = '+' | '-';
export const TALES = {
  apples: { kind: 'add', a: 'apple', b: 'apple' },
  birds: { kind: 'add', a: 'bird', b: 'bird' },
  flowers: { kind: 'both', a: 'flower', b: 'sunflower' },
  fruit: { kind: 'both', a: 'apple', b: 'pear' },
  cookies: { kind: 'away', a: 'cookie', b: 'cookie' },
  ducks: { kind: 'away', a: 'duck', b: 'duck' },
  acorns: { kind: 'more', a: 'acorn', b: 'acorn' },
  kites: { kind: 'more', a: 'kite', b: 'windmill' },
  shells: { kind: 'grew', a: 'shell', b: 'shell' },
  mushrooms: { kind: 'grew', a: 'mushroom', b: 'mushroom' },
  stars: { kind: 'add', a: 'star', b: 'star' },
  berries: { kind: 'add', a: 'blueberry', b: 'blueberry' },
  pond: { kind: 'both', a: 'frog', b: 'fish' },
  bugs: { kind: 'both', a: 'butterfly', b: 'ladybug' },
  owls: { kind: 'away', a: 'owl', b: 'owl' },
  candles: { kind: 'away', a: 'candle', b: 'candle' },
  gems: { kind: 'more', a: 'gem', b: 'gem' },
  leaves: { kind: 'more', a: 'leaf', b: 'snail' },
  fish: { kind: 'grew', a: 'fish', b: 'fish' },
  pebbles: { kind: 'grew', a: 'pebble', b: 'pebble' },
} as const satisfies Record<string, { kind: Kind; a: MathItemId; b: MathItemId }>;
export type TaleId = keyof typeof TALES;

export interface Expr {
  x: number;
  op: Op;
  y: number;
}
export interface StoryRound {
  tale: TaleId;
  a: number; // 큰 수 (앞의 수)
  b: number; // 작은 수
  exprs: Expr[]; // 식 넷 (하나만 맞다)
  answers: number[]; // 답 넷
}

export const opOf = (r: { tale: TaleId }): Op => (['add', 'both'].includes(TALES[r.tale].kind) ? '+' : '-');
export const valueOf = (e: Expr) => (e.op === '+' ? e.x + e.y : e.x - e.y);
export const rightExpr = (r: StoryRound): Expr => ({ x: r.a, op: opOf(r), y: r.b });
export const answerOf = (r: StoryRound) => valueOf(rightExpr(r));
export const sameExpr = (e: Expr, f: Expr) => e.x === f.x && e.op === f.op && e.y === f.y;
export const exprId = (e: Expr) => `${e.x}${e.op}${e.y}`;
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: StoryRound) => (opOf(r) === '+' ? 0 : 1000) + answerOf(r);

const between = (rand: () => number, lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

// 단계마다 나오는 이야기의 종류
const KINDS: Kind[][] = [['add', 'away'], ['add', 'both', 'away'], ['add', 'both', 'away', 'more', 'grew']];

// 단계마다 이야기 다섯: 더하기와 빼기가 둘 셋으로 섞이게
function kindsOf(stage: number, rand: () => number): Kind[] {
  if (stage === 0) return shuffle<Kind>(['add', 'add', 'away', 'away', rand() < 0.5 ? 'add' : 'away'], rand);
  if (stage === 1) return shuffle<Kind>(['add', 'both', 'away', 'away', rand() < 0.5 ? 'add' : 'both'], rand);
  return shuffle<Kind>(['add', 'both', 'away', 'more', 'grew'], rand);
}

// 두 수: 단계 0 은 10까지, 그 뒤는 20까지. 비교하는 이야기는 하나씩 짝지어 볼 수 있게 한 줄(10)까지만
// 더하기는 합의 범위, 빼기는 큰 수의 범위
const isPlus = (kind: Kind) => kind === 'add' || kind === 'both';
function spanOf(kind: Kind, stage: number): [number, number] {
  if (isPlus(kind)) return stage === 0 ? [6, 10] : [11, 20];
  if (kind === 'more') return [7, 10];
  return stage === 0 ? [5, 10] : [9, 18];
}
// 큰 수(또는 합)에 맞는 작은 수의 끝 (2부터)
const smallTop = (kind: Kind, big: number) => Math.min(9, isPlus(kind) ? Math.floor((big - 1) / 2) : big - 1);
const pairOf = (kind: Kind, big: number, b: number): [number, number] => [isPlus(kind) ? big - b : big, b];
function numbers(kind: Kind, stage: number, rand: () => number): [number, number] {
  const big = between(rand, ...spanOf(kind, stage));
  return pairOf(kind, big, between(rand, 2, smallTop(kind, big)));
}
// 이 이야기에 나올 수 있는 두 수 모두 (녹음할 문장을 빠짐없이 모을 때: data/voice/bonusLines.ts)
export function storyPairs(tale: TaleId): [number, number][] {
  const kind = TALES[tale].kind;
  const out = new Map<string, [number, number]>();
  for (let stage = 0; stage <= MAX_STAGE; stage++) {
    if (!KINDS[stage].includes(kind)) continue;
    const [low, top] = spanOf(kind, stage);
    for (let big = low; big <= top; big++)
      for (let b = 2; b <= smallTop(kind, big); b++) {
        const pair = pairOf(kind, big, b);
        if (isPlus(kind) || pair[0] - b !== b) out.set(pair.join(), pair); // 답이 작은 수와 같은 빼기는 내지 않는다
      }
  }
  return [...out.values()];
}

export function storyRounds(stage: number, rand: () => number = Math.random): StoryRound[] {
  const st = clampStage(stage);
  const out: StoryRound[] = [];
  const used = new Set<TaleId>();
  for (const kind of kindsOf(st, rand)) {
    const same = (Object.keys(TALES) as TaleId[]).filter((id) => TALES[id].kind === kind);
    const fresh = same.filter((id) => !used.has(id));
    const pool = fresh.length > 0 ? fresh : same.filter((id) => out[out.length - 1]?.tale !== id);
    const tale = pool[Math.floor(rand() * pool.length)];
    used.add(tale);
    let [a, b] = numbers(kind, st, rand);
    // 답이 이야기의 작은 수와 같거나, 바로 앞 문제와 답이 같으면 다시 뽑는다
    for (let n = 0; n < 50 && (valueOf({ x: a, op: opOf({ tale }), y: b }) === b || (out.length > 0 && answerOf(out[out.length - 1]) === valueOf({ x: a, op: opOf({ tale }), y: b }))); n++) [a, b] = numbers(kind, st, rand);
    out.push(withChoices(tale, a, b, rand));
  }
  return out;
}

export function withChoices(tale: TaleId, a: number, b: number, rand: () => number = Math.random): StoryRound {
  // 이야기에 없는 수: 작은 수와 하나 둘 다른 수
  const others = [b - 2, b - 1, b + 1, b + 2].filter((c) => c >= 1 && c < a);
  const c = others[Math.floor(rand() * others.length)];
  const exprs = shuffle<Expr>([{ x: a, op: '+', y: b }, { x: a, op: '-', y: b }, { x: a, op: '+', y: c }, { x: a, op: '-', y: c }], rand);
  const answer = valueOf({ x: a, op: opOf({ tale }), y: b });
  const flipped = opOf({ tale }) === '+' ? a - b : a + b; // 반대로 셈했을 때의 답
  const near = shuffle([answer - 2, answer - 1, answer + 1, answer + 2].filter((n) => n >= 0 && n !== flipped), rand).slice(0, 2);
  return { tale, a, b, exprs, answers: shuffle([answer, flipped, ...near], rand) };
}

// ===== 그림: 한 줄에 열 개씩 놓을 자리 =====
export interface Spot {
  item: MathItemId;
  col: number;
  row: number;
  look: 'plain' | 'gone' | 'new'; // gone: 떠난 것(흐리게), new: 늘어난 것이나 더 많은 것(테두리)
}
export function pictureOf(r: Pick<StoryRound, 'tale' | 'a' | 'b'>): Spot[] {
  const { kind, a: first, b: second } = TALES[r.tale];
  const line = (n: number, item: MathItemId, row: number, look: (i: number) => Spot['look']): Spot[] => Array.from({ length: n }, (_, i) => ({ item, col: i % 10, row: row + Math.floor(i / 10), look: look(i) }));
  if (kind === 'add' || kind === 'both') return [...line(r.a, first, 0, () => 'plain'), ...line(r.b, second, Math.ceil(r.a / 10), () => (kind === 'add' ? 'new' : 'plain'))];
  if (kind === 'away') return line(r.a, first, 0, (i) => (i >= r.a - r.b ? 'gone' : 'plain'));
  if (kind === 'more') return [...line(r.a, first, 0, (i) => (i >= r.b ? 'new' : 'plain')), ...line(r.b, second, 1, () => 'plain')];
  return line(r.a, first, 0, (i) => (i >= r.b ? 'new' : 'plain'));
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
export const readStage = () => parseStage(readString(STORY_KEY));
export const writeStage = (stage: number) => writeString(STORY_KEY, JSON.stringify({ stage: clampStage(stage) }));
