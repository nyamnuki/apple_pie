import { describe, expect, it } from 'vitest';
import { MAX_COINS, MAX_STAGE, ROUNDS, coinRounds, fewest, judge, kindsOf, nextStage, parseStage, sumOf } from './coins';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('동전으로 딱 맞게', () => {
  it('단계마다 그 단계의 동전으로 만들 수 있는 서로 다른 값 다섯 개, 물건도 서로 다르다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 100; seed++) {
        const rounds = coinRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map((r) => r.price)).size).toBe(ROUNDS);
        expect(new Set(rounds.map((r) => r.item)).size).toBe(ROUNDS);
        for (const { price } of rounds) {
          const coins = fewest(price, kindsOf(stage));
          expect(sumOf(coins)).toBe(price);
          expect(coins.length).toBeGreaterThanOrEqual(2); // 동전 하나로 끝나지 않는다
          expect(coins.length).toBeLessThanOrEqual(MAX_COINS - 3); // 조금 돌아가도 넣을 자리가 남는다
        }
      }
  });

  it('높은 단계에서는 새 동전이 꼭 쓸모 있다: 앞 단계 동전만으로는 자리가 모자란 값이 있다', () => {
    for (let stage = 2; stage <= MAX_STAGE; stage++) {
      const prices = Array.from({ length: 50 }, (_, s) => coinRounds(stage, seeded(s + 1)).map((r) => r.price)).flat();
      expect(prices.some((p) => fewest(p, [10]).length > MAX_COINS)).toBe(true);
    }
  });

  it('어떤 동전으로 만들어도 합이 같으면 맞다', () => {
    expect(judge([50, 10], 60)).toBe('right');
    expect(judge([10, 10, 10, 10, 10, 10], 60)).toBe('right');
    expect(judge([50], 60)).toBe('under');
    expect(judge([50, 50], 60)).toBe('over');
    expect(judge([], 60)).toBe('under');
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 5)).toBe(1);
    expect(nextStage(2, 3)).toBe(2);
    expect(nextStage(1, 0)).toBe(0);
    expect(nextStage(MAX_STAGE, 5)).toBe(MAX_STAGE);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('{"stage":99}')).toBe(MAX_STAGE);
    expect(parseStage('[]')).toBe(0);
    expect(parseStage('엉터리')).toBe(0);
  });
});
