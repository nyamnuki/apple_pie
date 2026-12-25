import { readString, writeString } from '../../services/storage/localStore';

// ===== 짝 찾아 10 만들기 =====
// 펼쳐 놓은 수 카드에서 더하면 10이 되는 두 장을 찾는다. 1학년 '10 모으기와 가르기'를 여러 번 만나
// 7과 3, 6과 4 를 세지 않고 떠올리게 하는 놀이다 (수업 '10 만들기'의 10칸 상자를 그대로 이어 쓴다).
//  - 한 번에 3판. 점수·시간 제한·벌칙 없음. 카드는 처음부터 보인다 (외우기 놀이가 아니다)
//  - 카드 하나를 고르면 10칸 상자에 그만큼 채워지고, 빈칸 수가 곧 찾을 수다
//  - 틀리면 두 수를 상자에 담아 보여 준다 (모자람 / 넘침). 고른 첫 카드는 그대로. 두 번 틀리면 짝 카드에 별
//  - 단계 3 은 7 + 3 = 10 을 70 + 30 = 100 으로 잇는다: 같은 상자에서 점 하나가 10이 된다 (100까지의 수를 배운 바로 다음 마을이라)
//  - 단계 0~3 은 따로 된 칸(mathTown.tenPairs)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const TEN = 10;
export const BOARDS = 3;
export const MAX_STAGE = 3;
export const TEN_PAIRS_KEY = 'mathTown.tenPairs';

// 단계마다 판별 짝의 수. 단계 0 은 카드에도 점이 있고, 단계 2 는 상자를 가려 머릿속으로 먼저 생각한다. 단계 3 은 몇십끼리
const PLAN: readonly (readonly number[])[] = [
  [2, 3, 3],
  [3, 3, 4],
  [3, 4, 4],
  [3, 3, 4],
];
export const cardDots = (stage: number) => stage === 0;
export const boxHidden = (stage: number) => stage === 2;
export const unitOf = (stage: number) => (stage >= 3 ? 10 : 1); // 점 하나가 나타내는 수. 카드의 n 은 늘 점의 수(1~9)다

export interface TenCard {
  id: number;
  n: number;
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 한 판: 서로 다른 짝 pairs 개 (1+9, 2+8, 3+7, 4+6, 5+5). 짝이 서로 다르므로 카드마다 맞는 상대는 하나뿐이다
export function tenBoards(stage: number, rand: () => number = Math.random): TenCard[][] {
  let before: number[] = []; // 앞 판에 나온 짝은 뒤로 미뤄, 3판 동안 여러 짝을 골고루 만난다
  return PLAN[clampStage(stage)].map((pairs) => {
    const small = shuffled([1, 2, 3, 4, 5], rand);
    const picked = [...small.filter((n) => !before.includes(n)), ...small.filter((n) => before.includes(n))].slice(0, pairs);
    before = picked;
    return shuffled(
      picked.flatMap((n) => [n, TEN - n]),
      rand,
    ).map((n, id) => ({ id, n }));
  });
}

// ----- 한 판의 진행 -----
export interface TenResult {
  a: number; // 먼저 고른 카드의 수
  b: number;
  kind: 'ten' | 'few' | 'many';
}
export interface TenState {
  first: number | null; // 고른 첫 카드 (id)
  matched: readonly number[]; // 짝을 찾은 카드 (id)
  result: TenResult | null; // 방금 더해 본 두 수 (다음 카드를 고를 때까지 상자에 보여 준다)
  tries: number; // 지금 첫 카드로 틀린 횟수
  misses: number; // 이 판에서 틀린 횟수 (짝 카드 힌트도 하나로 센다)
  help: number | null; // 힌트 단추로 별을 붙인 카드 (id)
}

export const freshBoard: TenState = { first: null, matched: [], result: null, tries: 0, misses: 0, help: null };

export function tapCard(state: TenState, board: readonly TenCard[], id: number): TenState {
  const card = board.find((c) => c.id === id);
  if (!card || state.matched.includes(id)) return state;
  if (state.first === null) return { ...state, first: id, result: null, tries: 0, help: null };
  // 고른 카드를 한 번 더 누르면 내려놓는다 (다른 카드부터 하고 싶을 때)
  if (state.first === id) return { ...state, first: null, result: null, tries: 0, help: null };
  const a = board.find((c) => c.id === state.first)!.n;
  const sum = a + card.n;
  if (sum === TEN) return { ...state, first: null, matched: [...state.matched, state.first, id], result: { a, b: card.n, kind: 'ten' }, tries: 0, help: null };
  return { ...state, result: { a, b: card.n, kind: sum < TEN ? 'few' : 'many' }, tries: state.tries + 1, misses: state.misses + 1 };
}

export const boardDone = (state: TenState, board: readonly TenCard[]) => state.matched.length === board.length;

function partnerOf(state: TenState, board: readonly TenCard[]): number | null {
  if (state.first === null) return null;
  const a = board.find((c) => c.id === state.first)!.n;
  return board.find((c) => c.id !== state.first && !state.matched.includes(c.id) && c.n === TEN - a)?.id ?? null;
}

// 별을 붙여 줄 카드: 힌트 단추로 청한 카드, 또는 같은 카드로 두 번 틀렸을 때의 짝 카드
export const hintCard = (state: TenState, board: readonly TenCard[]): number | null => state.help ?? (state.tries >= 2 ? partnerOf(state, board) : null);

// 힌트 단추: 아직 안 골랐으면 먼저 눌러 볼 카드 하나, 골랐으면 그 짝 카드에 별
export function askHint(state: TenState, board: readonly TenCard[]): TenState {
  if (boardDone(state, board) || hintCard(state, board) !== null) return state;
  if (state.first === null) return { ...state, result: null, help: board.find((c) => !state.matched.includes(c.id))!.id };
  return { ...state, help: partnerOf(state, board), misses: state.misses + 1 };
}

// ----- 단계 -----
export const pairsIn = (stage: number) => PLAN[clampStage(stage)].reduce((n, p) => n + p, 0);

// 한 번쯤 틀려도 잘한 것으로 보고 한 단계 위, 짝의 절반 넘게 틀렸으면 한 단계 아래
export function nextStage(stage: number, misses: number): number {
  if (misses <= 1) return clampStage(stage + 1);
  if (misses > pairsIn(stage) / 2) return clampStage(stage - 1);
  return clampStage(stage);
}

export function parseStage(text: string | null): number {
  if (!text) return 0;
  try {
    const s = (JSON.parse(text) as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s) : 0;
  } catch {
    return 0;
  }
}

export const readStage = () => parseStage(readString(TEN_PAIRS_KEY));
export const writeStage = (stage: number) => writeString(TEN_PAIRS_KEY, JSON.stringify({ stage: clampStage(stage) }));
