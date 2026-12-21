import { readString, writeString } from '../../services/storage/localStore';

// ===== 반짝 세기 (수 직관, subitizing) =====
// 점 묶음을 1.5초만 보여 주고 가린 뒤 몇 개였는지 고른다. 하나씩 세지 않고 '모양'으로 수를 알아보는 힘
// (주사위 눈·10칸 틀·두 주사위). 다른 수학 앱(눈 깜짝 점 카드, 10칸 틀 플래시)의 흔한 놀이를 숲속 마을 그림에 맞췄다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음 (보이는 시간만 짧다)
//  - 틀리면 한 번 더 보고 (더 길게) 다시 고른다. 두 번 틀리면 점을 보여 주며 '같이 찾았어요'
//  - 잘하면 다음에 조금 더 많은 점, 어려워하면 더 적은 점 (단계 0~2). 단계는 따로 된 칸(mathTown.quickLook)에만 둔다:
//    게임 저장(mathTown.save) 형식은 바꾸지 않는다

export type QuickShape = 'dice' | 'pair' | 'frame' | 'frames';

export interface QuickRound {
  shape: QuickShape;
  n: number; // 모두 몇 개
  parts: number[]; // 두 주사위: [왼쪽, 오른쪽] / 그 밖에는 [n]
  choices: number[]; // 작은 수부터 3개 (정답 포함)
}

export const ROUNDS = 5;
export const SHOW_MS = 1500; // 처음 보여 주는 시간
export const RESHOW_MS = 3000; // 다시 볼 때 (더 길게)
export const MAX_STAGE = 2;
export const QUICK_KEY = 'mathTown.quickLook';

type Step = { shape: QuickShape; min: number; max: number };
// 단계마다 5판의 모양과 수 범위 (앞에서부터 차례로)
const PLAN: readonly (readonly Step[])[] = [
  [
    { shape: 'dice', min: 2, max: 4 },
    { shape: 'dice', min: 3, max: 6 },
    { shape: 'frame', min: 5, max: 7 },
    { shape: 'dice', min: 4, max: 6 },
    { shape: 'frame', min: 6, max: 9 },
  ],
  [
    { shape: 'dice', min: 4, max: 6 },
    { shape: 'frame', min: 6, max: 10 },
    { shape: 'pair', min: 7, max: 10 },
    { shape: 'frame', min: 7, max: 10 },
    { shape: 'pair', min: 8, max: 12 },
  ],
  [
    { shape: 'frame', min: 7, max: 10 },
    { shape: 'frames', min: 11, max: 15 },
    { shape: 'pair', min: 8, max: 12 },
    { shape: 'frames', min: 12, max: 17 },
    { shape: 'frames', min: 14, max: 20 },
  ],
];

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const between = (rand: () => number, min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

// 보기 3개: 정답, 바로 옆 수 하나(±1), 하나 건너 수 하나(±1 의 반대쪽이나 ±2). 1 보다 작은 수는 없다.
export function quickChoices(n: number, rand: () => number = Math.random): number[] {
  const near = [n - 1, n + 1].filter((x) => x >= 1);
  const first = near[Math.floor(rand() * near.length)];
  const rest = [n - 2, n - 1, n + 1, n + 2].filter((x) => x >= 1 && x !== first);
  const second = rest[Math.floor(rand() * rest.length)];
  return [n, first, second].sort((a, b) => a - b);
}

function makeRound(step: Step, rand: () => number, avoid: number | null): QuickRound {
  let n = between(rand, step.min, step.max);
  // 바로 앞 판과 같은 수는 피한다 (범위에 다른 수가 있을 때)
  for (let i = 0; i < 6 && n === avoid && step.max > step.min; i++) n = between(rand, step.min, step.max);
  if (n === avoid && step.max > step.min) n = n === step.max ? n - 1 : n + 1;
  let parts = [n];
  if (step.shape === 'pair') {
    // 두 주사위 (한 주사위는 6까지): 큰 쪽을 왼쪽에
    const lo = Math.max(1, n - 6);
    const hi = Math.min(6, n - 1);
    const right = between(rand, lo, Math.min(hi, Math.floor(n / 2)));
    parts = [n - right, right];
  }
  return { shape: step.shape, n, parts, choices: quickChoices(n, rand) };
}

export function quickRounds(stage: number, rand: () => number = Math.random): QuickRound[] {
  const out: QuickRound[] = [];
  for (const step of PLAN[clampStage(stage)]) out.push(makeRound(step, rand, out.length ? out[out.length - 1].n : null));
  return out;
}

// 다음 단계: 5판 모두 한 번에 맞히면 한 단계 위, 한 번에 맞힌 판이 2개 이하면 한 단계 아래
export function nextStage(stage: number, firstTries: number): number {
  if (firstTries >= ROUNDS) return clampStage(stage + 1);
  if (firstTries <= 2) return clampStage(stage - 1);
  return clampStage(stage);
}

export function parseStage(text: string | null): number {
  if (!text) return 0;
  try {
    const s = (JSON.parse(text) as { stage?: unknown }).stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s) : 0;
  } catch {
    return 0;
  }
}

export const readStage = () => parseStage(readString(QUICK_KEY));
export const writeStage = (stage: number) => writeString(QUICK_KEY, JSON.stringify({ stage: clampStage(stage) }));

// 주사위 눈 자리 (3×3 칸의 번호 0~8, 왼쪽 위부터)
export const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// 10칸 틀에서 칠한 칸 수: 위 줄 5칸을 먼저 채운다 (두 틀이면 첫 틀은 꽉 채운다)
export const frameFill = (n: number, frame = 0) => Math.max(0, Math.min(10, n - frame * 10));
