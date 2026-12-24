import { readString, writeString } from '../../services/storage/localStore';

// ===== 오리 연못 맞추기 (똑같이 나누기 · 반) =====
// 두 연못의 오리 수가 다르다. 연못을 눌러 한 마리씩 옮겨 양쪽을 똑같게 만든다.
// 수업 '똑같이 나누기'는 처음부터 하나씩 나눠 주고, 여기서는 이미 다르게 나뉜 것을 '더 많은 쪽에서 남는 것의 반만' 옮겨 고친다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 옮긴 오리는 언제든 되돌릴 수 있다
//  - 틀리면 수와 '짝이 없는 오리'를 보여 주고, 두 번 틀리면 똑같게 만들어 보여 주며 같이 찾는다
//  - 단계는 따로 된 칸(mathTown.evenPonds)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const EVEN_PONDS_KEY = 'mathTown.evenPonds';

export interface PondRound {
  left: number;
  right: number;
}

// totals: 모두 몇 마리 (짝수만), gaps: 두 연못의 차이 (짝수만), counts: 처음부터 수를 보여 줄지
export const STAGES = [
  { totals: [6, 8, 10], gaps: [2, 4], counts: true },
  { totals: [10, 12, 14], gaps: [2, 4, 6], counts: false },
  { totals: [14, 16, 18, 20], gaps: [4, 6, 8], counts: false },
] as const;

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

export function pondRounds(stage: number, rand: () => number = Math.random): PondRound[] {
  const { totals, gaps } = STAGES[clampStage(stage)];
  const rounds: PondRound[] = [];
  while (rounds.length < ROUNDS) {
    const total = totals[Math.floor(rand() * totals.length)];
    const gap = gaps[Math.floor(rand() * gaps.length)];
    const more = (total + gap) / 2;
    const less = total - more;
    const round = rand() < 0.5 ? { left: more, right: less } : { left: less, right: more };
    const last = rounds[rounds.length - 1];
    // 쌍둥이 문제(좌우만 바뀐 것)도 같은 문제로 보고, 바로 앞과 모두 몇 마리인지가 같지 않게
    if (rounds.some((r) => r.left + r.right === total && Math.max(r.left, r.right) === more) || (last && last.left + last.right === total)) continue;
    rounds.push(round);
  }
  return rounds;
}

// 한쪽 연못을 누르면 한 마리가 옆 연못으로. 오리가 없는 연못은 그대로
export function moveDuck(ponds: PondRound, from: 'left' | 'right'): PondRound {
  if (ponds[from] === 0) return ponds;
  return from === 'left' ? { left: ponds.left - 1, right: ponds.right + 1 } : { left: ponds.left + 1, right: ponds.right - 1 };
}

export const isEven = (p: PondRound) => p.left === p.right;
export const evened = (p: PondRound): PondRound => ({ left: (p.left + p.right) / 2, right: (p.left + p.right) / 2 });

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
export const readStage = () => parseStage(readString(EVEN_PONDS_KEY));
export const writeStage = (stage: number) => writeString(EVEN_PONDS_KEY, JSON.stringify({ stage: clampStage(stage) }));
