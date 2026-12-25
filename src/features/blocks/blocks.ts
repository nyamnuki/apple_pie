import { readString, writeString } from '../../services/storage/localStore';

// ===== 막대로 더하고 빼기 =====
// 두 자리 수를 10막대와 낱개로 더하고 뺀다: 막대끼리, 낱개끼리 (1학년 '받아올림이 없는 두 자리 수의 더하기와 빼기').
// 뒤 두 단계는 낱개 열 개를 막대 하나로 바꾸는 더하기(27 + 15)와, 막대 하나를 낱개로 풀어 쓰는 빼기(32 - 15).
// 앱의 더하기·빼기는 20까지라, 두 자리 수끼리 셈하는 놀이는 없었다.
//  - 답을 고르지 않고 막대와 낱개를 놓아 만든다. 한 번에 5판. 점수·시간 제한·벌칙 없음
//  - 틀리면 막대와 낱개 가운데 어느 쪽을 다시 볼지 알려 주고 문제를 그림으로 보여 준다. 두 번 틀리면 같이 놓는다
//  - 낱개를 열 개째 놓으면 저절로 막대 하나가 된다 (어느 단계에서나). 자릿값을 말로 외우지 않고 눈으로 보게
//  - 단계 0~4 는 따로 된 칸(mathTown.blocks)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 4;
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

// 하나 더 놓기. 낱개가 열 개가 되면 막대 하나로 바뀐다. 더 놓을 수 없으면 그대로
export const canAdd = (t: Tray, part: 'tens' | 'ones') => (part === 'tens' ? t.tens < MOST : t.ones < MOST || t.tens < MOST);
export function addOne(t: Tray, part: 'tens' | 'ones'): Tray {
  if (!canAdd(t, part)) return t;
  if (part === 'tens') return { ...t, tens: t.tens + 1 };
  return t.ones === MOST ? { tens: t.tens + 1, ones: 0 } : { ...t, ones: t.ones + 1 };
}
// 방금 놓은 것을 도로 빼기. 낱개를 놓아 막대가 되었던 것이면 다시 낱개 아홉 개로
export function takeOne(t: Tray, part: 'tens' | 'ones'): Tray {
  if (part === 'tens') return { ...t, tens: t.tens - 1 };
  return t.ones === 0 ? { tens: t.tens - 1, ones: MOST } : { ...t, ones: t.ones - 1 };
}
// 낱개가 모자라 막대 하나를 풀어야 하는 빼기, 낱개를 모으면 막대가 하나 더 생기는 더하기
export const regroups = (r: BlockRound) => (r.op === '+' ? onesOf(r.a) + onesOf(r.b) >= 10 : onesOf(r.a) < onesOf(r.b));

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
// tens: 20 + 30, few: 23 + 4, both: 23 + 14, lessFew: 27 - 4, less: 37 - 15
// carryFew: 27 + 5, carry: 27 + 15, borrowFew: 32 - 5, borrow: 32 - 15
type Shape = 'tens' | 'few' | 'both' | 'lessFew' | 'less' | 'carryFew' | 'carry' | 'borrowFew' | 'borrow';
const STAGES: Shape[][] = [
  ['tens', 'tens', 'few', 'few', 'few'],
  ['few', 'both', 'both', 'both', 'both'],
  ['both', 'lessFew', 'less', 'less', 'less'],
  ['carryFew', 'carryFew', 'carry', 'carry', 'carry'],
  ['carry', 'borrowFew', 'borrowFew', 'borrow', 'borrow'],
];

export function blockRounds(stage: number, rand: () => number = Math.random): BlockRound[] {
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const seen = new Set<number>();
  const make = (shape: Shape): BlockRound => {
    const at = int(1, 7);
    const bt = int(1, 8 - at);
    if (shape === 'carryFew' || shape === 'carry' || shape === 'borrowFew' || shape === 'borrow') {
      const x = int(1, 9);
      const y = int(10 - x, 9);
      const [big, small] = [at * 10 + x, (shape === 'carry' || shape === 'borrow' ? bt * 10 : 0) + y];
      // 빼기는 더하기를 거꾸로
      return shape === 'carryFew' || shape === 'carry' ? { a: big, b: small, op: '+' } : { a: big + small, b: small, op: '-' };
    }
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
