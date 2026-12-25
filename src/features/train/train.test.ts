import { describe, expect, it } from 'vitest';
import { CARS, MAX_STAGE, ROUNDS, answer, nextStage, parseStage, stepOf, trainRounds } from './train';

const many = (stage: number) => Array.from({ length: 200 }, () => trainRounds(stage)).flat();

describe('사과 기차', () => {
  it('칸마다 똑같이 커지거나 작아지고, 수는 1부터 100 안이다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        expect(r.cars).toHaveLength(CARS);
        r.cars.forEach((n, i) => i > 0 && expect(n - r.cars[i - 1]).toBe(stepOf(r)));
        expect(Math.min(...r.cars)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...r.cars)).toBeLessThanOrEqual(100);
      }
  });
  it('보기는 서로 다른 수 넷이고 맞는 수만 기차에 있는 수다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        expect(new Set(r.picks).size).toBe(4);
        expect([...r.picks].sort((a, b) => a - b)).toEqual(r.picks);
        expect(r.picks.filter((n) => r.cars.includes(n))).toEqual([answer(r)]);
        expect(Math.min(...r.picks)).toBeGreaterThanOrEqual(0);
      }
  });
  it('처음 단계는 앞의 두 칸이, 다음 단계는 첫 칸이 늘 보인다. 마지막 단계는 작아지는 기차도 나온다', () => {
    expect(Math.min(...many(0).map((r) => r.blank))).toBe(2);
    expect(Math.min(...many(1).map((r) => r.blank))).toBe(1);
    expect(Math.min(...many(2).map((r) => r.blank))).toBe(0);
    expect(many(2).some((r) => stepOf(r) < 0)).toBe(true);
  });
  it('다섯 판이 모두 다르고 규칙이 판마다 바뀐다. 한 자리만 골라서는 맞지 않는다', () => {
    for (const stage of [0, 1, 2]) {
      for (let k = 0; k < 100; k++) {
        const list = trainRounds(stage);
        expect(new Set(list.map((r) => r.cars.join())).size).toBe(ROUNDS);
        list.forEach((r, i) => i > 0 && expect(stepOf(r)).not.toBe(stepOf(list[i - 1])));
      }
      const all = many(stage);
      const at = [0, 0, 0, 0];
      for (const r of all) at[r.picks.indexOf(answer(r))]++;
      for (const n of at) expect(n / all.length).toBeLessThan(0.45);
    }
  });
  it('잘하면 한 단계 위로, 어려우면 한 단계 아래로. 저장 칸이 깨져도 처음 단계', () => {
    expect([nextStage(0, 5), nextStage(MAX_STAGE, 5), nextStage(1, 1), nextStage(0, 0), nextStage(1, 3)]).toEqual([1, MAX_STAGE, 0, 0, 1]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
