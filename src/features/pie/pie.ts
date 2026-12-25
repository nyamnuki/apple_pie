import { readString, writeString } from '../../services/storage/localStore';

// ===== 파이 똑같이 나누기 =====
// 조각의 수만 세지 않고 크기가 모두 똑같은지 본다. 나중에 배울 분수의 바탕 (반, 셋으로 나누기, 넷으로 나누기).
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다
//  - 단계 0: 둘로 똑같이 나눈 것 / 1: 셋이나 넷으로 똑같이 나눈 것 (다른 수로 똑같이 나눈 것도 섞인다)
//  - 단계 2: 딱 반만 남은 것 (2조각 중 1, 4조각 중 2, 6조각 중 3, 8조각 중 4)
//  - 단계는 따로 된 칸(mathTown.pie)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const PIE_KEY = 'mathTown.pie';

// 파이 하나. cut: 조각 크기의 비 ('1,1' 은 똑같이 둘, '1,3' 은 하나가 세 배). left: 남은 조각 수 (앞에서부터)
export interface Pie {
  round: boolean; // 둥근 파이, 아니면 네모난 파이
  turn: number; // 돌린 각도 (네모난 것은 0 이면 세로로, 90 이면 가로로 자른다)
  cut: string;
  left: number;
}
export type Ask = 'two' | 'three' | 'four' | 'half';
export interface PieRound {
  ask: Ask;
  picks: Pie[]; // 넷
  right: number; // 맞는 것이 몇 번째인지
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
export const parts = (c: Pie) => c.cut.split(',').map(Number);
export const isEven = (c: Pie) => new Set(parts(c)).size === 1;
// 남은 만큼 (1 이면 다 남은 것)
export const leftOver = (c: Pie) => {
  const p = parts(c);
  return p.slice(0, c.left).reduce((n, x) => n + x, 0) / p.reduce((n, x) => n + x, 0);
};
const NEED: Record<Ask, number> = { two: 2, three: 3, four: 4, half: 0 };
export const fits = (c: Pie, ask: Ask) => (ask === 'half' ? leftOver(c) === 0.5 : isEven(c) && parts(c).length === NEED[ask]);
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: PieRound) => {
  const c = r.picks[r.right];
  return parts(c).length * 1000 + (c.round ? 500 : 0) + c.turn;
};

function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 크기가 다른 나누기. 눈으로 보아 알 수 있게 가장 큰 조각이 가장 작은 조각의 두 배가 넘는다
export const UNEVEN: Record<2 | 3 | 4, string[]> = {
  2: ['3,7', '7,3', '1,4', '4,1'],
  3: ['1,1,3', '1,3,1', '3,1,1', '3,2,1', '1,2,3'],
  4: ['1,1,1,3', '1,3,1,3', '3,1,3,1', '3,1,1,1', '1,2,3,4'],
};
const even = (n: number) => Array.from({ length: n }, () => 1).join(',');
// 딱 반이 아닌 것: 반과 견주어 한눈에 다르다
export const NOT_HALF: [n: number, left: number][] = [
  [4, 1],
  [4, 3],
  [3, 1],
  [3, 2],
  [6, 1],
  [6, 5],
  [8, 2],
  [8, 6],
];

export function pieRounds(stage: number, rand: () => number = Math.random): PieRound[] {
  const s = clampStage(stage);
  const out: PieRound[] = [];
  const turnOf = (round: boolean) => (round ? [0, 45, 90, 135][Math.floor(rand() * 4)] : rand() < 0.5 ? 0 : 90);
  while (out.length < ROUNDS) {
    const round = rand() < 0.5; // 한 판의 파이는 모두 같은 모양: 조각만 견주게
    const make = (cut: string, left = cut.split(',').length): Pie => ({ round, turn: turnOf(round), cut, left });
    let ask: Ask;
    let right: Pie;
    let others: Pie[];
    if (s === 2) {
      ask = 'half';
      const n = [2, 4, 6, 8][Math.floor(rand() * 4)];
      right = make(even(n), n / 2);
      // 많이 남은 것과 조금 남은 것을 모두 넣는다: '적게 남은 것'만 골라도 맞지 않게
      const less = shuffle(NOT_HALF.filter(([m, l]) => l * 2 < m), rand);
      const more = shuffle(NOT_HALF.filter(([m, l]) => l * 2 > m), rand);
      const third = rand() < 0.5 ? less[1] : more[1];
      others = [less[0], more[0], third].map(([m, l]) => make(even(m), l));
    } else {
      const n = s === 0 ? 2 : rand() < 0.5 ? 3 : 4;
      ask = n === 2 ? 'two' : n === 3 ? 'three' : 'four';
      right = make(even(n));
      const bad = shuffle(UNEVEN[n], rand).map((c) => make(c));
      others = s === 0 ? bad.slice(0, 3) : [...bad.slice(0, 2), make(even(n === 3 ? 4 : 3))];
    }
    const picks = shuffle([right, ...others], rand);
    const r: PieRound = { ask, picks, right: picks.indexOf(right) };
    if (out.some((o) => roundValue(o) === roundValue(r))) continue;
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
export const readStage = () => parseStage(readString(PIE_KEY));
export const writeStage = (stage: number) => writeString(PIE_KEY, JSON.stringify({ stage: clampStage(stage) }));
