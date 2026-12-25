import { readString, writeString } from '../../services/storage/localStore';

// ===== 바구니 속 도토리 (수 가르기) =====
// 도토리를 모두 보고 나서 바구니에 몇 개를 담는다. 남은 것을 보고 담은 수를 알아낸다.
// 1학년 '모으기와 가르기'의 가르기 그림(위에 전체, 아래에 두 부분)을 그대로 쓴다. 10 말고 다른 수의 가르기는 앱에 없었다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 다 볼 때까지 기다렸다가 아이가 바구니에 담는다
//  - 힌트는 전체만큼의 칸에 남은 도토리를 담아 보여 준다: 빈칸이 담은 수다
//  - 두 번 틀리면 바구니에서 꺼내 같이 센다
//  - 단계 0~2 는 따로 된 칸(mathTown.cover)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const COVER_KEY = 'mathTown.cover';

export interface CoverRound {
  total: number;
  shown: number; // 바구니에 담지 않고 남은 도토리
  choices: number[]; // 작은 수부터 4개
}
export const answerOf = (r: CoverRound) => r.total - r.shown;

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const between = (rand: () => number, min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

// 단계 0: 5~7 가르기 / 1: 7~10 / 2: 11~18 (두 부분 모두 10까지)
const TOTALS = [
  [5, 7],
  [7, 10],
  [11, 18],
] as const;

// 보기 4개: 정답보다 작은 보기가 몇 개인지를 먼저 정한다. 늘 큰 수나 작은 수가 답이면 세지 않고 고를 수 있다
export function coverChoices(total: number, answer: number, rand: () => number = Math.random): number[] {
  const near = (from: number, step: number) => Array.from({ length: 4 }, (_, i) => from + step * (i + 1)).filter((n) => n >= 1 && n <= Math.max(total, 5));
  const less = near(answer, -1);
  const more = near(answer, 1);
  const below = Math.max(3 - more.length, Math.min(less.length, Math.floor(rand() * 4)));
  return [...less.slice(0, below), answer, ...more.slice(0, 3 - below)].sort((a, b) => a - b);
}

export function coverRounds(stage: number, rand: () => number = Math.random): CoverRound[] {
  const [min, max] = TOTALS[clampStage(stage)];
  const rounds: CoverRound[] = [];
  const seen = new Set<string>();
  while (rounds.length < ROUNDS) {
    const total = between(rand, min, max);
    const answer = between(rand, Math.max(1, total - 10), Math.min(10, total - 1));
    const shown = total - answer;
    const id = `${total}-${shown}`;
    if (seen.has(id) || (rounds.length > 0 && answerOf(rounds[rounds.length - 1]) === answer)) continue;
    seen.add(id);
    rounds.push({ total, shown, choices: coverChoices(total, answer, rand) });
  }
  return rounds;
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
export const readStage = () => parseStage(readString(COVER_KEY));
export const writeStage = (stage: number) => writeString(COVER_KEY, JSON.stringify({ stage: clampStage(stage) }));
