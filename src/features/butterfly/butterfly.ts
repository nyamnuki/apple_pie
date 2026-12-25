import { readString, writeString } from '../../services/storage/localStore';

// ===== 나비 날개 똑같이 =====
// 한쪽 날개의 무늬를 보고, 반으로 접었을 때 꼭 겹치게 다른 쪽 날개에 무늬를 넣는다 (대칭).
// 옆이 바뀐다는 것을 손으로 느끼는 놀이다: 옮겨 그리기가 아니라 뒤집어 그리기.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 무늬는 누를 때마다 바뀐다 (빈칸 → 동그라미 → 별 → 빈칸)
//  - 틀리면 다른 칸을 알려 준다. 두 번 틀리면 같이 채운다
//  - 단계 0: 2×3, 동그라미만 / 1: 2×4, 동그라미와 별 / 2: 물에 비친 모습 (위아래로 뒤집기)
//  - 단계는 따로 된 칸(mathTown.butterfly)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const BUTTERFLY_KEY = 'mathTown.butterfly';

export type Mark = 0 | 1 | 2; // 빈칸, 동그라미, 별
export interface WingRound {
  cols: number; // 한쪽의 칸 (가로)
  rows: number;
  way: 'side' | 'down'; // side: 왼쪽을 보고 오른쪽에, down: 위를 보고 아래에
  marks: Mark[]; // 보여 주는 쪽. 왼쪽 위부터 오른쪽으로
}

const STAGES = [
  { cols: 2, rows: 3, way: 'side', kinds: 1, full: [2, 4] },
  { cols: 2, rows: 4, way: 'side', kinds: 2, full: [4, 5] },
  { cols: 4, rows: 2, way: 'down', kinds: 2, full: [4, 6] },
] as const;
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
export const kindsAt = (stage: number) => STAGES[clampStage(stage)].kinds;

// 채워야 할 쪽의 무늬: 옆(또는 위아래)을 뒤집은 것
export function mirrored(r: WingRound): Mark[] {
  return r.marks.map((_, i) => {
    const x = i % r.cols;
    const y = Math.floor(i / r.cols);
    return r.way === 'side' ? r.marks[y * r.cols + (r.cols - 1 - x)] : r.marks[(r.rows - 1 - y) * r.cols + x];
  });
}
// 다른 칸들
export const wrongCells = (r: WingRound, mine: readonly Mark[]) => mirrored(r).flatMap((m, i) => (m === mine[i] ? [] : [i]));
export const nextMark = (m: Mark, kinds: number) => ((m + 1) % (kinds + 1)) as Mark;
export const roundId = (r: WingRound) => r.marks.join('');
export const roundValue = (r: WingRound) => r.marks.reduce<number>((n, m) => n * 3 + m, 0);

export function wingRounds(stage: number, rand: () => number = Math.random): WingRound[] {
  const { cols, rows, way, kinds, full } = STAGES[clampStage(stage)];
  const out: WingRound[] = [];
  while (out.length < ROUNDS) {
    const size = cols * rows;
    const count = full[0] + Math.floor(rand() * (full[1] - full[0] + 1));
    const spots = Array.from({ length: size }, (_, i) => i);
    const marks: Mark[] = Array.from({ length: size }, () => 0);
    for (let k = 0; k < count; k++) {
      const at = spots.splice(Math.floor(rand() * spots.length), 1)[0];
      marks[at] = (kinds === 1 ? 1 : k < 2 ? k + 1 : 1 + Math.floor(rand() * 2)) as Mark; // 두 무늬가 다 나오게
    }
    const r: WingRound = { cols, rows, way, marks };
    // 그대로 옮겨 그리면 틀리는 무늬만 (뒤집어도 같은 무늬는 내지 않는다). 두 칸 넘게 달라야 한다
    if (wrongCells(r, marks).length < 2 || out.some((o) => roundId(o) === roundId(r))) continue;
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
export const readStage = () => parseStage(readString(BUTTERFLY_KEY));
export const writeStage = (stage: number) => writeString(BUTTERFLY_KEY, JSON.stringify({ stage: clampStage(stage) }));
