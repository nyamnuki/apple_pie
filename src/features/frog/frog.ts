import { readString, writeString } from '../../services/storage/localStore';

// ===== 개구리 입은 어느 쪽? (두 수의 크기를 >, =, < 로 나타내기) =====
// 개구리는 더 큰 수 쪽으로 입을 벌린다. 벌린 입이 그대로 부등호가 된다. 두 수가 같으면 입을 다문다(=).
// 앱에는 물건의 많고 적음을 비교하는 놀이만 있었고, 수를 보고 부등호를 넣는 놀이는 없었다.
//  - 한 번에 6판. 점수·시간 제한·벌칙 없음
//  - 힌트를 보거나 틀리면 두 수만큼의 그림(긴 막대는 10개)을 보여 준다. 단계 0 은 처음부터 보인다
//  - 두 번 틀리면 답이 하나만 남으므로 같이 찾는다
//  - 단계 0~3 은 따로 된 칸(mathTown.frog)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 6;
export const MAX_STAGE = 3;
export const FROG_KEY = 'mathTown.frog';

export type Sign = '>' | '=' | '<';
export const SIGNS: Sign[] = ['>', '=', '<'];
// 한쪽: 수 하나 [7] 또는 더하기 [3, 4]
export type Side = [number] | [number, number];
export interface FrogRound {
  a: Side;
  b: Side;
}
export const valueOf = (s: Side) => s[0] + (s[1] ?? 0);
export const signOf = (r: FrogRound): Sign => (valueOf(r.a) > valueOf(r.b) ? '>' : valueOf(r.a) < valueOf(r.b) ? '<' : '=');
export const sideText = (s: Side, num: (n: number) => string = String) => s.map((n) => num(n)).join(' + ');
export const roundId = (r: FrogRound) => `${sideText(r.a)}:${sideText(r.b)}`;

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
const between = (rand: () => number, min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

// 두 수 (작은 수, 큰 수). trap: 낱개만 보면 거꾸로 답하게 되는 짝 (29와 31, 47과 74)
function unequal(stage: number, trap: boolean, rand: () => number): [number, number] {
  if (stage === 0) {
    const small = between(rand, 1, 8);
    return [small, between(rand, small + 1, Math.min(9, small + 3))];
  }
  const [low, high] = stage === 1 ? [10, 30] : [21, 99];
  for (;;) {
    const x = between(rand, low, high);
    const y = trap && stage === 2 && rand() < 0.4 ? (x % 10) * 10 + Math.floor(x / 10) : between(rand, low, Math.min(high, x + 12));
    const [small, big] = x < y ? [x, y] : [y, x];
    if (small === big || small < low || big > high || (stage === 1 && big - small > 11)) continue;
    const fooled = small % 10 > big % 10; // 낱개는 작은 수 쪽이 더 많다
    if (fooled === trap) return [small, big];
  }
}
// 값을 더하기로 (두 수 모두 1~9)
const split = (n: number, rand: () => number): Side => {
  const x = between(rand, Math.max(1, n - 9), Math.min(9, n - 1));
  return [x, n - x];
};

export function frogRounds(stage: number, rand: () => number = Math.random): FrogRound[] {
  const s = clampStage(stage);
  // 같은 짝은 한두 번. 나머지는 왼쪽이 큰 것과 오른쪽이 큰 것이 거의 반반
  const same = between(rand, 1, 2);
  const turn = between(rand, 0, 1); // 남는 하나가 늘 '왼쪽이 커요'로 가지 않게
  const kinds: Sign[] = [...Array<Sign>(same).fill('='), ...Array.from({ length: ROUNDS - same }, (_, i): Sign => ((i + turn) % 2 ? '>' : '<'))];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const rounds: FrogRound[] = [];
  const seen = new Set<string>();
  let traps = 0;
  for (const kind of kinds) {
    for (;;) {
      let round: FrogRound;
      if (s === 3) {
        // 더하기와 수, 또는 더하기와 더하기. 차이는 1~3
        const x = between(rand, 5, 15);
        const y = kind === '=' ? x : x + between(rand, 1, 3);
        const [va, vb] = kind === '>' ? [y, x] : [x, y];
        const sums = rand() < 0.5 ? [true, true] : rand() < 0.5 ? [true, false] : [false, true];
        round = { a: sums[0] ? split(va, rand) : [va], b: sums[1] ? split(vb, rand) : [vb] };
        if (sideText(round.a) === sideText(round.b)) continue; // 같은 식끼리는 셀 것이 없다
      } else if (kind === '=') {
        const n = s === 0 ? between(rand, 2, 9) : s === 1 ? between(rand, 10, 30) : between(rand, 21, 99);
        round = { a: [n], b: [n] };
      } else {
        const [small, big] = unequal(s, s > 0 && traps < 2, rand);
        round = kind === '>' ? { a: [big], b: [small] } : { a: [small], b: [big] };
      }
      const id = [valueOf(round.a), valueOf(round.b)].sort((p, q) => p - q).join('-');
      if (seen.has(id)) continue;
      seen.add(id);
      if (kind !== '=') traps += 1;
      rounds.push(round);
      break;
    }
  }
  return rounds;
}

export function nextStage(stage: number, firstTries: number): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1);
  if (firstTries <= 2) return clampStage(stage - 1);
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
export const readStage = () => parseStage(readString(FROG_KEY));
export const writeStage = (stage: number) => writeString(FROG_KEY, JSON.stringify({ stage: clampStage(stage) }));
