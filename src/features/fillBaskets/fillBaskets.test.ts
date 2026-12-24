import { describe, expect, it } from 'vitest';
import { MAX_COUNT, MAX_STAGE, ROUNDS, basketRounds, judge, nextStage, parseStage, startPacked, sumText } from './fillBaskets';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('사과 똑같이 넣기', () => {
  it('단계마다 5판: 단추로 만들 수 있는 수이고, 같은 문제가 없고, 처음 모습은 답이 아니다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed <= 300; seed++) {
        const rounds = basketRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        for (const r of rounds) {
          for (const n of [r.groups, r.size]) {
            expect(n).toBeGreaterThanOrEqual(2);
            expect(n).toBeLessThanOrEqual(MAX_COUNT);
          }
          expect(r.share).toBe(stage === MAX_STAGE);
          expect(judge(startPacked(r), r)).toBe(r.share ? 'size' : 'groups');
          expect(judge({ groups: r.groups, size: r.size }, r)).toBe('right');
        }
        expect(new Set(rounds.map((r) => `${r.groups}x${r.size}`)).size).toBe(ROUNDS);
      }
  });

  it('바구니 수를 먼저 보고, 맞으면 한 바구니의 사과 수를 본다. 바꿔 만든 것(4+4+4 를 3씩 4바구니)은 다르다', () => {
    const r = { groups: 3, size: 4, share: false };
    expect(sumText(r)).toBe('4 + 4 + 4');
    expect(judge({ groups: 4, size: 3 }, r)).toBe('groups');
    expect(judge({ groups: 3, size: 3 }, r)).toBe('size');
  });

  it('단계: 네 판 넘게 한 번에 맞히면 위로, 한 판 이하면 아래로. 망가진 값은 처음 단계', () => {
    expect([nextStage(0, 4), nextStage(1, 3), nextStage(1, 1), nextStage(2, 5)]).toEqual([1, 1, 0, 2]);
    expect([parseStage(null), parseStage('oops'), parseStage('null'), parseStage('{"stage":9}')]).toEqual([0, 0, 0, 2]);
  });
});
