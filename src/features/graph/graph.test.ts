import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, SPOTS, TOP, answerOf, graphRounds, isPick, nextStage, numberChoices, parseStage, roundId, scatter, totalOf, wrongColumns } from './graph';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('과수원 그래프', () => {
  it('단계마다 서로 다른 그래프이고, 제일 많은 것과 적은 것은 하나뿐이다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 200; seed++) {
        const rounds = graphRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map(roundId)).size).toBe(ROUNDS);
        for (const r of rounds) {
          expect(new Set(r.counts).size).toBe(r.counts.length);
          expect(Math.max(...r.counts)).toBeLessThanOrEqual(stage === 0 ? 4 : TOP);
          expect(totalOf(r)).toBeLessThanOrEqual(SPOTS.columns * SPOTS.rows);
          expect(r.ask === 'gap').toBe(r.pair !== null);
          if (!isPick(r.ask)) {
            const choices = numberChoices(r, seeded(seed + 7));
            expect(choices).toContain(answerOf(r));
            expect(new Set(choices).size).toBe(3);
            expect(Math.min(...choices)).toBeGreaterThan(0);
          }
        }
      }
  });

  it('수를 고르는 물음은 늘 같은 자리를 눌러서는 맞힐 수 없다', () => {
    const rand = seeded(3);
    for (const stage of [1, 2]) {
      const at = [0, 0, 0];
      for (let i = 0; i < 1500; i++) for (const r of graphRounds(stage, rand)) if (!isPick(r.ask)) at[numberChoices(r, rand).indexOf(answerOf(r))] += 1;
      const all = at[0] + at[1] + at[2];
      for (const n of at) expect(n / all).toBeLessThan(0.42);
    }
  });

  it('답: 제일 많은 줄, 적은 줄, 모두, 두 줄의 차이', () => {
    const counts = [2, 5, 1, 4];
    expect(answerOf({ counts, ask: 'most', pair: null })).toBe(1);
    expect(answerOf({ counts, ask: 'least', pair: null })).toBe(2);
    expect(answerOf({ counts, ask: 'all', pair: null })).toBe(12);
    expect(answerOf({ counts, ask: 'gap', pair: [0, 3] })).toBe(2);
    expect(wrongColumns([2, 4, 1, 4], { counts, ask: 'all', pair: null })).toEqual([1]);
  });

  it('섞인 그림은 센 수만큼, 자리가 겹치지 않는다', () => {
    for (let seed = 1; seed < 50; seed++)
      for (const r of graphRounds(2, seeded(seed))) {
        const items = scatter(r, seeded(seed));
        r.counts.forEach((n, kind) => expect(items.filter((i) => i.kind === kind)).toHaveLength(n));
        expect(new Set(items.map((i) => i.spot)).size).toBe(items.length);
      }
  });

  it('잘하면 다음 단계, 하나도 못 맞히면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(1);
    expect(nextStage(1, 0)).toBe(0);
    expect(nextStage(2, 4)).toBe(2);
    expect(parseStage('{"stage":1}')).toBe(1);
    expect(parseStage('엉터리')).toBe(0);
  });
});
