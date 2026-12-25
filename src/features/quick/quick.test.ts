import { describe, expect, it } from 'vitest';
import { DICE_PIPS, MAX_STAGE, ROUNDS, frameFill, nextStage, parseStage, quickChoices, quickRounds } from './quick';

// 시드를 정할 수 있는 난수 (판을 여러 번 만들어 보려고)
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('반짝 세기 판 만들기', () => {
  it('단계마다 5판, 정답이 보기 3개 안에 있고 보기는 1 이상·서로 다르며 작은 수부터', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed <= 300; seed++) {
        const rounds = quickRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        rounds.forEach((r, i) => {
          expect(r.choices).toContain(r.n);
          expect(new Set(r.choices).size).toBe(3);
          expect(Math.min(...r.choices)).toBeGreaterThanOrEqual(1);
          expect([...r.choices].sort((a, b) => a - b)).toEqual(r.choices);
          // 바로 옆 수(±1)가 보기에 하나는 있다 (가장 헷갈리는 실수)
          expect(r.choices.some((c) => Math.abs(c - r.n) === 1)).toBe(true);
          if (i > 0) expect(r.n).not.toBe(rounds[i - 1].n);
        });
      }
  });

  it('모양마다 수가 그 모양에 들어간다 (주사위 1~6, 두 주사위는 각 6까지, 10칸 틀 10까지, 두 틀 11~20)', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed <= 300; seed++)
        for (const r of quickRounds(stage, seeded(seed))) {
          if (r.shape === 'dice') expect(DICE_PIPS[r.n]).toHaveLength(r.n);
          if (r.shape === 'pair') {
            expect(r.parts[0] + r.parts[1]).toBe(r.n);
            for (const p of r.parts) expect(DICE_PIPS[p]).toHaveLength(p);
            expect(r.parts[0]).toBeGreaterThanOrEqual(r.parts[1]);
          }
          if (r.shape === 'frame') expect(r.n).toBeLessThanOrEqual(10);
          if (r.shape === 'frames') {
            expect(r.n).toBeGreaterThan(10);
            expect(r.n).toBeLessThanOrEqual(20);
            expect(frameFill(r.n, 0) + frameFill(r.n, 1)).toBe(r.n);
          }
        }
  });

  it('처음 단계는 작은 수(9까지), 위 단계일수록 크다', () => {
    const max = (stage: number) => Math.max(...Array.from({ length: 200 }, (_, s) => Math.max(...quickRounds(stage, seeded(s + 1)).map((r) => r.n))));
    expect(max(0)).toBeLessThanOrEqual(9);
    expect(max(1)).toBeLessThanOrEqual(12);
    expect(max(2)).toBeGreaterThan(max(1));
  });

  it('1 근처 수의 보기도 1 아래로 가지 않는다', () => {
    for (let seed = 1; seed <= 100; seed++) {
      expect(Math.min(...quickChoices(2, seeded(seed)))).toBeGreaterThanOrEqual(1);
      expect(quickChoices(1, seeded(seed))).toContain(1);
    }
  });
});

describe('반짝 세기 보기의 순서', () => {
  it('정답이 처음·가운데·끝에 고르게 온다', () => {
    const rand = seeded(7);
    const at = [0, 0, 0];
    for (let i = 0; i < 600; i++) at[quickChoices(6, rand).indexOf(6)] += 1;
    expect(Math.max(...at)).toBeLessThan(600 * 0.45);
  });
});

describe('반짝 세기 단계', () => {
  it('5판 모두 한 번에 맞히면 오르고, 2판 이하면 내려가며, 0~2 를 넘지 않는다', () => {
    expect(nextStage(0, 5)).toBe(1);
    expect(nextStage(MAX_STAGE, 5)).toBe(MAX_STAGE);
    expect(nextStage(1, 4)).toBe(1);
    expect(nextStage(1, 3)).toBe(1);
    expect(nextStage(1, 2)).toBe(0);
    expect(nextStage(0, 0)).toBe(0);
  });

  it('기억한 단계를 읽을 때 망가진 값은 0', () => {
    expect(parseStage(null)).toBe(0);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('{"stage":9}')).toBe(MAX_STAGE);
    expect(parseStage('{"stage":"x"}')).toBe(0);
    expect(parseStage('not json')).toBe(0);
  });
});
