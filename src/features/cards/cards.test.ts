import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, answer, cardsRounds, madeOf, nextStage, parseStage } from './cards';

const many = (stage: number) => Array.from({ length: 200 }, () => cardsRounds(stage)).flat();

describe('숫자 카드로 수 만들기', () => {
  it('카드는 서로 다르고 단계마다 두 장, 세 장, 네 장이다. 0은 처음 단계에 나오지 않는다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        expect(new Set(r.cards).size).toBe(stage + 2);
        if (stage === 0) expect(r.cards).not.toContain(0);
      }
    expect(many(1).some((r) => r.cards.includes(0) && r.goal === 'small')).toBe(true);
  });
  it('맞는 수는 하나뿐이고 0으로 시작하지 않는다', () => {
    expect(madeOf([3, 0, 5]).sort((a, b) => a - b)).toEqual([30, 35, 50, 53]);
    expect(answer({ goal: 'small', target: 0, cards: [3, 0, 5] })).toBe(30);
    expect(answer({ goal: 'big', target: 0, cards: [3, 0, 5] })).toBe(53);
    expect(answer({ goal: 'near', target: 50, cards: [4, 8, 2, 6] })).toBe(48);
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        const right = answer(r);
        expect(right).toBeGreaterThanOrEqual(10);
        if (r.goal === 'near') expect(madeOf(r.cards).filter((n) => Math.abs(n - r.target) <= Math.abs(right - r.target))).toEqual([right]);
      }
  });
  it('가까운 수는 가장 큰 수나 가장 작은 수가 아니다', () => {
    for (const r of many(2).filter((x) => x.goal === 'near')) {
      expect(answer(r)).not.toBe(Math.max(...madeOf(r.cards)));
      expect(answer(r)).not.toBe(Math.min(...madeOf(r.cards)));
    }
  });
  it('묻는 것이 판마다 바뀌고 다섯 판의 답이 모두 다르다', () => {
    for (const stage of [0, 1, 2])
      for (let k = 0; k < 100; k++) {
        const list = cardsRounds(stage);
        expect(new Set(list.map(answer)).size).toBe(ROUNDS);
        list.forEach((r, i) => i > 0 && expect(r.goal).not.toBe(list[i - 1].goal));
        expect(new Set(list.map((r) => r.goal)).size).toBe(stage === 2 ? 3 : 2);
      }
  });
  it('잘하면 한 단계 위로, 어려우면 한 단계 아래로. 저장 칸이 깨져도 처음 단계', () => {
    expect([nextStage(0, 5), nextStage(MAX_STAGE, 5), nextStage(1, 1), nextStage(0, 0), nextStage(1, 3)]).toEqual([1, MAX_STAGE, 0, 0, 1]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
