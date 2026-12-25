import { describe, expect, it } from 'vitest';
import { clipUrl } from '../../services/speech/clips';
import { countWord } from '../../services/speech/speech';
import { MAX_STAGE, ROUNDS, hearRounds, nextStage, parseStage, sinoWord } from './hearNumber';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('번호 사과 따기', () => {
  it('단계마다 다른 수 5개, 보기는 서로 다르고 자리를 바꾼 수가 늘 있다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 300; seed++) {
        const rounds = hearRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map((r) => r.n)).size).toBe(ROUNDS);
        for (const { n, picks } of rounds) {
          expect(n % 10).not.toBe(0);
          expect(n % 11).not.toBe(0);
          expect(picks).toHaveLength(stage === 0 ? 4 : 6);
          expect(new Set(picks).size).toBe(picks.length);
          expect(picks).toContain(n);
          expect(picks).toContain((n % 10) * 10 + Math.floor(n / 10));
          expect(picks.includes(Math.floor(n / 10) * 100 + (n % 10))).toBe(stage === 2);
        }
        expect(rounds.filter((r) => r.form === 'sino')).toHaveLength(stage === 2 ? 3 : 0);
        if (stage === 0) expect(Math.max(...rounds.map((r) => r.n))).toBeLessThan(50);
        if (stage === 1) expect(Math.min(...rounds.map((r) => r.n))).toBeGreaterThan(50);
      }
  });

  it('답의 자리가 고르다', () => {
    const at = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 1200; i++) for (const r of hearRounds(1)) at[r.picks.indexOf(r.n)] += 1;
    for (const x of at) expect(x / 6000).toBeCloseTo(1 / 6, 1);
  });

  it('우리말 수와 영어 수는 모두 녹음이 있고, 한자어 수를 바르게 읽는다', () => {
    for (let n = 11; n <= 99; n++) {
      expect(clipUrl(countWord(n, 'ko'), 'ko'), `ko ${n}`).not.toBeNull();
      expect(clipUrl(countWord(n, 'en'), 'en'), `en ${n}`).not.toBeNull();
    }
    expect([12, 23, 50, 71, 98].map(sinoWord)).toEqual(['십이', '이십삼', '오십', '칠십일', '구십팔']);
  });

  it('잘하면 다음 단계, 많이 틀리면 앞 단계, 망가진 기억은 처음부터', () => {
    expect(nextStage(0, 4)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(nextStage(MAX_STAGE, 5)).toBe(MAX_STAGE);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('엉터리')).toBe(0);
  });
});
