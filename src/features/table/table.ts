import { readString, writeString } from '../../services/storage/localStore';

// ===== 그림 표 채우기 =====
// 모양과 색, 두 가지를 한꺼번에 살펴 표의 빈칸에 올 그림을 고른다 (나누어 놓기, 규칙 찾기).
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다
//  - 단계 0: 2×3, 위에는 모양, 옆에는 색 표시가 있다 / 1: 3×3, 표시가 없어서 스스로 찾는다
//  - 단계 2: 3×3, 옆으로는 색이 같고, 줄마다 세 모양이 한 번씩 (위아래로도 한 번씩)
//  - 단계는 따로 된 칸(mathTown.table)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const TABLE_KEY = 'mathTown.table';

export const SHAPES = ['circle', 'triangle', 'square', 'star'] as const;
export const COLORS = ['red', 'blue', 'green'] as const;
export type Shape = (typeof SHAPES)[number];
export type Color = (typeof COLORS)[number];
export interface Piece {
  shape: Shape;
  color: Color;
}
export interface TableRound {
  way: 'grid' | 'once'; // grid: 위아래로 모양이 같다, once: 줄마다 모양이 한 번씩
  heads: boolean; // 위와 옆에 표시가 있다
  cells: Piece[][]; // 줄마다
  blank: [row: number, col: number];
  picks: Piece[]; // 보기 넷
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
export const same = (a: Piece, b: Piece) => a.shape === b.shape && a.color === b.color;
export const answer = (r: TableRound) => r.cells[r.blank[0]][r.blank[1]];
export const pieceId = (p: Piece) => `${p.shape}-${p.color}`;
export const roundId = (r: TableRound) => `${r.way}:${r.blank.join('')}:${pieceId(answer(r))}`;
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: TableRound) => SHAPES.indexOf(answer(r).shape) * 10 + COLORS.indexOf(answer(r).color) + r.blank[0] * 100 + r.blank[1] * 1000;

function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function tableRounds(stage: number, rand: () => number = Math.random): TableRound[] {
  const s = clampStage(stage);
  const out: TableRound[] = [];
  while (out.length < ROUNDS) {
    const shapes = shuffle(SHAPES, rand).slice(0, 3);
    const colors = shuffle(COLORS, rand).slice(0, s === 0 ? 2 : 3);
    const once = s === 2;
    // 줄마다 한 칸씩 밀면 줄과 칸에 세 모양이 한 번씩 나온다 (왼쪽으로 밀 때와 오른쪽으로 밀 때)
    const turn = rand() < 0.5 ? 1 : 2;
    const cells = colors.map((color, y) => shapes.map((_, x) => ({ shape: shapes[once ? (x + y * turn) % 3 : x], color })));
    const blank: [number, number] = [Math.floor(rand() * colors.length), Math.floor(rand() * 3)];
    const right = cells[blank[0]][blank[1]];
    // 보기: 색만 맞는 것 하나, 모양만 맞는 것 하나, 둘 다 다른 것 하나
    const shape = shuffle(shapes.filter((x) => x !== right.shape), rand);
    const color = shuffle(colors.filter((x) => x !== right.color), rand);
    const picks = shuffle<Piece>([right, { shape: shape[0], color: right.color }, { shape: right.shape, color: color[0] }, { shape: shape[0], color: color[0] }], rand);
    const r: TableRound = { way: once ? 'once' : 'grid', heads: s === 0, cells, blank, picks };
    if (out.some((o) => o.blank.join() === r.blank.join() || pieceId(answer(o)) === pieceId(right))) continue;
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
export const readStage = () => parseStage(readString(TABLE_KEY));
export const writeStage = (stage: number) => writeString(TABLE_KEY, JSON.stringify({ stage: clampStage(stage) }));
