import { readString, writeString } from '../../services/storage/localStore';

// ===== 아기 오리 길 찾기 =====
// 화살표를 차례로 놓아 아기 오리가 갈 길을 미리 정하고, 출발시켜 본다.
// 위·아래·왼쪽·오른쪽과 '몇 칸'을 함께 떠올리는 놀이다 (다른 앱의 코딩 놀이처럼 순서를 먼저 생각한다). 앱에는 방향과 위치를 쓰는 놀이가 없었다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 더 돌아가는 길도 맞은 길이다
//  - 막히면 막힌 화살표부터 빼 주고, 그때부터는 놓은 화살표만큼 발자국을 미리 보여 준다. 두 번 틀리면 같이 걷는다
//  - 단계 0: 돌이 없는 4×3 / 1: 돌을 돌아가는 4×4 / 2: 사과를 먼저 먹고 가는 5×4
//  - 단계는 따로 된 칸(mathTown.duckWalk)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const LONGEST = 12; // 놓을 수 있는 화살표
export const DUCK_WALK_KEY = 'mathTown.duckWalk';

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: readonly Dir[] = ['left', 'up', 'down', 'right'];
const MOVE: Record<Dir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// 칸 번호는 왼쪽 위부터 오른쪽으로 (0, 1, 2 …)
export interface WalkRound {
  cols: number;
  rows: number;
  start: number;
  goal: number;
  rocks: number[];
  apple: number; // 먼저 들를 칸. 없으면 -1
}
type Grid = Pick<WalkRound, 'cols' | 'rows' | 'rocks'>;

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

// 한 칸 옮긴 자리. 돌이나 판 밖이면 null
export function stepTo(g: Grid, cell: number, dir: Dir): number | null {
  const x = (cell % g.cols) + MOVE[dir][0];
  const y = Math.floor(cell / g.cols) + MOVE[dir][1];
  if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) return null;
  const next = y * g.cols + x;
  return g.rocks.includes(next) ? null : next;
}

export type Stop = 'home' | 'block' | 'past' | 'apple' | 'short';
// 화살표대로 걸은 칸들(출발 칸부터)과 멈춘 까닭
export function walk(r: WalkRound, dirs: readonly Dir[]): { cells: number[]; stop: Stop } {
  const cells = [r.start];
  for (const d of dirs) {
    const next = stepTo(r, cells[cells.length - 1], d);
    if (next === null) return { cells, stop: 'block' };
    cells.push(next);
  }
  if (cells[cells.length - 1] === r.goal) return { cells, stop: r.apple >= 0 && !cells.includes(r.apple) ? 'apple' : 'home' };
  return { cells, stop: cells.includes(r.goal) ? 'past' : 'short' };
}

// 가장 짧은 길. 없으면 null
export function shortest(g: Grid, from: number, to: number): Dir[] | null {
  const came = new Map<number, Dir[]>([[from, []]]);
  const line = [from];
  while (line.length > 0) {
    const cell = line.shift()!;
    if (cell === to) return came.get(cell)!;
    for (const d of DIRS) {
      const next = stepTo(g, cell, d);
      if (next === null || came.has(next)) continue;
      came.set(next, [...came.get(cell)!, d]);
      line.push(next);
    }
  }
  return null;
}
// 사과가 있으면 들러서 가는 길. 사과를 먹기 전에 연못을 지나지는 않게
export function answerPath(r: WalkRound): Dir[] | null {
  if (r.apple < 0) return shortest(r, r.start, r.goal);
  const first = shortest({ ...r, rocks: [...r.rocks, r.goal] }, r.start, r.apple);
  const second = shortest(r, r.apple, r.goal);
  return first && second ? [...first, ...second] : null;
}

// 같은 쪽 화살표를 묶는다: → → → ↓ 는 [오른쪽 3, 아래 1]
export function runsOf(dirs: readonly Dir[]): { dir: Dir; n: number }[] {
  const out: { dir: Dir; n: number }[] = [];
  for (const dir of dirs) {
    const last = out[out.length - 1];
    if (last?.dir === dir) last.n += 1;
    else out.push({ dir, n: 1 });
  }
  return out;
}

export const roundId = (r: WalkRound) => [r.cols, r.start, r.goal, r.apple, ...r.rocks].join('-');
export const roundValue = (r: WalkRound) => r.goal * 1000 + r.start * 20 + r.apple;

const STAGES = [
  { cols: 4, rows: 3, rocks: 0, apple: false, min: 3, max: 5 },
  { cols: 4, rows: 4, rocks: 4, apple: false, min: 3, max: 7 },
  { cols: 5, rows: 4, rocks: 4, apple: true, min: 5, max: 9 },
];

function makeRound(stage: number, index: number, rand: () => number): WalkRound {
  const s = STAGES[stage];
  const size = s.cols * s.rows;
  const cell = () => Math.floor(rand() * size);
  for (;;) {
    const start = cell();
    const goal = cell();
    const rocks: number[] = [];
    while (rocks.length < s.rocks) {
      const c = cell();
      if (c !== start && c !== goal && !rocks.includes(c)) rocks.push(c);
    }
    const apple = s.apple ? cell() : -1;
    if (start === goal || (s.apple && [start, goal, ...rocks].includes(apple))) continue;
    const r: WalkRound = { cols: s.cols, rows: s.rows, start, goal, rocks: rocks.sort((a, b) => a - b), apple };
    const path = answerPath(r);
    if (!path) continue;
    // 처음 두 판은 한쪽으로만 똑바로 간다: 몇 칸인지만 세면 된다
    if (stage === 0 && index < 2) {
      if (path.length < 2 || runsOf(path).length !== 1) continue;
      return r;
    }
    if (path.length < s.min || path.length > s.max || runsOf(path).length < 2) continue;
    // 돌 단계: 돌이 없을 때의 길 (가로 먼저, 세로 먼저) 가운데 하나는 돌에 막히게
    if (stage === 1 && !cornerPaths(r).some((p) => walk(r, p).stop === 'block')) continue;
    // 사과 단계: 곧장 가면 사과를 못 먹게 (들렀다 가면 더 멀다)
    if (stage === 2 && path.length <= shortest(r, start, goal)!.length) continue;
    return r;
  }
}
// 한 번만 꺾는 길 둘
function cornerPaths(r: WalkRound): Dir[][] {
  const dx = (r.goal % r.cols) - (r.start % r.cols);
  const dy = Math.floor(r.goal / r.cols) - Math.floor(r.start / r.cols);
  const across: Dir[] = Array.from({ length: Math.abs(dx) }, () => (dx > 0 ? 'right' : 'left'));
  const along: Dir[] = Array.from({ length: Math.abs(dy) }, () => (dy > 0 ? 'down' : 'up'));
  return [
    [...across, ...along],
    [...along, ...across],
  ];
}

export function walkRounds(stage: number, rand: () => number = Math.random): WalkRound[] {
  const st = clampStage(stage);
  const out: WalkRound[] = [];
  while (out.length < ROUNDS) {
    const r = makeRound(st, out.length, rand);
    const last = out[out.length - 1];
    // 같은 판이 없고, 바로 앞과 처음 가는 쪽이나 길이가 다르게
    if (out.some((o) => roundId(o) === roundId(r))) continue;
    if (last && answerPath(last)!.join() === answerPath(r)!.join()) continue;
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
export const readStage = () => parseStage(readString(DUCK_WALK_KEY));
export const writeStage = (stage: number) => writeString(DUCK_WALK_KEY, JSON.stringify({ stage: clampStage(stage) }));
