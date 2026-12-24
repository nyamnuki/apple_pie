import { describe, expect, it } from 'vitest';
import { ROUNDS, STAGES, judge, nextStage, parseStage, starTargets, ticks, topStage } from './starLine';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('별 걸기', () => {
  it('단계마다 5판, 서로 다른 수이고 양 끝과 가운데는 나오지 않는다', () => {
    for (let stage = 0; stage < STAGES.length; stage++)
      for (let seed = 1; seed <= 200; seed++) {
        const { max } = STAGES[stage];
        const ns = starTargets(stage, 'hard', seeded(seed));
        expect(ns).toHaveLength(ROUNDS);
        expect(new Set(ns).size).toBe(ROUNDS);
        for (const n of ns) {
          expect(Number.isInteger(n)).toBe(true);
          expect(n).toBeGreaterThan(0);
          expect(n).toBeLessThan(max);
          expect(n).not.toBe(max / 2);
        }
        // 줄의 왼쪽과 오른쪽이 모두 나온다
        expect(ns.some((n) => n < max / 2)).toBe(true);
        expect(ns.some((n) => n > max / 2)).toBe(true);
      }
  });

  it('보통에서는 20까지만, 어려움에서만 50까지', () => {
    expect(STAGES[topStage('normal')].max).toBe(20);
    expect(STAGES[topStage('hard')].max).toBe(50);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => Math.max(...starTargets(99, 'normal', seeded(i + 1)))))).toBeLessThan(20);
  });

  it('가까우면 맞은 것, 멀면 어느 쪽인지', () => {
    expect(judge(0.7, 7, 10)).toBe('exact');
    expect(judge(0.76, 7, 10)).toBe('near');
    expect(judge(0.6, 7, 10)).toBe('moreRight'); // 6 자리에 걸면 옆 수
    expect(judge(0.8, 7, 10)).toBe('moreLeft');
  });

  it('눈금은 0부터 끝까지, 숫자는 너무 많지 않게', () => {
    for (const { max } of STAGES) {
      const all = ticks(max);
      expect(all[0]).toEqual({ n: 0, label: true });
      expect(all[all.length - 1]).toEqual({ n: max, label: true });
      expect(all.filter((x) => x.label).length).toBeLessThanOrEqual(11);
    }
  });

  it('4판 넘게 한 번에 걸면 오르고, 1판 이하면 내려간다', () => {
    expect(nextStage(0, 5)).toBe(1);
    expect(nextStage(0, 4)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(nextStage(0, 0)).toBe(0);
    expect(nextStage(topStage('normal'), 5)).toBe(topStage('normal'));
    expect(nextStage(topStage('normal'), 5, 'hard')).toBe(topStage('hard'));
  });

  it('기억한 단계를 읽을 때 망가진 값은 0, 보통으로 돌아오면 20까지 단계로', () => {
    expect(parseStage(null)).toBe(0);
    expect(parseStage('null')).toBe(0);
    expect(parseStage('{"stage":"x"}')).toBe(0);
    expect(parseStage('oops')).toBe(0);
    expect(parseStage('{"stage":4}', 'hard')).toBe(4);
    expect(parseStage('{"stage":4}', 'normal')).toBe(3);
  });
});
