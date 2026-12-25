import { readString, writeString } from '../../services/storage/localStore';

// ===== 사과 기차 =====
// 기차 다섯 칸에 놓인 수의 규칙을 찾아 빈칸의 수를 고른다. 몇씩 커지는지, 작아지는지까지.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다
//  - 단계 0: 1·2·10씩 커지거나 1씩 작아지고, 뒤쪽 칸이 비어 있다 / 1: 2·3·5·10씩, 10은 33처럼 아무 수에서나 / 2: 3·4·6씩 커지거나 2·3·5씩 작아지고, 첫 칸도 빌 수 있다
//  - 단계는 따로 된 칸(mathTown.train)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const CARS = 5;
export const MAX_STAGE = 2;
export const TRAIN_KEY = 'mathTown.train';

export interface TrainRound {
  cars: number[]; // 앞에서부터 다섯 칸의 수
  blank: number; // 몇째 칸이 비었는지 (0부터)
  picks: number[]; // 보기 넷, 작은 수부터
}

const STAGES = [
  { steps: [1, 2, 10, -1], from: 2 },
  { steps: [2, 3, 5, 10, -1, -10], from: 1 },
  { steps: [3, 4, 6, -2, -3, -5], from: 0 },
] as const;

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
export const answer = (r: TrainRound) => r.cars[r.blank];
export const stepOf = (r: TrainRound) => r.cars[1] - r.cars[0];
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: TrainRound) => stepOf(r) * 100 + answer(r);

const between = (lo: number, hi: number, rand: () => number) => lo + Math.floor(rand() * (hi - lo + 1));

// 보기 넷: 맞는 수와 가까운 수들. 기차에 이미 보이는 수는 넣지 않는다 (보기만 보고 지울 수 있다).
// 맞는 수보다 작은 것을 몇 개 넣을지부터 정한다: 가운데 수만 골라서는 맞지 않게
function picksFor(right: number, seen: readonly number[], rand: () => number): number[] {
  const near = (sign: 1 | -1) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => right + sign * d).filter((n) => n >= 0 && !seen.includes(n)).slice(0, 3);
  const less = near(-1);
  const more = near(1);
  const ways = [0, 1, 2, 3].filter((k) => k <= less.length && 3 - k <= more.length);
  const k = ways[Math.floor(rand() * ways.length)];
  return [right, ...less.slice(0, k), ...more.slice(0, 3 - k)].sort((a, b) => a - b);
}

export function trainRounds(stage: number, rand: () => number = Math.random): TrainRound[] {
  const s = clampStage(stage);
  const { steps, from } = STAGES[s];
  const out: TrainRound[] = [];
  while (out.length < ROUNDS) {
    const step = steps[Math.floor(rand() * steps.length)];
    const size = Math.abs(step);
    // 가장 작은 수. 2·5씩은 짝수·5의 배수에서, 처음 단계의 10씩은 10부터 (귀에 익은 세기), 그 뒤로는 아무 수에서나
    const low = size === 10 ? (s === 0 ? 10 : between(1, 39, rand)) : size === 5 ? 5 * between(1, 6, rand) : size === 2 ? 2 * between(1, s === 0 ? 4 : 10, rand) : between(1, s === 0 ? 12 : 20, rand);
    const up = Array.from({ length: CARS }, (_, i) => low + size * i);
    const cars = step > 0 ? up : up.reverse();
    const blank = between(from, CARS - 1, rand);
    const last = out[out.length - 1];
    // 규칙이 판마다 바뀌고, 같은 기차가 두 번 나오지 않게
    if (last && stepOf(last) === step) continue;
    if (out.some((o) => o.cars[0] === cars[0] && stepOf(o) === step)) continue;
    out.push({ cars, blank, picks: picksFor(cars[blank], cars, rand) });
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
export const readStage = () => parseStage(readString(TRAIN_KEY));
export const writeStage = (stage: number) => writeString(TRAIN_KEY, JSON.stringify({ stage: clampStage(stage) }));
