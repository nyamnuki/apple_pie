import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, frogRounds, nextStage, parseStage, roundId, signOf, valueOf } from './frog';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const many = (stage: number) => Array.from({ length: 150 }, (_, i) => frogRounds(stage, seeded(i + 1)));

describe('개구리 입은 어느 쪽?', () => {
  it('단계마다 정해진 크기의 수, 여섯 판이 서로 다르다', () => {
    const range = [
      [1, 9],
      [10, 30],
      [21, 99],
      [5, 18],
    ];
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (const rounds of many(stage)) {
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map(roundId)).size).toBe(ROUNDS);
        for (const r of rounds)
          for (const side of [r.a, r.b]) {
            expect(valueOf(side)).toBeGreaterThanOrEqual(range[stage][0]);
            expect(valueOf(side)).toBeLessThanOrEqual(range[stage][1]);
            expect(side.length).toBeLessThanOrEqual(stage === 3 ? 2 : 1);
            for (const n of side) expect(n).toBeGreaterThanOrEqual(1);
          }
        if (stage === 3) for (const r of rounds) expect(r.a.length + r.b.length).toBeGreaterThan(2); // 한쪽은 꼭 더하기
      }
  });

  it('세 답이 모두 나오고, 어느 하나만 눌러서는 반을 넘게 맞힐 수 없다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (const rounds of many(stage)) {
        const n = (s: string) => rounds.filter((r) => signOf(r) === s).length;
        expect(n('=')).toBeGreaterThanOrEqual(1);
        expect(n('=')).toBeLessThanOrEqual(2);
        for (const s of ['>', '<']) {
          expect(n(s)).toBeGreaterThanOrEqual(2);
          expect(n(s)).toBeLessThanOrEqual(3);
        }
      }
  });

  it('두 자리 수에서는 낱개만 보면 틀리는 짝이 두 번 넘게 나온다', () => {
    for (const stage of [1, 2])
      for (const rounds of many(stage)) {
        const fooled = rounds.filter((r) => {
          const [small, big] = [valueOf(r.a), valueOf(r.b)].sort((x, y) => x - y);
          return small % 10 > big % 10;
        });
        expect(fooled.length).toBeGreaterThanOrEqual(2);
      }
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 6)).toBe(1);
    expect(nextStage(1, 4)).toBe(1);
    expect(nextStage(1, 2)).toBe(0);
    expect(nextStage(MAX_STAGE, 6)).toBe(MAX_STAGE);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('엉터리')).toBe(0);
  });
});
