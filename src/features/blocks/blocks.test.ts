import { describe, expect, it } from 'vitest';
import { MAX_STAGE, MOST, ROUNDS, addOne, answerOf, blockRounds, canAdd, judge, nextStage, onesOf, parseStage, regroups, takeOne, tensOf, trayOf, valueOf } from './blocks';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('막대로 더하고 빼기', () => {
  it('앞 세 단계는 받아올림과 받아내림이 없고, 답은 서로 다르며 막대와 낱개로 놓을 수 있다', () => {
    for (let stage = 0; stage <= 2; stage++)
      for (let seed = 1; seed < 300; seed++) {
        const rounds = blockRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map(answerOf)).size).toBe(ROUNDS);
        for (const r of rounds) {
          const n = answerOf(r);
          expect(n).toBeGreaterThanOrEqual(10);
          expect(tensOf(n)).toBeLessThanOrEqual(MOST);
          expect(n).toBeLessThan(100);
          if (r.op === '+') expect(onesOf(r.a) + onesOf(r.b)).toBeLessThan(10);
          else expect(onesOf(r.a)).toBeGreaterThanOrEqual(onesOf(r.b));
        }
        expect(rounds.filter((r) => r.op === '-')).toHaveLength(stage === 2 ? 4 : 0);
      }
  });

  it('뒤 두 단계는 낱개를 막대로 바꾸거나 막대를 풀어야 하고, 답은 막대와 낱개로 놓을 수 있다', () => {
    for (const stage of [3, 4])
      for (let seed = 1; seed < 300; seed++) {
        const rounds = blockRounds(stage, seeded(seed));
        expect(new Set(rounds.map(answerOf)).size).toBe(ROUNDS);
        for (const r of rounds) {
          expect(regroups(r)).toBe(true);
          expect(Math.max(r.a, answerOf(r))).toBeLessThan(100);
          expect(answerOf(r)).toBeGreaterThanOrEqual(10);
          expect(r.b).toBeGreaterThan(0);
        }
        expect(rounds.filter((r) => r.op === '-')).toHaveLength(stage === 4 ? 4 : 0);
      }
    expect(MAX_STAGE).toBe(4);
  });

  it('낱개 열 개째는 막대 하나가 되고, 빼면 다시 낱개 아홉 개', () => {
    expect(addOne({ tens: 3, ones: 9 }, 'ones')).toEqual({ tens: 4, ones: 0 });
    expect(takeOne({ tens: 4, ones: 0 }, 'ones')).toEqual({ tens: 3, ones: 9 });
    expect(addOne({ tens: 9, ones: 9 }, 'ones')).toEqual({ tens: 9, ones: 9 });
    expect([canAdd({ tens: 9, ones: 3 }, 'tens'), canAdd({ tens: 9, ones: 3 }, 'ones'), canAdd({ tens: 9, ones: 9 }, 'ones')]).toEqual([false, true, false]);
    let t = { tens: 0, ones: 0 };
    for (let i = 0; i < 42; i++) t = addOne(t, 'ones');
    expect(t).toEqual(trayOf(42));
  });

  it('막대와 낱개 가운데 어느 쪽이 다른지 안다', () => {
    const r = { a: 23, b: 14, op: '+' } as const;
    expect(judge(trayOf(37), r)).toBe('right');
    expect(judge({ tens: 2, ones: 7 }, r)).toBe('tens');
    expect(judge({ tens: 3, ones: 6 }, r)).toBe('ones');
    expect(judge(trayOf(22), { a: 37, b: 15, op: '-' })).toBe('right');
    expect(valueOf({ tens: 4, ones: 5 })).toBe(45);
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 5)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 0)).toBe(0);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('엉터리')).toBe(0);
  });
});
