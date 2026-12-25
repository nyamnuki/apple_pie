import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, family, nextStage, parseStage, pieceRounds, roundId, sameShape, shapeId, size, tidy, turned } from './piece';

const many = (stage: number) => Array.from({ length: 200 }, () => pieceRounds(stage)).flat();

describe('빠진 조각 찾기', () => {
  it('네 번 돌리면 처음 모양이고, 돌리거나 뒤집은 조각은 같은 조각으로 본다', () => {
    const s = tidy([[0, 0], [0, 1], [0, 2], [1, 2]]);
    expect(turned(turned(turned(turned(s))))).toEqual(s);
    expect(size(turned(s))).toEqual([3, 2]);
    expect(family(turned(s, 3))).toBe(family(s));
    expect(family(tidy([[1, 0], [1, 1], [1, 2], [0, 2]]))).toBe(family(s));
  });
  it('빠진 곳은 벽 안에 있고, 맞는 보기는 돌리거나 뒤집어도 하나뿐이다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        const [w, h] = size(r.hole);
        expect(r.at[0] + w).toBeLessThanOrEqual(r.cols);
        expect(r.at[1] + h).toBeLessThanOrEqual(r.rows);
        expect(r.picks).toHaveLength(stage === 0 ? 3 : 4);
        expect(r.picks.map((p) => family(p) === family(r.hole)).filter(Boolean)).toHaveLength(1);
        expect(family(r.picks[r.right])).toBe(family(r.hole));
        for (const p of r.picks) expect(p).toHaveLength(r.hole.length);
      }
  });
  it('0·1단계는 그대로, 2단계는 돌아간 조각을 보여 준다', () => {
    for (const stage of [0, 1]) for (const r of many(stage)) expect(sameShape(r.picks[r.right], r.hole)).toBe(true);
    for (const r of many(2)) {
      expect(sameShape(r.picks[r.right], r.hole)).toBe(false);
      expect([1, 2, 3].some((k) => sameShape(turned(r.picks[r.right], k), r.hole))).toBe(true);
    }
  });
  it('다섯 판의 조각이 모두 다르고, 답 자리가 한쪽에 몰리지 않는다', () => {
    for (const stage of [0, 1, 2]) {
      for (let k = 0; k < 100; k++) expect(new Set(pieceRounds(stage).map(roundId)).size).toBe(ROUNDS);
      const all = many(stage);
      const n = all[0].picks.length;
      for (let i = 0; i < n; i++) expect(all.filter((r) => r.right === i).length / all.length).toBeGreaterThan(0.7 / n);
      expect(new Set(all.map((r) => shapeId(r.hole))).size).toBeGreaterThan(10);
    }
  });
  it('잘하면 한 단계 위로, 어려우면 한 단계 아래로. 저장 칸이 깨져도 처음 단계', () => {
    expect([nextStage(0, 5), nextStage(MAX_STAGE, 5), nextStage(1, 1), nextStage(0, 0), nextStage(1, 3)]).toEqual([1, MAX_STAGE, 0, 0, 1]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
