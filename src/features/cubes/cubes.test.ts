import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, cubeRounds, cubesOf, makePile, nextStage, parseStage, roundId, seenOf, topOf, totalOf, type CubeRound, type Pile } from './cubes';

const many = (stage: number, n = 300): CubeRound[] => Array.from({ length: n }, () => cubeRounds(stage)).flat();

describe('블록 더미 세기', () => {
  it('모두 센 수와 보이는 블록의 수', () => {
    const corner: Pile = [[2, 1], [1, 0]];
    expect([totalOf(corner), seenOf(corner), topOf(corner)]).toEqual([4, 3, '11/10']); // 뒤쪽 아래 하나가 숨는다
    expect(seenOf([[3, 0], [0, 0]])).toBe(3);
    expect(cubesOf(corner)).toHaveLength(4);
  });

  it('앞으로 올수록 낮아져 자리마다 윗면이 보인다', () => {
    for (let i = 0; i < 500; i++) {
      const p = makePile(3, 3, Math.random);
      p.forEach((col, x) =>
        col.forEach((h, y) => {
          if (x > 0) expect(h).toBeLessThanOrEqual(p[x - 1][y]);
          if (y > 0) expect(h).toBeLessThanOrEqual(p[x][y - 1]);
        }),
      );
    }
  });

  it.each([0, 1, 2])('단계 %i: 다섯 문제가 서로 다르고, 보기에 답이 하나 있다', (stage) => {
    for (let i = 0; i < 100; i++) expect(new Set(cubeRounds(stage).map(roundId)).size).toBe(ROUNDS);
    for (const r of many(stage)) {
      if (r.ask === 'count') {
        expect(r.counts).toEqual([...new Set(r.counts)].sort((a, b) => a - b));
        expect(r.counts).toHaveLength(4);
        expect(r.counts).toContain(totalOf(r.pile));
        expect(r.counts[0]).toBeGreaterThan(0);
        if (stage > 0) {
          expect(seenOf(r.pile)).toBeLessThan(totalOf(r.pile)); // 숨은 블록이 있다
          expect(r.counts).toContain(seenOf(r.pile)); // 보이는 것만 센 수도 보기에 있다
        }
      } else {
        expect(new Set(r.tops).size).toBe(3);
        expect(r.tops).toContain(topOf(r.pile));
      }
    }
    expect(cubeRounds(stage).filter((r) => r.ask === 'top')).toHaveLength(stage === MAX_STAGE ? 2 : 0);
  });

  it('맞는 답이 한 자리에 몰리지 않는다', () => {
    for (const stage of [0, 1, 2]) {
      const all = many(stage, 800).filter((r) => r.ask === 'count');
      const share = [0, 1, 2, 3].map((i) => all.filter((r) => r.counts[i] === totalOf(r.pile)).length / all.length);
      expect(Math.max(...share)).toBeLessThan(0.45);
      expect(all.filter((r) => Math.max(...r.counts) === totalOf(r.pile)).length / all.length).toBeLessThan(0.45);
    }
  });

  it('단계', () => {
    expect([nextStage(0, 4), nextStage(MAX_STAGE, 5), nextStage(1, 3), nextStage(1, 1), nextStage(0, 0)]).toEqual([1, MAX_STAGE, 1, 0, 0]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}')]).toEqual([0, 0, MAX_STAGE]);
  });
});
