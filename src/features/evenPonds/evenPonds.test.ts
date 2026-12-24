import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, STAGES, evened, isEven, moveDuck, nextStage, parseStage, pondRounds } from './evenPonds';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('오리 연못 맞추기', () => {
  it('단계마다 5판: 처음에는 다르고, 모두 짝수라 똑같게 나눌 수 있고, 같은 문제가 없다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed <= 300; seed++) {
        const rounds = pondRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        rounds.forEach((r, i) => {
          expect(isEven(r)).toBe(false);
          expect(STAGES[stage].totals).toContain(r.left + r.right);
          expect(Math.min(r.left, r.right)).toBeGreaterThanOrEqual(1);
          expect(isEven(evened(r))).toBe(true);
          expect(evened(r).left * 2).toBe(r.left + r.right);
          if (i > 0) expect(r.left + r.right).not.toBe(rounds[i - 1].left + rounds[i - 1].right);
        });
        expect(new Set(rounds.map((r) => [r.left, r.right].sort((a, b) => a - b).join())).size).toBe(ROUNDS);
      }
  });

  it('차이의 반만 옮기면 똑같아지고, 되돌릴 수 있고, 빈 연못은 그대로', () => {
    let p = { left: 7, right: 3 };
    p = moveDuck(p, 'left');
    expect(p).toEqual({ left: 6, right: 4 });
    expect(moveDuck(p, 'right')).toEqual({ left: 7, right: 3 });
    expect(isEven(moveDuck(p, 'left'))).toBe(true);
    const empty = { left: 0, right: 6 };
    expect(moveDuck(empty, 'left')).toBe(empty);
  });

  it('단계: 네 판 넘게 한 번에 맞히면 위로, 한 판 이하면 아래로. 망가진 값은 처음 단계', () => {
    expect([nextStage(0, 4), nextStage(1, 3), nextStage(1, 1), nextStage(0, 0), nextStage(2, 5)]).toEqual([1, 1, 0, 0, 2]);
    expect([parseStage(null), parseStage('oops'), parseStage('null'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, 0, 2, 1]);
  });
});
