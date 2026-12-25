import { describe, expect, it } from 'vitest';
import { KINDS, LEFT, MAX_STAGE, ROUNDS, SPAN, nextStage, orderOf, parseStage, roundValue, seesaws, sizeRounds } from './sizes';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('크기대로 차례차례', () => {
  it('단계마다 다섯 가지를 모두 견주고, 셋의 크기는 늘 다르며 그림 칸 안에 들어간다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 200; seed++) {
        const rounds = sizeRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map((r) => r.kind)).size).toBe(KINDS.length);
        for (const r of rounds) {
          expect(new Set(r.items.map((i) => i.size)).size).toBe(3);
          for (const i of r.items) {
            if (r.kind === 'length' && i.y === 0) expect(i.x + i.size).toBeLessThanOrEqual(LEFT + SPAN);
            if (r.kind === 'height') expect(i.size + i.y).toBeLessThanOrEqual(128);
            if (r.kind === 'water') expect(Math.max(i.x, i.y)).toBeLessThanOrEqual(94);
            if (r.kind === 'area') expect(Math.max(i.x, i.y)).toBeLessThanOrEqual(6);
          }
        }
      }
  });

  it('둘째 단계부터는 겉보기로 고르면 속는 것이 있다', () => {
    const top = (list: number[]) => list.indexOf(Math.max(...list));
    for (let seed = 1; seed < 100; seed++)
      for (const r of sizeRounds(1, seeded(seed))) {
        const best = top(r.items.map((i) => i.size));
        if (r.kind === 'length') expect(top(r.items.map((i) => i.x + i.size))).not.toBe(best);
        if (r.kind === 'height') expect(top(r.items.map((i) => i.y + i.size))).not.toBe(best);
        if (r.kind === 'weight') expect(top(r.items.map((i) => i.x))).not.toBe(best);
      }
  });

  it('시소 두 개만 보고 셋의 차례를 알 수 있고, 무거운 쪽이 한쪽으로 몰리지 않는다', () => {
    let left = 0;
    let all = 0;
    for (let seed = 1; seed < 200; seed++) {
      const r = sizeRounds(2, seeded(seed)).find((x) => x.kind === 'weight')!;
      const [heavy, middle, light] = orderOf(r);
      const pairs = seesaws(r);
      expect(pairs.map((p) => [...p].sort().join()).sort()).toEqual([[heavy, middle].sort().join(), [middle, light].sort().join()].sort());
      expect(r.from).toBe('big');
      for (const [a, b] of pairs) {
        all++;
        if (r.items[a].size > r.items[b].size) left++;
      }
    }
    expect(left / all).toBeGreaterThan(0.3);
    expect(left / all).toBeLessThan(0.7);
  });

  it('누르는 차례와 문제 번호', () => {
    const items = [5, 9, 2].map((size) => ({ size, x: 0, y: 0 }));
    expect(orderOf({ kind: 'length', from: 'big', items })).toEqual([1, 0, 2]);
    expect(orderOf({ kind: 'length', from: 'small', items })).toEqual([2, 0, 1]);
    expect(roundValue({ kind: 'length', from: 'big', items })).not.toBe(roundValue({ kind: 'length', from: 'small', items }));
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 4)).toBe(1);
    expect(nextStage(1, 2)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('엉터리')).toBe(0);
  });
});
