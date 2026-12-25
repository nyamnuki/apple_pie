import { readString, writeString } from '../../services/storage/localStore';

// ===== 빠진 조각 찾기 =====
// 수정 벽에서 빠진 곳을 보고, 꼭 맞는 조각을 고른다. 모양을 머릿속으로 옮기고 돌려 보는 놀이.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다
//  - 단계 0: 네 칸 조각, 보기 셋 / 1: 다섯 칸 조각, 보기 넷 / 2: 조각이 돌아가 있어서 돌려 생각한다
//  - 보기의 다른 조각은 돌리거나 뒤집어도 맞는 조각이 되지 않는다 (맞는데 틀렸다고 하는 일이 없게)
//  - 단계는 따로 된 칸(mathTown.piece)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const PIECE_KEY = 'mathTown.piece';

export type Cell = readonly [x: number, y: number];
export type Shape = readonly Cell[]; // 왼쪽 위를 (0,0)에 맞추고 차례대로 늘어놓은 칸들
export interface PieceRound {
  cols: number;
  rows: number;
  at: Cell; // 빠진 곳의 왼쪽 위
  hole: Shape; // 빠진 곳의 모양 (벽에 놓인 방향)
  picks: Shape[]; // 보기에 보이는 방향
  right: number; // 맞는 보기의 자리
}

const draw = (...lines: string[]): Shape => tidy(lines.flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as Cell] : []))));
export function tidy(cells: readonly Cell[]): Shape {
  const left = Math.min(...cells.map((c) => c[0]));
  const top = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - left, y - top] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
export const size = (s: Shape): [number, number] => [Math.max(...s.map((c) => c[0])) + 1, Math.max(...s.map((c) => c[1])) + 1];
export const turned = (s: Shape, times = 1): Shape => (times % 4 === 0 ? s : turned(tidy(s.map(([x, y]) => [-y, x] as Cell)), (times % 4) - 1));
const flipped = (s: Shape): Shape => tidy(s.map(([x, y]) => [-x, y] as Cell));
export const shapeId = (s: Shape) => s.map((c) => c.join('')).join('-');
export const sameShape = (a: Shape, b: Shape) => shapeId(a) === shapeId(b);
// 돌리거나 뒤집은 여덟 모양 가운데 첫 이름: 같은 조각인지 견줄 때
export const family = (s: Shape) => [0, 1, 2, 3].flatMap((k) => [shapeId(turned(s, k)), shapeId(turned(flipped(s), k))]).sort()[0];

const FOUR = [draw('####'), draw('##', '##'), draw('###', '.#.'), draw('#.', '#.', '##'), draw('##.', '.##')];
const FIVE = [draw('###', '.#.', '.#.'), draw('#.#', '###'), draw('#..', '#..', '###'), draw('.#.', '###', '.#.'), draw('##', '##', '#.'), draw('#..', '##.', '.##'), draw('##.', '.#.', '.##'), draw('.##', '##.', '.#.')];

const STAGES = [
  { pool: FOUR, cols: 5, rows: 4, picks: 3, turn: false },
  { pool: FIVE, cols: 5, rows: 4, picks: 4, turn: false },
  { pool: [...FOUR, ...FIVE], cols: 5, rows: 4, picks: 4, turn: true },
] as const;
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

export const roundId = (r: PieceRound) => family(r.hole);
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: PieceRound) => r.hole.reduce((n, [x, y]) => n + 2 ** (x + y * 4), 0) + r.at[0] * 100_000 + r.at[1] * 1_000_000;

function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const pickOne = <T,>(list: readonly T[], rand: () => number) => list[Math.floor(rand() * list.length)];

export function pieceRounds(stage: number, rand: () => number = Math.random): PieceRound[] {
  const { pool, cols, rows, picks: many, turn } = STAGES[clampStage(stage)];
  const out: PieceRound[] = [];
  while (out.length < ROUNDS) {
    const base = pickOne(pool, rand);
    if (out.some((o) => roundId(o) === family(base))) continue;
    const any = (s: Shape) => turned(rand() < 0.5 ? s : flipped(s), Math.floor(rand() * 4));
    const hole = any(base);
    const [w, h] = size(hole);
    if (w > cols || h > rows) continue;
    // 돌려 생각하는 단계: 벽에 놓인 방향과 다르게 보여 준다. 돌려도 똑같은 조각은 쓰지 않는다
    const ways = [1, 2, 3].map((k) => turned(hole, k)).filter((s) => !sameShape(s, hole));
    if (turn && ways.length === 0) continue;
    const shown = turn ? pickOne(ways, rand) : hole;
    // 칸 수가 같은 다른 조각들: 칸만 세어서는 고를 수 없게
    const others = shuffle(pool.filter((s) => s.length === hole.length && family(s) !== family(hole)), rand).slice(0, many - 1).map(any);
    const picks = shuffle([shown, ...others], rand);
    const at: Cell = [Math.floor(rand() * (cols - w + 1)), Math.floor(rand() * (rows - h + 1))];
    out.push({ cols, rows, at, hole, picks, right: picks.indexOf(shown) });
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
export const readStage = () => parseStage(readString(PIECE_KEY));
export const writeStage = (stage: number) => writeString(PIECE_KEY, JSON.stringify({ stage: clampStage(stage) }));
