import { readString, writeString } from '../../services/storage/localStore';

// ===== 사과 똑같이 넣기 (같은 수씩 묶기) =====
// 식 '3 + 3 + 3'을 보고 바구니 수와 한 바구니에 넣을 사과 수를 정해 그림을 직접 만든다.
// 수업은 그림을 보고 모두 몇 개인지 세고, 여기서는 거꾸로 식을 그림으로 옮긴다 (곱하기의 '몇씩 몇 묶음').
//  - 마지막 단계는 '사과 12개를 바구니 3개에': 한 바구니에 몇 개씩인지 찾는다 (똑같이 나누기)
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 틀리면 바구니 수와 사과 수 가운데 어느 쪽을 다시 볼지 알려 준다
//  - 두 번 틀리면 맞게 넣어 보여 주며 같이 찾는다
//  - 단계는 따로 된 칸(mathTown.fillBaskets)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const MAX_COUNT = 5; // 바구니도, 한 바구니의 사과도 5까지
export const FILL_BASKETS_KEY = 'mathTown.fillBaskets';

export interface BasketRound {
  groups: number;
  size: number;
  share: boolean; // true: '사과 n개를 바구니 g개에' (바구니 수는 정해져 있다)
}
export interface Packed {
  groups: number;
  size: number;
}

export const STAGES = [
  { groups: [2, 4], size: [2, 3], share: false, least: 4 },
  { groups: [2, 5], size: [2, 5], share: false, least: 8 },
  { groups: [2, 5], size: [2, 5], share: true, least: 6 },
] as const;

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const between = (rand: () => number, min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

export function basketRounds(stage: number, rand: () => number = Math.random): BasketRound[] {
  const st = STAGES[clampStage(stage)];
  const rounds: BasketRound[] = [];
  while (rounds.length < ROUNDS) {
    const groups = between(rand, st.groups[0], st.groups[1]);
    const size = between(rand, st.size[0], st.size[1]);
    if (groups * size < st.least || rounds.some((r) => r.groups === groups && r.size === size)) continue;
    rounds.push({ groups, size, share: st.share });
  }
  return rounds;
}

// 처음 모습: 식이면 바구니 하나에 사과 하나, 나누기면 정해진 바구니에 하나씩
export const startPacked = (r: BasketRound): Packed => ({ groups: r.share ? r.groups : 1, size: 1 });

export type Verdict = 'right' | 'groups' | 'size';
export function judge(p: Packed, r: BasketRound): Verdict {
  if (p.groups !== r.groups) return 'groups';
  return p.size === r.size ? 'right' : 'size';
}

// '3 + 3 + 3'
export const sumText = (p: Packed, fmt: (n: number) => string = String) => Array.from({ length: p.groups }, () => fmt(p.size)).join(' + ');

export function nextStage(stage: number, firstTries: number): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1);
  if (firstTries <= 1) return clampStage(stage - 1);
  return clampStage(stage);
}

export function parseStage(text: string | null): number {
  if (!text) return 0;
  try {
    const s = (JSON.parse(text) as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s) : 0;
  } catch {
    return 0;
  }
}
export const readStage = () => parseStage(readString(FILL_BASKETS_KEY));
export const writeStage = (stage: number) => writeString(FILL_BASKETS_KEY, JSON.stringify({ stage: clampStage(stage) }));
