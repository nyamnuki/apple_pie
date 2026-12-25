import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, balanceRounds, nextStage, parseStage, sum, tilt } from './balance';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('저울 맞추기', () => {
  it('단계마다 5판, 정답을 올리면 양쪽이 같고 보기 4개에 정답과 왼쪽의 합이 있다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed <= 300; seed++) {
        const rounds = balanceRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        rounds.forEach((r, i) => {
          const total = sum(r.left);
          expect(r.known + r.answer).toBe(total);
          expect(r.left).toHaveLength([1, 2, 2, 3][stage]);
          for (const n of [...r.left, r.known, r.answer]) {
            expect(n).toBeGreaterThanOrEqual(1);
            expect(n).toBeLessThanOrEqual(10);
          }
          expect(r.choices).toContain(r.answer);
          expect(r.choices).toContain(total);
          expect(new Set(r.choices).size).toBe(4);
          expect(Math.min(...r.choices)).toBeGreaterThanOrEqual(1);
          expect([...r.choices].sort((a, b) => a - b)).toEqual(r.choices);
          if (stage > 0) {
            expect(r.left).not.toContain(r.known); // 양쪽에 같은 수가 없다
            expect(r.left).not.toContain(r.answer);
          }
          if (i > 0) expect(r.answer).not.toBe(rounds[i - 1].answer);
        });
      }
  });

  it('보기의 한 자리만 눌러서는 반도 맞히기 어렵다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++) {
      const at = [0, 0, 0, 0];
      let all = 0;
      for (let s = 1; s <= 600; s++)
        for (const r of balanceRounds(stage, seeded(s))) {
          at[r.choices.indexOf(r.answer)] += 1;
          all += 1;
        }
      expect(Math.max(...at) / all).toBeLessThan(0.45);
    }
  });

  it('10까지, 가장 높은 단계는 18까지', () => {
    const top = (stage: number) => Math.max(...Array.from({ length: 200 }, (_, s) => Math.max(...balanceRounds(stage, seeded(s + 1)).map((r) => sum(r.left)))));
    expect(top(0)).toBeLessThanOrEqual(10);
    expect(top(1)).toBeLessThanOrEqual(10);
    expect(top(2)).toBeLessThanOrEqual(18);
    expect(top(2)).toBeGreaterThan(10);
    expect(top(3)).toBeLessThanOrEqual(18);
  });

  it('세 수의 단계에는 10이 되는 짝이 든 판이 셋이고, 한곳에 몰리지 않는다', () => {
    const ten = (r: { left: number[] }) => [r.left[0] + r.left[1], r.left[1] + r.left[2], r.left[0] + r.left[2]].includes(10);
    const firsts = Array.from({ length: 300 }, (_, s) => balanceRounds(3, seeded(s + 1))).map((rounds) => {
      expect(rounds.filter(ten)).toHaveLength(3);
      return ten(rounds[0]);
    });
    const share = firsts.filter(Boolean).length / firsts.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.8);
  });

  it('저울은 무거운 쪽으로 기울고, 같으면 반듯하다', () => {
    expect(tilt(5, 5)).toBe(0);
    expect(tilt(5, 6)).toBeGreaterThan(0.3); // 하나 차이도 눈에 보인다
    expect(tilt(6, 5)).toBeLessThan(-0.3);
    expect(tilt(1, 30)).toBe(1);
  });

  it('4판 넘게 한 번에 맞히면 오르고, 1판 이하면 내려간다', () => {
    expect(nextStage(0, 4)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(nextStage(MAX_STAGE, 5)).toBe(MAX_STAGE);
    expect(nextStage(0, 0)).toBe(0);
    expect(parseStage('{"stage":9}')).toBe(MAX_STAGE);
    expect(parseStage('null')).toBe(0);
    expect(parseStage('oops')).toBe(0);
  });
});
