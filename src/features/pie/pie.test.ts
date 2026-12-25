import { describe, expect, it } from 'vitest';
import { MAX_STAGE, NOT_HALF, ROUNDS, UNEVEN, pieRounds, fits, isEven, leftOver, nextStage, parseStage, parts, roundValue } from './pie';

const many = (stage: number) => Array.from({ length: 200 }, () => pieRounds(stage)).flat();

describe('파이 똑같이 나누기', () => {
  it('보기 넷 가운데 맞는 것은 하나뿐이고, 한 판의 파이는 모두 같은 모양이다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        expect(r.picks).toHaveLength(4);
        expect(r.picks.map((c, i) => (fits(c, r.ask) ? i : -1)).filter((i) => i >= 0)).toEqual([r.right]);
        expect(new Set(r.picks.map((c) => c.round)).size).toBe(1);
        expect(new Set(r.picks.map((c) => `${c.cut}:${c.left}`)).size).toBe(4);
      }
  });
  it('단계 0은 모두 두 조각이라 수만 세어서는 알 수 없고, 단계 1에는 다른 수로 똑같이 나눈 것이 섞인다', () => {
    for (const r of many(0)) expect(r.picks.map((c) => parts(c).length)).toEqual([2, 2, 2, 2]);
    for (const r of many(1)) {
      expect(r.picks.filter(isEven)).toHaveLength(2);
      expect(new Set(r.picks.filter(isEven).map((c) => parts(c).length))).toEqual(new Set([3, 4]));
    }
  });
  it('단계 2에는 반보다 적게 남은 것과 많이 남은 것이 모두 있다', () => {
    for (const r of many(2)) {
      expect(r.picks.some((c) => leftOver(c) < 0.5)).toBe(true);
      expect(r.picks.some((c) => leftOver(c) > 0.5)).toBe(true);
    }
  });
  it('틀린 보기는 눈으로 보아 다르다', () => {
    for (const list of Object.values(UNEVEN))
      for (const cut of list) {
        const p = cut.split(',').map(Number);
        expect(Math.max(...p) / Math.min(...p)).toBeGreaterThan(2);
      }
    for (const [n, left] of NOT_HALF) expect(Math.abs(left / n - 0.5)).toBeGreaterThan(0.15);
  });
  it('다섯 판이 모두 다르고, 답 자리가 한쪽에 몰리지 않는다', () => {
    for (const stage of [0, 1, 2]) {
      for (let k = 0; k < 100; k++) expect(new Set(pieRounds(stage).map(roundValue)).size).toBe(ROUNDS);
      const at = [0, 0, 0, 0];
      const all = many(stage);
      for (const r of all) at[r.right]++;
      for (const n of at) expect(n / all.length).toBeGreaterThan(0.18);
    }
  });
  it('잘하면 한 단계 위로, 어려우면 한 단계 아래로. 저장 칸이 깨져도 처음 단계', () => {
    expect([nextStage(0, 5), nextStage(MAX_STAGE, 5), nextStage(1, 1), nextStage(0, 0), nextStage(1, 3)]).toEqual([1, MAX_STAGE, 0, 0, 1]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
