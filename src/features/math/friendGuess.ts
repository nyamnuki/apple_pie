import type { MathAnswer } from '../../types/math';

// ===== 상대 친구의 예상 =====
// 예상하기에서 그 마을 상대 친구도 몰래 하나 고른다. 확인하기에서 아이의 예상과 나란히 보여 주고 같이 확인한다.
// 친구는 자주 맞히지만 가끔 다르게 고른다 (다섯 판에 두 판쯤). 점수·이기고 지기는 없다.
// 같은 놀이·같은 판이면 언제나 같은 예상 (새로 고침해도 바뀌지 않게).

// 글자를 작은 수로 (판마다 고르는 기준)
export function seedNumber(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function friendGuess(choices: readonly MathAnswer[], answer: MathAnswer, seed: string): MathAnswer {
  const others = choices.filter((c) => c !== answer);
  const n = seedNumber(seed);
  if (others.length === 0 || n % 5 < 3) return answer;
  // 다르게 고를 때는 정답에 가장 가까운 수 (수가 아니면 차례대로 하나)
  if (typeof answer === 'number') {
    const nums = others.filter((c): c is number => typeof c === 'number');
    if (nums.length > 0) {
      const gap = Math.min(...nums.map((c) => Math.abs(c - answer)));
      const near = nums.filter((c) => Math.abs(c - answer) === gap);
      return near[Math.floor(n / 5) % near.length];
    }
  }
  return others[Math.floor(n / 5) % others.length];
}

export type FriendOutcome = 'bothRight' | 'friendRight' | 'youRight' | 'bothOff';

export function friendOutcome(mine: MathAnswer, friend: MathAnswer, answer: MathAnswer): FriendOutcome {
  if (mine === answer && friend === answer) return 'bothRight';
  if (friend === answer) return 'friendRight';
  if (mine === answer) return 'youRight';
  return 'bothOff';
}
