import { readString, writeString } from '../../services/storage/localStore';

// ===== 막대로 더하고 빼기 =====
// 두 자리 수를 10막대와 낱개로 더하고 뺀다: 막대끼리, 낱개끼리 (1학년 '받아올림이 없는 두 자리 수의 더하기와 빼기').
// 앱의 더하기·빼기는 20까지라, 두 자리 수끼리 셈하는 놀이는 없었다.
//  - 답을 고르지 않고 막대와 낱개를 놓아 만든다. 한 번에 5판. 점수·시간 제한·벌칙 없음
//  - 틀리면 막대와 낱개 가운데 어느 쪽을 다시 볼지 알려 주고 문제를 그림으로 보여 준다. 두 번 틀리면 같이 놓는다
//  - 단계 0~2 는 따로 된 칸(mathTown.blocks)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const MOST = 9; // 막대도 낱개도 9개까지
export const BLOCKS_KEY = 'mathTown.blocks';

export interface BlockRound {
  a: number;
  b: number;
  op: '+' | '-';
}
export interface Tray {
  tens: number;
  ones: number;
}
export const tensOf = (n: number) => Math.floor(n / 10);
export const onesOf = (n: number) => n % 10;
export const answerOf = (r: BlockRound) => (r.op === '+' ? r.a + r.b : r.a - r.b);
export const trayOf = (n: number): Tray => ({ tens: tensOf(n), ones: onesOf(n) });
export const valueOf = (t: Tray) => t.tens * 10 + t.ones;
// 같은 문제인지 견줄 때 쓰는 수
export const roundValue = (r: BlockRound) => (r.op === '+' ? 0 : 10000) + r.a * 100 + r.b;

export type Verdict = 'right' | 'tens' | 'ones';
export function judge(tray: Tray, r: BlockRound): Verdict {
  const want = trayOf(answerOf(r));
  if (tray.tens !== want.tens) return 'tens';
  return tray.ones === want.ones ? 'right' : 'ones';
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
// tens: 20 + 30, few: 23 + 4, both: 23 + 14, lessFew: 27 - 4, less: 37 - 15
type Shape = 'tens' | 'few' | 'both' | 'lessFew' | 'less';
const STAGES: Shape[][] = [
  ['tens', 'tens', 'few', 'few', 'few'],
  ['few', 'both', 'both', 'both', 'both'],
  ['both', 'lessFew', 'less', 'less', 'less'],
];

export function blockRounds(stage: number, rand: () => number = Math.random): BlockRound[] {
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const seen = new Set<number>();
  const make = (shape: Shape): BlockRound => {
    const at = int(1, 7);
    const bt = int(1, 8 - at);
    const ao = int(1, 7);
    const bo = int(1, 8 - ao);
    if (shape === 'tens') return { a: at * 10, b: bt * 10, op: '+' };
    if (shape === 'few') return { a: at * 10 + ao, b: bo, op: '+' };
    if (shape === 'both') return { a: at * 10 + ao, b: bt * 10 + bo, op: '+' };
    // 빼기는 더하기를 거꾸로: 받아내림이 생기지 않는다
    if (shape === 'lessFew') return { a: at * 10 + ao + bo, b: bo, op: '-' };
    return { a: (at + bt) * 10 + ao + bo, b: bt * 10 + bo, op: '-' };
  };
  const list = [...STAGES[clampStage(stage)]];
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.map((shape) => {
    for (;;) {
      const r = make(shape);
      const answer = answerOf(r);
      if (seen.has(answer)) continue; // 답이 서로 다르게
      seen.add(answer);
      return r;
    }
  });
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
export const readStage = () => parseStage(readString(BLOCKS_KEY));
export const writeStage = (stage: number) => writeString(BLOCKS_KEY, JSON.stringify({ stage: clampStage(stage) }));
