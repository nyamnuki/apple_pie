import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, answerOf, coverRounds, nextStage, parseStage } from './cover';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('바구니 속 도토리', () => {
  it('단계마다 정해진 수를 가르고, 두 부분은 1부터 10까지, 보기는 서로 다른 네 개', () => {
    const range = [
      [5, 7],
      [7, 10],
      [11, 18],
    ];
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 200; seed++) {
        const rounds = coverRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map((r) => `${r.total}-${r.shown}`)).size).toBe(ROUNDS);
        rounds.forEach((r, i) => {
          expect(r.total).toBeGreaterThanOrEqual(range[stage][0]);
          expect(r.total).toBeLessThanOrEqual(range[stage][1]);
          for (const part of [r.shown, answerOf(r)]) {
            expect(part).toBeGreaterThanOrEqual(1);
            expect(part).toBeLessThanOrEqual(10);
          }
          expect(new Set(r.choices).size).toBe(4);
          expect([...r.choices].sort((a, b) => a - b)).toEqual(r.choices);
          expect(r.choices).toContain(answerOf(r));
          expect(Math.min(...r.choices)).toBeGreaterThanOrEqual(1);
          if (i > 0) expect(answerOf(r)).not.toBe(answerOf(rounds[i - 1]));
        });
      }
  });

  it('보기에서 정답의 자리가 골고루: 자리만 보고 고를 수 없다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++) {
      const at = [0, 0, 0, 0];
      let all = 0;
      for (let seed = 1; seed < 400; seed++)
        for (const r of coverRounds(stage, seeded(seed))) {
          at[r.choices.indexOf(answerOf(r))] += 1;
          all += 1;
        }
      for (const n of at) {
        expect(n / all, `단계 ${stage} ${at}`).toBeGreaterThan(0.07);
        expect(n / all, `단계 ${stage} ${at}`).toBeLessThan(0.45);
      }
    }
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 5)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(nextStage(MAX_STAGE, 5)).toBe(MAX_STAGE);
    expect(parseStage('{"stage":1}')).toBe(1);
    expect(parseStage('{"stage":"x"}')).toBe(0);
    expect(parseStage('엉터리')).toBe(0);
  });
});
