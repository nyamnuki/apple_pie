import { readString, writeString } from '../../services/storage/localStore';

// ===== 저울 맞추기 (= 의 뜻) =====
// 저울 양쪽이 똑같아지게 빈 곳에 올릴 수를 고른다. '='를 '답을 쓰는 표시'가 아니라 '양쪽이 같다'로 만나게
// 답 자리가 끝이 아닌 식(6 = 4 + ?, 3 + 4 = 5 + ?)만 낸다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 고른 수를 바로 올려 보고, 저울이 기우는 쪽이 곧 힌트다
//  - 두 번 틀리면 맞는 수를 올려 보여 주며 같이 찾는다
//  - 마지막 단계는 세 수의 더하기(7 + 3 + 4 = 6 + ?). 먼저 10을 만들면 쉬운 짝을 섞는다
//  - 단계 0~3 은 따로 된 칸(mathTown.balance)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 3;
export const BALANCE_KEY = 'mathTown.balance';

export interface BalanceRound {
  left: number[]; // 왼쪽 접시 (한 수, 두 수 또는 세 수)
  known: number; // 오른쪽 접시에 이미 있는 수
  answer: number;
  choices: number[]; // 작은 수부터 4개
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const between = (rand: () => number, min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
export const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

// 단계 0: 6 = 4 + ? (10까지) / 1: 3 + 4 = 5 + ? (10까지) / 2: 8 + 6 = 9 + ? (18까지) / 3: 7 + 3 + 4 = 6 + ? (18까지)
const TOTALS = [
  [4, 10],
  [5, 10],
  [11, 18],
  [11, 18],
] as const;
const WITH_TEN = 3; // 마지막 단계의 다섯 판 가운데 앞의 두 수든 떨어진 두 수든 더하면 10이 되는 판

// 보기 4개: 정답, 양쪽을 다 더한 실수나 왼쪽 수를 그대로 쓴 실수(왼쪽의 합), 정답 가까운 수 둘.
// 정답보다 작은 보기가 몇 개인지를 먼저 정한다: 합은 늘 정답보다 커서, 그냥 고르면 답이 둘째 자리에 몰린다
export function balanceChoices(total: number, answer: number, rand: () => number = Math.random): number[] {
  // 0~2개. 답이 1이면 작은 보기를 둘 수 없으니, 둘 수 있을 때는 조금 더 자주 둔다
  const below = rand() < 0.2 ? 0 : Math.min(answer - 1, rand() < 0.45 ? 1 : 2);
  const some = (list: number[], n: number) => Array.from({ length: n }, () => list.splice(Math.floor(rand() * list.length), 1)[0]);
  const less = some([1, 2, 3].map((d) => answer - d).filter((n) => n >= 1), below);
  const more = some([1, 2, 3].map((d) => answer + d).filter((n) => n !== total), 2 - below);
  return [...less, answer, ...more, total].sort((a, b) => a - b);
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
// 10이 되는 판이 앞에 몰리지 않게 섞는다. 같은 답은 나란히 두지 않는다
function spread(rounds: BalanceRound[], rand: () => number): BalanceRound[] {
  for (let n = 0; n < 40; n++) {
    const out = shuffled(rounds, rand);
    if (out.every((r, i) => i === 0 || r.answer !== out[i - 1].answer)) return out;
  }
  return rounds;
}

export function balanceRounds(stage: number, rand: () => number = Math.random): BalanceRound[] {
  const st = clampStage(stage);
  const [min, max] = TOTALS[st];
  const rounds: BalanceRound[] = [];
  const seen = new Set<string>();
  while (rounds.length < ROUNDS) {
    const total = between(rand, min, max);
    // 한 접시의 한 수는 10까지 (10칸 점으로 보이게)
    const lo = Math.max(1, total - 10);
    const hi = Math.min(10, total - 1);
    const known = between(rand, lo, hi);
    const answer = total - known;
    let left = [total];
    if (st === 3) {
      const a = between(rand, 1, 9);
      const b = rounds.length < WITH_TEN ? 10 - a : between(rand, 1, 9);
      const c = total - a - b;
      // 한 수는 9까지. 10이 되는 짝이 없는 판에는 정말로 없게
      if (c < 1 || c > 9 || (rounds.length >= WITH_TEN && [a + b, b + c, a + c].includes(10))) continue;
      left = shuffled([a, b, c], rand);
      if (left.includes(known) || left.includes(answer)) continue;
    } else if (st > 0) {
      const a = between(rand, lo, hi);
      // 양쪽에 같은 수가 있으면 보고 베낄 수 있다
      if (a === known || a === answer) continue;
      left = [a, total - a];
    }
    const id = `${left.join('+')}=${known}`;
    if (seen.has(id) || rounds[rounds.length - 1]?.answer === answer) continue;
    seen.add(id);
    rounds.push({ left, known, answer, choices: balanceChoices(total, answer, rand) });
  }
  return st === 3 ? spread(rounds, rand) : rounds;
}

// 저울이 기우는 정도 (-1 왼쪽이 아래 ~ 1 오른쪽이 아래). 조금만 달라도 눈에 보이게
export function tilt(left: number, right: number): number {
  const d = right - left;
  if (d === 0) return 0;
  return Math.sign(d) * Math.min(1, 0.35 + Math.abs(d) * 0.1);
}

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
export const readStage = () => parseStage(readString(BALANCE_KEY));
export const writeStage = (stage: number) => writeString(BALANCE_KEY, JSON.stringify({ stage: clampStage(stage) }));
