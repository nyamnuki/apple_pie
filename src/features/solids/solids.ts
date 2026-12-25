import { readString, writeString } from '../../services/storage/localStore';

// ===== 데굴데굴 모양 =====
// 둘레의 물건에서 공·상자·둥근기둥 모양을 찾는다. 1학년 '여러 가지 모양'인데, 앱에는 납작한 모양(동그라미·세모·네모)만 있었다.
//  - find: 여러 물건에서 그 모양을 모두 찾기 / like: 보여 준 물건과 같은 모양 고르기
//  - roll: 비탈에 놓으면 어떻게 되는지 떠올려 고르기 (고른 것을 비탈에 놓아 본다)
//  - part: 구멍으로 조금 보이는 곳만 보고 모양 알아내기
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 두 번 틀리면 같이 찾는다

export const SOLIDS_KEY = 'mathTown.solids';
export const ROUNDS = 5;
export const MAX_STAGE = 2;

export const SHAPES = ['ball', 'box', 'can'] as const;
export type Solid = (typeof SHAPES)[number];
export const THINGS = {
  beachBall: 'ball',
  marble: 'ball',
  melon: 'ball',
  orange: 'ball',
  gift: 'box',
  dice: 'box',
  crate: 'box',
  book: 'box',
  tin: 'can',
  drum: 'can',
  paper: 'can',
  log: 'can',
} as const satisfies Record<string, Solid>;
export type ThingId = keyof typeof THINGS;
const ALL = Object.keys(THINGS) as ThingId[];
export const VIEWS = 3; // 구멍으로 보이는 곳이 모양마다 세 가지

export type Ask = 'find' | 'like' | 'roll' | 'part';
export interface SolidRound {
  ask: Ask;
  solid: Solid; // 찾을 모양
  show: ThingId; // like: 보여 주는 물건 (다른 문제에서는 쓰지 않는다)
  things: ThingId[]; // find: 펼쳐 놓은 물건, like·roll: 보기 셋
  shapes: Solid[]; // part: 보기 셋의 차례
  view: number; // part: 구멍으로 보이는 곳
}

export const isRight = (r: SolidRound, id: ThingId) => THINGS[id] === r.solid;
export const rightThings = (r: SolidRound) => r.things.filter((id) => isRight(r, id));
export const roundId = (r: SolidRound) => `${r.ask}:${r.solid}`;
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: SolidRound) => ['find', 'like', 'roll', 'part'].indexOf(r.ask) * 10 + SHAPES.indexOf(r.solid);

const between = (rand: () => number, lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const PLAN: readonly { asks: readonly Ask[]; spread: number }[] = [
  { asks: ['find', 'like', 'find', 'like', 'find'], spread: 6 },
  { asks: ['like', 'roll', 'find', 'roll', 'part'], spread: 8 },
  { asks: ['roll', 'part', 'part', 'roll', 'part'], spread: 8 },
];
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

const of = (solid: Solid) => ALL.filter((id) => THINGS[id] === solid);

function makeRound(ask: Ask, solid: Solid, spread: number, rand: () => number): SolidRound {
  const others = SHAPES.filter((s) => s !== solid);
  const show = shuffle(of(solid), rand)[0];
  const base = { ask, solid, show, things: [] as ThingId[], shapes: [] as Solid[], view: 0 };
  if (ask === 'part') return { ...base, shapes: shuffle(SHAPES, rand), view: between(rand, 0, VIEWS - 1) };
  if (ask === 'find') {
    const right = shuffle(of(solid), rand).slice(0, between(rand, 2, spread === 6 ? 3 : 4));
    // 다른 두 모양도 하나씩은 섞이게
    const [a, b] = others.map((s) => shuffle(of(s), rand));
    const rest = [a[0], b[0], ...shuffle([...a.slice(1), ...b.slice(1)], rand)].slice(0, spread - right.length);
    return { ...base, things: shuffle([...right, ...rest], rand) };
  }
  // 보기 셋: 모양마다 하나씩. 보여 준 물건은 넣지 않는다
  const pick = (s: Solid) => shuffle(of(s).filter((id) => ask !== 'like' || id !== show), rand)[0];
  return { ...base, things: shuffle(SHAPES.map(pick), rand) };
}

export function solidRounds(stage: number, rand: () => number = Math.random): SolidRound[] {
  const { asks, spread } = PLAN[clampStage(stage)];
  for (;;) {
    // 같은 종류의 문제에서는 찾는 모양이 겹치지 않고, 바로 앞 문제와도 다르게
    const bag: Record<Ask, Solid[]> = { find: shuffle(SHAPES, rand), like: shuffle(SHAPES, rand), roll: shuffle(SHAPES, rand), part: shuffle(SHAPES, rand) };
    const solids = asks.map((ask) => bag[ask].pop() as Solid);
    if (solids.some((s, i) => i > 0 && s === solids[i - 1])) continue;
    return asks.map((ask, i) => makeRound(ask, solids[i], spread, rand));
  }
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
export const readStage = () => parseStage(readString(SOLIDS_KEY));
export const writeStage = (stage: number) => writeString(SOLIDS_KEY, JSON.stringify({ stage: clampStage(stage) }));
