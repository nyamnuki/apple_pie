import { describe, expect, it } from 'vitest';
import { LAST, MAX_STAGE, ROUNDS, answer, hopsFrom, nextStage, parseStage, rulerRounds } from './ruler';

const many = (stage: number) => Array.from({ length: 200 }, () => rulerRounds(stage)).flat();

describe('자로 길이 재기', () => {
  it('보기는 서로 다른 수 넷이고 맞는 수가 하나 들어 있다. 물건은 자 안에 있다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        expect(new Set(r.picks).size).toBe(4);
        expect(r.picks).toContain(answer(r));
        expect([...r.picks].sort((a, b) => a - b)).toEqual(r.picks);
        expect(Math.min(...r.picks)).toBeGreaterThanOrEqual(1);
        expect(r.start + r.len).toBeLessThanOrEqual(LAST);
        expect(answer(r)).toBeGreaterThan(0);
        expect(hopsFrom(r) + answer(r)).toBe(r.start + r.len);
      }
  });
  it('단계 0은 0에서 시작하고, 단계 1은 0에서 시작하지 않으며 끝의 수가 틀린 보기로 나온다', () => {
    for (const r of many(0)) expect([r.start, r.other]).toEqual([0, 0]);
    for (const r of many(1)) {
      expect(r.start).toBeGreaterThan(0);
      expect(r.picks).toContain(r.start + r.len);
    }
  });
  it('단계 2에는 두 리본 가운데 하나의 길이가 틀린 보기로 나온다', () => {
    for (const r of many(2)) {
      expect(r.other).toBeGreaterThan(1);
      expect(r.picks.includes(r.other) || r.picks.includes(r.len)).toBe(true);
    }
  });
  it('다섯 판이 모두 다르고 같은 답이 나란히 나오지 않는다. 가장 큰 수나 작은 수만 골라서는 맞지 않는다', () => {
    for (const stage of [0, 1, 2]) {
      for (let k = 0; k < 100; k++) {
        const list = rulerRounds(stage);
        expect(new Set(list.map((r) => `${r.start}:${r.len}:${r.other}`)).size).toBe(ROUNDS);
        list.forEach((r, i) => i > 0 && expect(answer(r)).not.toBe(answer(list[i - 1])));
      }
      const all = many(stage);
      const at = [0, 0, 0, 0];
      for (const r of all) at[r.picks.indexOf(answer(r))]++;
      for (const n of at) expect(n / all.length).toBeLessThan(0.6);
    }
  });
  it('잘하면 한 단계 위로, 어려우면 한 단계 아래로. 저장 칸이 깨져도 처음 단계', () => {
    expect([nextStage(0, 5), nextStage(MAX_STAGE, 5), nextStage(1, 1), nextStage(0, 0), nextStage(1, 3)]).toEqual([1, MAX_STAGE, 0, 0, 1]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
