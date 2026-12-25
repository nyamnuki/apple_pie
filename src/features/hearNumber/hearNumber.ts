import { readString, writeString } from '../../services/storage/localStore';

// ===== 번호 사과 따기 =====
// 소리로 들은 수를 숫자에서 찾는다. 앱에는 숫자를 보고 세거나 쓰는 놀이만 있고, 듣고 숫자를 알아보는 놀이는 없었다.
// 우리말은 수를 두 가지로 읽는다: 스물셋(23개), 이십삼(23번). 마지막 단계에는 둘을 섞는다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음
//  - 보기에는 자리를 바꾼 수(32)가 늘 있고, 마지막 단계에는 들리는 대로 이어 쓴 수(203)도 있다
//  - 단계는 따로 된 칸(mathTown.hearNumber)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 2;
export const HEAR_NUMBER_KEY = 'mathTown.hearNumber';

export type Form = 'native' | 'sino'; // 스물셋 / 이십삼
export interface HearRound {
  n: number; // 두 자리 수. 십의 자리와 일의 자리가 다르고 0이 없다
  form: Form;
  picks: number[]; // 사과에 적힌 수
}

const STAGES = [
  { low: 1, high: 4, picks: 4, sino: 0 }, // 12~49
  { low: 5, high: 9, picks: 6, sino: 0 }, // 51~98
  { low: 2, high: 9, picks: 6, sino: 3 },
] as const;
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
// 이십삼, 십오 (1~99)
export const sinoWord = (n: number) => (n >= 20 ? DIGITS[Math.floor(n / 10)] : '') + (n >= 10 ? '십' : '') + DIGITS[n % 10];

export const roundValue = (r: HearRound) => r.n;

function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function picksFor(n: number, count: number, glued: boolean, rand: () => number): number[] {
  const t = Math.floor(n / 10);
  const o = n % 10;
  const ok = (x: number) => x >= 11 && x <= 99 && x !== n;
  const out = [n, o * 10 + t]; // 자리를 바꾼 수
  if (glued) out.push(t * 100 + o); // 이십삼을 들리는 대로 쓰면 203
  // 십의 자리만 다른 수와 일의 자리만 다른 수를 번갈아
  const tens = shuffle([n - 10, n + 10, n - 20, n + 20].filter(ok), rand);
  const ones = shuffle([n - 1, n + 1, n - 2, n + 2].filter((x) => ok(x) && Math.floor(x / 10) === t && x % 10 !== 0), rand);
  for (let i = 0; out.length < count; i++) {
    const list = i % 2 === 0 ? ones : tens;
    const x = list.pop() ?? 11 + Math.floor(rand() * 89);
    if (!out.includes(x)) out.push(x);
  }
  return shuffle(out, rand);
}

export function hearRounds(stage: number, rand: () => number = Math.random): HearRound[] {
  const s = STAGES[clampStage(stage)];
  const tens = Array.from({ length: s.high - s.low + 1 }, (_, i) => s.low + i);
  // 십의 자리가 고르게: 모두 한 번씩 나온 뒤에 되풀이한다
  const order = [...shuffle(tens, rand), ...shuffle(tens, rand)].slice(0, ROUNDS);
  const forms = shuffle<Form>(Array.from({ length: ROUNDS }, (_, i) => (i < s.sino ? 'sino' : 'native')), rand);
  const used = new Set<number>();
  return order.map((t, i) => {
    let n = 0;
    do n = t * 10 + 1 + Math.floor(rand() * 9);
    while (n % 11 === 0 || used.has(n));
    used.add(n);
    return { n, form: forms[i], picks: picksFor(n, s.picks, s.sino > 0, rand) };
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
export const readStage = () => parseStage(readString(HEAR_NUMBER_KEY));
export const writeStage = (stage: number) => writeString(HEAR_NUMBER_KEY, JSON.stringify({ stage: clampStage(stage) }));
