import { describe, expect, it } from 'vitest';
import { MAX_BACK, withMissed } from './missed';
import { balanceRounds } from '../balance/balance';
import { boardRounds } from '../numberBoard/numberBoard';
import { pondRounds } from '../evenPonds/evenPonds';
import { basketRounds } from '../fillBaskets/fillBaskets';
import { quickRounds } from '../quick/quick';
import { starTargets } from '../starLine/starLine';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function check<T>(make: (rand: () => number) => T[], value: (x: T) => number) {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = seeded(seed);
    const before = make(rand);
    const missed = before.slice(0, 1 + (seed % 4));
    const out = withMissed(make(rand), missed, value, rand);
    const back = missed.slice(0, MAX_BACK);
    expect(out).toHaveLength(5);
    for (const m of back) expect(out).toContainEqual(m);
    expect(back).not.toContainEqual(out[0]);
    expect(new Set(out.map((x) => JSON.stringify(x))).size).toBe(5);
  }
}

describe('틀린 문제 다시', () => {
  it('틀린 문제가 없으면 새 문제 그대로', () => {
    expect(withMissed([3, 1, 2], [], (x) => x)).toEqual([3, 1, 2]);
  });
  it('두 개까지만 섞고, 답이 가장 가까운 새 문제와 바꾼다', () => {
    const out = withMissed([1, 3, 6, 8, 9], [4, 7, 2], (x) => x, seeded(7));
    expect([...out].sort()).toEqual([1, 4, 7, 8, 9]);
  });
  it('다섯 놀이 모두: 5판 그대로이고, 겹치지 않고, 첫 판에는 나오지 않는다', () => {
    check((r) => starTargets(1, 'normal', r), (n) => n);
    check((r) => balanceRounds(1, r), (x) => x.answer);
    check((r) => boardRounds(1, 'normal', r), (x) => x.cells[x.target]);
    check((r) => pondRounds(1, r), (x) => x.left + x.right);
    check((r) => basketRounds(1, r), (x) => x.groups * x.size);
  });
  it('반짝 세기는 새 문제끼리 같을 수 있어, 틀린 문제가 들어 있고 5판인지만 본다', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rand = seeded(seed);
      const missed = quickRounds(0, rand).slice(2, 4);
      const out = withMissed(quickRounds(0, rand), missed, (x) => x.n, rand);
      expect(out).toHaveLength(5);
      for (const m of missed) expect(out).toContainEqual(m);
    }
  });
});
