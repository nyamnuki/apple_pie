import { readString, writeString } from '../../services/storage/localStore';

// ===== 블록 더미 세기 =====
// 비스듬히 그린 블록 더미를 보고 모두 몇 개인지, 위에서 보면 어떤 모양인지 알아낸다.
//  - 앞으로 올수록 낮아지게 쌓는다: 자리마다 맨 윗면이 늘 보여서, 뒤에 숨은 블록도 앞뒤가 맞게 헤아릴 수 있다
//  - 보이는 블록만 세면 나오는 수를 보기에 넣는다. 숨은 블록을 떠올렸는지가 이 놀이의 알맹이다

export const CUBES_KEY = 'mathTown.cubes';
export const ROUNDS = 5;
export const MAX_STAGE = 2;

export type Pile = number[][]; // pile[x][y]: 그 자리에 쌓인 개수. x 는 오른쪽 아래로, y 는 왼쪽 아래로 다가온다
export type Base = string; // 위에서 본 모양: 자리마다 1(있음) 0(없음), x 줄마다 /
export interface CubeRound {
  ask: 'count' | 'top';
  pile: Pile;
  counts: number[]; // 'count' 의 보기 넷 (작은 수부터). 'top' 이면 빈 목록
  tops: Base[]; // 'top' 의 보기 셋. 'count' 이면 빈 목록
}

export const totalOf = (p: Pile) => p.flat().reduce((a, b) => a + b, 0);
const at = (p: Pile, x: number, y: number) => p[x]?.[y] ?? 0;
// 앞쪽 두 면이나 윗면이 조금이라도 보이는 블록의 수
export const seenOf = (p: Pile) => p.flatMap((col, x) => col.map((h, y) => Array.from({ length: h }, (_, z) => z === h - 1 || at(p, x + 1, y) <= z || at(p, x, y + 1) <= z).filter(Boolean).length)).reduce((a, b) => a + b, 0);
export const topOf = (p: Pile): Base => p.map((col) => col.map((h) => (h > 0 ? 1 : 0)).join('')).join('/');
export const roundId = (r: Pick<CubeRound, 'ask' | 'pile'>) => `${r.ask}:${r.pile.map((c) => c.join('')).join('/')}`;
// 비슷한 문제를 고를 때 쓰는 값 (bonus/missed.ts)
export const roundValue = (r: CubeRound) => totalOf(r.pile) + (r.ask === 'top' ? 100 : 0);

const between = (rand: () => number, lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const STAGES = [
  { size: 2, high: 2, min: 3, max: 7, hidden: 0, tops: 0 }, // 숨은 블록이 거의 없는 작은 더미
  { size: 3, high: 3, min: 7, max: 13, hidden: 1, tops: 0 },
  { size: 3, high: 3, min: 9, max: 18, hidden: 1, tops: 2 }, // 다섯 가운데 둘은 위에서 본 모양
];
const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

// 앞으로 올수록 낮아지는 더미 하나
export function makePile(size: number, high: number, rand: () => number): Pile {
  const p: Pile = [];
  for (let x = 0; x < size; x++) {
    p.push([]);
    for (let y = 0; y < size; y++) {
      const cap = Math.min(x > 0 ? p[x - 1][y] : high, y > 0 ? p[x][y - 1] : high);
      p[x].push(x + y === 0 ? between(rand, Math.max(1, high - 1), high) : between(rand, 0, cap));
    }
  }
  return p;
}

function countChoices(p: Pile, rand: () => number): number[] {
  const total = totalOf(p);
  const seen = seenOf(p);
  const picks = new Set([total]);
  if (seen !== total) picks.add(seen);
  // 맞는 수가 보기의 어느 자리에나 올 수 있게, 모자란 만큼 앞뒤 수로 채운다
  const near = shuffle([total - 3, total - 2, total - 1, total + 1, total + 2, total + 3].filter((n) => n > 0), rand);
  const above = between(rand, 0, seen === total ? 3 : 2); // 맞는 수보다 큰 보기의 수
  for (const n of near) if (picks.size < 4 && n > total && [...picks].filter((k) => k > total).length < above) picks.add(n);
  for (const n of near) if (picks.size < 4 && n < total) picks.add(n);
  for (const n of near) if (picks.size < 4) picks.add(n);
  return [...picks].sort((a, b) => a - b);
}

function topChoices(p: Pile, size: number, high: number, rand: () => number): Base[] {
  const picks = new Set<Base>([topOf(p)]);
  const n = p.flat().filter((h) => h > 0).length;
  for (let i = 0; i < 400 && picks.size < 3; i++) {
    const other = topOf(makePile(size, high, rand));
    // 칸 수가 비슷해야 그냥 보고 고를 수 없다 (100번 넘게 못 찾으면 아무 모양이나)
    if (i > 100 || Math.abs([...other].filter((c) => c === '1').length - n) <= 1) picks.add(other);
  }
  return shuffle([...picks], rand);
}

export function cubeRounds(stage: number, rand: () => number = Math.random): CubeRound[] {
  const st = STAGES[clampStage(stage)];
  const asks = shuffle<CubeRound['ask']>(Array.from({ length: ROUNDS }, (_, i) => (i < st.tops ? 'top' : 'count')), rand);
  const out: CubeRound[] = [];
  const seen = new Set<string>();
  while (out.length < ROUNDS) {
    const ask = asks[out.length];
    const pile = makePile(st.size, st.high, rand);
    const total = totalOf(pile);
    const id = topOf(pile) + pile.flat().join('');
    if (total < st.min || total > st.max || seen.has(id)) continue;
    if (ask === 'count' && total - seenOf(pile) < st.hidden) continue;
    if (ask === 'count' && out.length > 0 && out[out.length - 1].ask === 'count' && totalOf(out[out.length - 1].pile) === total) continue;
    // 위에서 본 모양은 꽉 찬 네모나 한 줄이 아닌 것만
    if (ask === 'top' && (pile.flat().filter((h) => h > 0).length < 4 || pile.flat().every((h) => h > 0))) continue;
    seen.add(id);
    out.push({ ask, pile, counts: ask === 'count' ? countChoices(pile, rand) : [], tops: ask === 'top' ? topChoices(pile, st.size, st.high, rand) : [] });
  }
  return out;
}

// ===== 그림 자리 =====
export const UNIT = 20; // 블록 한 변
const COS = Math.cos(Math.PI / 6);
export const spotOf = (x: number, y: number, z: number): [number, number] => [(x - y) * COS * UNIT, (x + y) * 0.5 * UNIT - z * UNIT];
export interface Cube {
  x: number;
  y: number;
  z: number;
  top: boolean; // 그 자리의 맨 위
}
// 뒤에서부터 그릴 차례
export const cubesOf = (p: Pile): Cube[] => p.flatMap((col, x) => col.flatMap((h, y) => Array.from({ length: h }, (_, z) => ({ x, y, z, top: z === h - 1 })))).sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.z - b.z);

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
export const readStage = () => parseStage(readString(CUBES_KEY));
export const writeStage = (stage: number) => writeString(CUBES_KEY, JSON.stringify({ stage: clampStage(stage) }));
