import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, SHAPES, THINGS, isRight, nextStage, parseStage, rightThings, roundId, solidRounds, type SolidRound } from './solids';

const many = (stage: number, n = 300): SolidRound[] => Array.from({ length: n }, () => solidRounds(stage)).flat();

describe('데굴데굴 모양', () => {
  it.each([0, 1, 2])('단계 %i: 다섯 문제가 서로 다르고, 같은 모양을 잇달아 묻지 않는다', (stage) => {
    for (let i = 0; i < 200; i++) {
      const rounds = solidRounds(stage);
      expect(new Set(rounds.map(roundId)).size).toBe(ROUNDS);
      rounds.forEach((r, k) => k > 0 && expect(r.solid).not.toBe(rounds[k - 1].solid));
    }
  });

  it.each([0, 1, 2])('단계 %i: 찾을 것이 늘 있고, 보기에는 답이 하나뿐이다', (stage) => {
    for (const r of many(stage)) {
      expect(new Set(r.things).size).toBe(r.things.length);
      if (r.ask === 'find') {
        expect(r.things).toHaveLength(stage === 0 ? 6 : 8);
        expect(rightThings(r).length).toBeGreaterThanOrEqual(2);
        expect(new Set(r.things.map((id) => THINGS[id])).size).toBe(3); // 세 모양이 다 섞인다
      } else if (r.ask === 'part') {
        expect([...r.shapes].sort()).toEqual([...SHAPES].sort());
      } else {
        expect(r.things).toHaveLength(3);
        expect(rightThings(r)).toHaveLength(1);
        if (r.ask === 'like') {
          expect(isRight(r, r.show)).toBe(true);
          expect(r.things).not.toContain(r.show); // 똑같은 그림을 고르는 문제가 아니다
        }
      }
    }
  });

  it('답이 한 자리에 몰리지 않는다', () => {
    const three = many(1, 1500).filter((r) => r.ask === 'like' || r.ask === 'roll');
    for (const i of [0, 1, 2]) expect(three.filter((r) => isRight(r, r.things[i])).length / three.length).toBeLessThan(0.4);
  });

  it('단계', () => {
    expect([nextStage(0, 4), nextStage(MAX_STAGE, 5), nextStage(1, 3), nextStage(1, 1), nextStage(0, 0)]).toEqual([1, MAX_STAGE, 1, 0, 0]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}')]).toEqual([0, 0, MAX_STAGE]);
  });
});
