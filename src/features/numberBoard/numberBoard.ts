import { readString, writeString } from '../../services/storage/localStore';
import type { Level } from '../../data/math/sceneRules';

// ===== 숫자판 빈칸 =====
// 한 줄에 10개씩 놓인 수 배열표의 한 조각(5칸 × 3줄)에서 빠진 수를 찾는다.
// 옆으로 한 칸은 하나, 아래로 한 칸은 열이 커지는 규칙으로 두 자리 수를 읽게 한다 (1학년 '수 배열표에서 규칙 찾기').
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음
//  - 틀리면 빈칸과 같은 줄·같은 칸의 수를 짚어 주고, 두 번 틀리면 수를 채워 보여 주며 같이 찾는다
//  - 단계는 따로 된 칸(mathTown.numberBoard)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const COLS = 5;
export const ROWS = 3;
export const NUMBER_BOARD_KEY = 'mathTown.numberBoard';

// sparse: 빈칸 둘레의 몇 개만 보이고 나머지는 가린다 (세어 가지 않고 규칙을 쓰게)
export const STAGES = [
  { max: 30, sparse: false },
  { max: 50, sparse: false },
  { max: 50, sparse: true },
  { max: 100, sparse: true }, // 어른 설정 '수의 크기'가 어려움일 때만
] as const;
export const topStage = (level: Level) => (level === 'hard' ? STAGES.length - 1 : STAGES.length - 2);
const clampStage = (s: number, level: Level) => Math.max(0, Math.min(topStage(level), Math.round(s)));

export interface BoardRound {
  cells: number[]; // 왼쪽 위부터 15칸의 수
  shown: boolean[]; // 보이는 칸 (빈칸은 false)
  target: number; // 빈칸의 자리 (cells 의 번호)
  choices: number[];
}

const pick = <T,>(list: readonly T[], rand: () => number): T => list[Math.floor(rand() * list.length)];

// 이웃 칸 번호: 왼쪽·오른쪽 / 위·아래
export function neighbours(i: number): { side: number[]; vertical: number[] } {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return {
    side: [...(c > 0 ? [i - 1] : []), ...(c < COLS - 1 ? [i + 1] : [])],
    vertical: [...(r > 0 ? [i - COLS] : []), ...(r < ROWS - 1 ? [i + COLS] : [])],
  };
}

// 보기 4개: 정답, 하나 차이, 열 차이, 그리고 자리를 바꿔 읽은 수(35 → 53)나 또 다른 가까운 수
// seen: 판에 꼭 보여야 하는 수 (옆 하나, 위아래 하나). 보기로 쓰지 않는다: 판에 이미 보이는 수는 세어 보지 않고도 답이 아닌 것을 안다
export function boardChoices(n: number, max: number, rand: () => number = Math.random, seen: readonly number[] = []): number[] {
  const ok = (x: number) => x >= 1 && x <= max && x !== n && !seen.includes(x);
  const out = [n];
  // 하나 차이와 열 차이를 하나씩. 그쪽 끝이라 쓸 수가 없으면 다음으로 가까운 수
  for (const [near, next] of [[[n - 1, n + 1], [n - 2, n + 2]], [[n - 10, n + 10], [n - 9, n + 9, n - 11, n + 11]]]) {
    const free = near.some(ok) ? near.filter(ok) : next.filter(ok);
    if (free.length) out.push(pick(free, rand));
  }
  const swapped = n >= 10 ? (n % 10) * 10 + Math.floor(n / 10) : 0;
  const rest = [n - 11, n - 9, n + 9, n + 11, n - 2, n + 2].filter((x) => ok(x) && !out.includes(x));
  if (ok(swapped) && !out.includes(swapped)) out.push(swapped);
  while (out.length < 4) out.push(pick(rest.filter((x) => !out.includes(x)), rand));
  return out.sort((a, b) => a - b);
}

export function boardRounds(stage: number, level: Level = 'normal', rand: () => number = Math.random): BoardRound[] {
  const { max, sparse } = STAGES[clampStage(stage, level)];
  const rounds: BoardRound[] = [];
  while (rounds.length < ROUNDS) {
    const row0 = Math.floor(rand() * (max / 10 - ROWS + 1));
    const col0 = Math.floor(rand() * (10 - COLS + 1));
    const cells = Array.from({ length: COLS * ROWS }, (_, i) => (row0 + Math.floor(i / COLS)) * 10 + col0 + (i % COLS) + 1);
    const target = Math.floor(rand() * cells.length);
    if (rounds.some((r) => r.cells[r.target] === cells[target])) continue;
    const { side, vertical } = neighbours(target);
    // 가린 판에서도 옆 하나와 위아래 하나는 꼭 보인다. 그 밖에 3칸 더. 보기에 나온 수는 판에서 가린다 (보이는 수를 빼기만 해도 맞던 것: 2027-01-02)
    const keep = new Set([pick(side, rand), pick(vertical, rand)]);
    const choices = boardChoices(cells[target], max, rand, [...keep].map((i) => cells[i]));
    while (keep.size < 5) {
      const i = Math.floor(rand() * cells.length);
      if (!choices.includes(cells[i])) keep.add(i);
    }
    rounds.push({ cells, target, shown: cells.map((x, i) => !choices.includes(x) && (!sparse || keep.has(i))), choices });
  }
  return rounds;
}

export function nextStage(stage: number, firstTries: number, level: Level = 'normal'): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1, level);
  if (firstTries <= 1) return clampStage(stage - 1, level);
  return clampStage(stage, level);
}

export function parseStage(text: string | null, level: Level = 'normal'): number {
  if (!text) return 0;
  try {
    const s = (JSON.parse(text) as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s, level) : 0;
  } catch {
    return 0;
  }
}
export const readStage = (level: Level) => parseStage(readString(NUMBER_BOARD_KEY), level);
export const writeStage = (stage: number) => writeString(NUMBER_BOARD_KEY, JSON.stringify({ stage }));
