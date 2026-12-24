import { describe, expect, it } from 'vitest';
import { COLS, ROUNDS, ROWS, STAGES, boardRounds, neighbours, nextStage, parseStage, topStage } from './numberBoard';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('숫자판 빈칸', () => {
  it('옆은 하나, 아래는 열 차이이고 빈칸은 하나, 보기 4개에 정답이 있다', () => {
    for (let stage = 0; stage < STAGES.length; stage++)
      for (let seed = 1; seed <= 300; seed++) {
        const { max, sparse } = STAGES[stage];
        const rounds = boardRounds(stage, 'hard', seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map((r) => r.cells[r.target])).size).toBe(ROUNDS);
        for (const r of rounds) {
          expect(r.cells).toHaveLength(COLS * ROWS);
          r.cells.forEach((n, i) => {
            expect(n).toBeGreaterThanOrEqual(1);
            expect(n).toBeLessThanOrEqual(max);
            if (i % COLS > 0) {
              expect(n - r.cells[i - 1]).toBe(1);
              expect(Math.floor((n - 1) / 10)).toBe(Math.floor((r.cells[i - 1] - 1) / 10)); // 한 줄은 같은 십의 묶음
            }
            if (i >= COLS) expect(n - r.cells[i - COLS]).toBe(10);
          });
          const n = r.cells[r.target];
          expect(r.shown[r.target]).toBe(false);
          expect(r.shown.filter(Boolean)).toHaveLength(sparse ? 5 : COLS * ROWS - 1);
          const near = neighbours(r.target);
          expect(near.side.some((i) => r.shown[i])).toBe(true);
          expect(near.vertical.some((i) => r.shown[i])).toBe(true);
          expect(r.choices).toContain(n);
          expect(new Set(r.choices).size).toBe(4);
          for (const c of r.choices) expect(c >= 1 && c <= max).toBe(true);
          expect(r.choices.some((c) => Math.abs(c - n) === 1)).toBe(true);
          expect(r.choices.some((c) => Math.abs(c - n) === 10)).toBe(true);
        }
      }
  });

  it('100까지는 어려움에서만', () => {
    expect(STAGES[topStage('normal')].max).toBe(50);
    expect(STAGES[topStage('hard')].max).toBe(100);
    expect(parseStage('{"stage":3}', 'normal')).toBe(2);
    expect(parseStage('{"stage":3}', 'hard')).toBe(3);
    expect(parseStage('null')).toBe(0);
    expect(parseStage('oops')).toBe(0);
  });

  it('4판 넘게 한 번에 맞히면 오르고, 1판 이하면 내려간다', () => {
    expect(nextStage(0, 4)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 1)).toBe(0);
    expect(nextStage(0, 0)).toBe(0);
    expect(nextStage(2, 5)).toBe(2);
    expect(nextStage(2, 5, 'hard')).toBe(3);
  });
});
