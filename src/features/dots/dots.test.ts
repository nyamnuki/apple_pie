import { describe, expect, it } from 'vitest';
import { APART, BOX, EDGE, MAX_STAGE, PICTURES, PICTURE_IDS, dotRounds, freeSpots, lengthOf, nextStage, numberAt, parseStage } from './dots';
import { clipUrl } from '../../services/speech/clips';
import { countWord } from '../../services/speech/speech';

// 되풀이해도 같은 차례가 나오는 난수
const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('점 이어 그림 그리기', () => {
  it.each(PICTURE_IDS)('%s: 점이 칸 안에 있고 서로 누르기 좋게 떨어져 있다', (id) => {
    const spots = PICTURES[id];
    expect(spots.length).toBeGreaterThanOrEqual(9);
    expect(spots.length).toBeLessThanOrEqual(12);
    for (const [i, a] of spots.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(EDGE);
      expect(a.x).toBeLessThanOrEqual(BOX.w - EDGE);
      expect(a.y).toBeGreaterThanOrEqual(EDGE);
      expect(a.y).toBeLessThanOrEqual(BOX.h - EDGE);
      for (const b of spots.slice(i + 1)) expect(gap(a, b), `${id} ${i} ${JSON.stringify([a, b])}`).toBeGreaterThanOrEqual(APART - 0.2);
    }
    for (let seed = 1; seed < 40; seed++) expect(freeSpots(id, 3, seeded(seed)).length, `${id} 빈자리`).toBeGreaterThanOrEqual(1);
  });

  it('단계마다 세는 법이 다르고, 차례에 없는 수는 정말 차례에 없다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 80; seed++) {
        const rounds = dotRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(3);
        expect(new Set(rounds.map((r) => r.picture)).size).toBe(3);
        expect(rounds.map((r) => r.step)).toEqual([[1, 1, 1], [1, 1, 1], [2, 2, 2], [5, 10, 5]][stage]);
        for (const r of rounds) {
          const line = Array.from({ length: lengthOf(r) }, (_, i) => numberAt(r, i));
          if (stage === 0) expect(line[0]).toBe(1);
          expect(Math.max(...line)).toBeLessThanOrEqual(100);
          expect(r.extras.length > 0).toBe(stage > 0);
          expect(new Set([...line, ...r.extras.map((e) => e.n)]).size).toBe(line.length + r.extras.length);
          for (const e of r.extras) expect(e.n).toBeGreaterThan(0);
        }
      }
  });

  it('나오는 수는 모두 녹음된 이름이 있다', () => {
    for (let n = 1; n <= 100; n++) for (const locale of ['ko', 'en'] as const) expect(clipUrl(countWord(n, locale), locale), `${locale} ${n}`).not.toBeNull();
  });

  it('거의 다 스스로 찾으면 다음 단계로, 많이 헤맸으면 그대로', () => {
    expect(nextStage(0, 0)).toBe(1);
    expect(nextStage(1, 3)).toBe(2);
    expect(nextStage(1, 4)).toBe(1);
    expect(nextStage(MAX_STAGE, 0)).toBe(MAX_STAGE);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('{"stage":99}')).toBe(MAX_STAGE);
    expect(parseStage('엉터리')).toBe(0);
    expect(parseStage(null)).toBe(0);
  });
});
