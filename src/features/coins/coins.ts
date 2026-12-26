import { readString, writeString } from '../../services/storage/localStore';

// ===== 동전으로 딱 맞게 =====
// 값이 적힌 물건을 보고 동전을 넣어 그 값을 딱 맞게 만든다. 10씩, 50씩, 100씩 뛰어 세며 수를 모으는 연습이고, 답이 여러 가지다.
// 앱에는 동전을 다루는 놀이가 없었다. 돈을 벌거나 쓰는 놀이가 아니다: 모아 두는 돈도, 사는 물건도 없다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 어떤 동전으로 만들어도 합이 같으면 맞다
//  - 힌트를 보거나 한 번 틀리면 지금까지 넣은 합을 보여 준다
//  - 두 번 틀리면 맞게 넣은 동전을 보여 주며 같이 찾는다
//  - 단계 0~3 은 따로 된 칸(mathTown.coins)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 3;
export const MAX_COINS = 12; // 한 번에 넣을 수 있는 동전
export const COINS_KEY = 'mathTown.coins';

export const COIN_ITEMS = ['apple', 'cookie', 'flower', 'kite', 'candle', 'pear', 'windmill', 'shell'] as const;
export type CoinItem = (typeof COIN_ITEMS)[number];
export interface CoinRound {
  price: number;
  item: CoinItem;
}

// 단계 0: 10원만 / 1: 50원까지 / 2: 100원까지 / 3: 500원까지. most: 가장 적게 넣어도 이만큼을 넘지 않는 값만
const STAGES = [
  { kinds: [10], min: 20, max: 90, most: 9 },
  { kinds: [10, 50], min: 60, max: 140, most: 6 },
  { kinds: [10, 50, 100], min: 110, max: 390, most: 7 },
  { kinds: [10, 50, 100, 500], min: 510, max: 990, most: 7 },
];
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
export const kindsOf = (stage: number): number[] => STAGES[clampStage(stage)].kinds;
export const sumOf = (coins: number[]) => coins.reduce((a, b) => a + b, 0);

// 큰 동전부터 넣어 가장 적은 수로 만들기
export function fewest(price: number, kinds: number[]): number[] {
  const out: number[] = [];
  let left = price;
  for (const k of [...kinds].sort((a, b) => b - a))
    while (left >= k) {
      out.push(k);
      left -= k;
    }
  return out;
}

export type Verdict = 'right' | 'under' | 'over';
export const judge = (coins: number[], price: number): Verdict => (sumOf(coins) === price ? 'right' : sumOf(coins) < price ? 'under' : 'over');

function pricesOf(stage: number): number[] {
  const { kinds, min, max, most } = STAGES[clampStage(stage)];
  const prices: number[] = [];
  for (let p = min; p <= max; p += 10) {
    const n = fewest(p, kinds).length;
    if (n <= most && n >= 2) prices.push(p);
  }
  return prices;
}
// 나올 수 있는 값 모두 (녹음할 목록)
export const coinPrices = (): number[] => [...new Set(STAGES.flatMap((_, stage) => pricesOf(stage)))];

export function coinRounds(stage: number, rand: () => number = Math.random): CoinRound[] {
  const pick = <T>(list: T[]) => list.splice(Math.floor(rand() * list.length), 1)[0];
  const prices = pricesOf(stage);
  const items: CoinItem[] = [...COIN_ITEMS];
  return Array.from({ length: ROUNDS }, () => ({ price: pick(prices), item: pick(items) }));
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
export const readStage = () => parseStage(readString(COINS_KEY));
export const writeStage = (stage: number) => writeString(COINS_KEY, JSON.stringify({ stage: clampStage(stage) }));
