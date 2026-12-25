import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, kindsAt, mirrored, nextMark, nextStage, parseStage, roundId, wingRounds, wrongCells, type WingRound } from './butterfly';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('나비 날개 똑같이', () => {
  it('단계마다 다른 무늬 5개, 그대로 옮기면 틀리고 뒤집으면 맞는다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 300; seed++) {
        const rounds = wingRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map(roundId)).size).toBe(ROUNDS);
        for (const r of rounds) {
          expect(r.marks).toHaveLength(r.cols * r.rows);
          expect(wrongCells(r, r.marks).length).toBeGreaterThanOrEqual(2);
          expect(wrongCells(r, mirrored(r))).toEqual([]);
          expect(mirrored({ ...r, marks: mirrored(r) })).toEqual(r.marks); // 두 번 뒤집으면 처음 무늬
          expect(new Set(r.marks.filter(Boolean)).size).toBe(kindsAt(stage));
          expect(r.way).toBe(stage === 2 ? 'down' : 'side');
        }
      }
  });

  it('옆으로, 위아래로 뒤집는다', () => {
    const side: WingRound = { cols: 2, rows: 2, way: 'side', marks: [1, 0, 2, 1] };
    expect(mirrored(side)).toEqual([0, 1, 1, 2]);
    expect(mirrored({ ...side, way: 'down' })).toEqual([2, 1, 1, 0]);
    expect(wrongCells(side, [0, 1, 0, 2])).toEqual([2]);
  });

  it('누를 때마다 무늬가 바뀌고 빈칸으로 돌아온다', () => {
    expect([nextMark(0, 1), nextMark(1, 1)]).toEqual([1, 0]);
    expect([nextMark(0, 2), nextMark(1, 2), nextMark(2, 2)]).toEqual([1, 2, 0]);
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
