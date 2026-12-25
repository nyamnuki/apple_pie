import { readString, writeString } from '../../services/storage/localStore';
import type { MathItemId } from '../../types/math';

// ===== 과수원 그래프 =====
// 섞여 있는 것을 종류대로 세어 그림그래프를 만들고, 만든 그래프를 보고 물음에 답한다 (분류하기, 표와 그래프).
// 앱에는 한 가지 물건을 세는 놀이만 있고, 섞인 것을 나누어 세는 놀이는 없었다.
//  - 한 번에 4판. 점수·시간 제한·벌칙 없음
//  - 그래프가 틀리면 다시 셀 줄을 알려 주고 그림을 종류대로 줄 세워 준다. 두 번 틀리면 같이 채운다
//  - 단계 0~2 는 따로 된 칸(mathTown.graph)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 4;
export const MAX_STAGE = 2;
export const TOP = 6; // 그래프의 칸
export const GRAPH_KEY = 'mathTown.graph';
export const KINDS: MathItemId[] = ['apple', 'pear', 'blueberry', 'acorn'];

// most·least: 어느 것이 제일 많은지·적은지, all: 모두 몇 개, gap: 두 줄이 몇 개 차이
export type Ask = 'most' | 'least' | 'all' | 'gap';
const ASKS: Ask[] = ['most', 'least', 'all', 'gap'];
export interface GraphRound {
  counts: number[]; // KINDS 순서. 모두 다른 수
  ask: Ask;
  pair: [number, number] | null; // gap 에서 견줄 두 줄
}

const STAGES: { kinds: number; top: number; asks: Ask[] }[] = [
  { kinds: 3, top: 4, asks: ['most', 'most', 'least', 'least'] },
  { kinds: 3, top: 6, asks: ['most', 'least', 'all', 'all'] },
  { kinds: 4, top: 6, asks: ['least', 'all', 'gap', 'gap'] },
];
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

export const totalOf = (r: GraphRound) => r.counts.reduce((a, b) => a + b, 0);
export const isPick = (ask: Ask): ask is 'most' | 'least' => ask === 'most' || ask === 'least';
// most·least 는 줄 번호, all·gap 은 수
export function answerOf(r: GraphRound): number {
  if (r.ask === 'most') return r.counts.indexOf(Math.max(...r.counts));
  if (r.ask === 'least') return r.counts.indexOf(Math.min(...r.counts));
  if (r.ask === 'all') return totalOf(r);
  return Math.abs(r.counts[r.pair![0]] - r.counts[r.pair![1]]);
}
export const roundId = (r: GraphRound) => `${r.counts.join('-')}:${r.ask}${r.pair ? r.pair.join('') : ''}`;
// 같은 문제인지 견줄 때 쓰는 수
export const roundValue = (r: GraphRound) => [...r.counts, ASKS.indexOf(r.ask), ...(r.pair ?? [])].reduce((n, x) => n * 7 + x, 1);

const shuffled = <T>(list: readonly T[], rand: () => number): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export function graphRounds(stage: number, rand: () => number = Math.random): GraphRound[] {
  const { kinds, top, asks } = STAGES[clampStage(stage)];
  const seen = new Set<string>();
  return shuffled(asks, rand).map((ask) => {
    for (;;) {
      const counts = shuffled(Array.from({ length: top }, (_, i) => i + 1), rand).slice(0, kinds);
      const id = counts.join('-');
      if (seen.has(id)) continue;
      seen.add(id);
      // 두 칸 넘게 차이 나는 두 줄 (1개 차이면 답이 늘 맨 앞 보기가 된다)
      const pairs = counts.flatMap((a, i) => counts.flatMap((b, j) => (i < j && Math.abs(a - b) >= 2 ? [[i, j] as [number, number]] : [])));
      const pair = ask === 'gap' ? pairs[Math.floor(rand() * pairs.length)] : null;
      return { counts, ask, pair };
    }
  });
}

// 수로 답하는 물음의 보기 셋: 답의 자리가 늘 같지 않게
export function numberChoices(r: GraphRound, rand: () => number = Math.random): number[] {
  const answer = answerOf(r);
  const lows = [answer - 2, answer - 1, answer].filter((n) => n >= 1);
  const low = lows[Math.floor(rand() * lows.length)];
  return [low, low + 1, low + 2];
}

// 다시 셀 줄 (맞으면 빈 목록)
export const wrongColumns = (built: number[], r: GraphRound) => r.counts.flatMap((n, i) => (built[i] === n ? [] : [i]));

// 섞인 그림의 자리: 4 × 5 자리에 섞어 놓는다
export const SPOTS = { columns: 4, rows: 5 };
export function scatter(r: GraphRound, rand: () => number = Math.random): { kind: number; spot: number }[] {
  const spots = shuffled(Array.from({ length: SPOTS.columns * SPOTS.rows }, (_, i) => i), rand);
  return r.counts.flatMap((n, kind) => Array.from({ length: n }, () => kind)).map((kind, i) => ({ kind, spot: spots[i] }));
}

export function nextStage(stage: number, firstTries: number): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1);
  if (firstTries === 0) return clampStage(stage - 1);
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
export const readStage = () => parseStage(readString(GRAPH_KEY));
export const writeStage = (stage: number) => writeString(GRAPH_KEY, JSON.stringify({ stage: clampStage(stage) }));
