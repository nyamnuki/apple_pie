import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, answer, nextStage, parseStage, pieceId, same, tableRounds } from './table';

const many = (stage: number) => Array.from({ length: 200 }, () => tableRounds(stage)).flat();

describe('그림 표 채우기', () => {
  it('보기 넷 가운데 맞는 것은 하나이고, 색만 맞는 것과 모양만 맞는 것이 있다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        const right = answer(r);
        expect(new Set(r.picks.map(pieceId)).size).toBe(4);
        expect(r.picks.filter((p) => same(p, right))).toHaveLength(1);
        expect(r.picks.filter((p) => p.color === right.color && p.shape !== right.shape)).toHaveLength(1);
        expect(r.picks.filter((p) => p.shape === right.shape && p.color !== right.color)).toHaveLength(1);
      }
  });
  it('옆으로는 색이 같다. 위아래로는 모양이 같거나, 모양이 한 번씩 나온다', () => {
    for (const stage of [0, 1, 2])
      for (const r of many(stage)) {
        expect([r.cells.length, r.cells[0].length, r.heads, r.way]).toEqual([stage === 0 ? 2 : 3, 3, stage === 0, stage === 2 ? 'once' : 'grid']);
        for (const line of r.cells) {
          expect(new Set(line.map((p) => p.color)).size).toBe(1);
          expect(new Set(line.map((p) => p.shape)).size).toBe(3);
        }
        for (let x = 0; x < 3; x++) expect(new Set(r.cells.map((line) => line[x].shape)).size).toBe(stage === 2 ? 3 : 1);
      }
  });
  it('다섯 판의 빈칸 자리와 답이 모두 다르고, 답 자리가 한쪽에 몰리지 않는다', () => {
    for (const stage of [0, 1, 2]) {
      for (let k = 0; k < 100; k++) {
        const list = tableRounds(stage);
        expect(new Set(list.map((r) => r.blank.join())).size).toBe(ROUNDS);
        expect(new Set(list.map((r) => pieceId(answer(r)))).size).toBe(ROUNDS);
      }
      const at = [0, 0, 0, 0];
      const all = many(stage);
      for (const r of all) at[r.picks.findIndex((p) => same(p, answer(r)))]++;
      for (const n of at) expect(n / all.length).toBeGreaterThan(0.18);
    }
  });
  it('잘하면 한 단계 위로, 어려우면 한 단계 아래로. 저장 칸이 깨져도 처음 단계', () => {
    expect([nextStage(0, 5), nextStage(MAX_STAGE, 5), nextStage(1, 1), nextStage(0, 0), nextStage(1, 3)]).toEqual([1, MAX_STAGE, 0, 0, 1]);
    expect([parseStage(null), parseStage('x'), parseStage('{"stage":9}'), parseStage('{"stage":1}')]).toEqual([0, 0, MAX_STAGE, 1]);
  });
});
