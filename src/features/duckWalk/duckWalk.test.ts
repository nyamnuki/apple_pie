import { describe, expect, it } from 'vitest';
import { LONGEST, MAX_STAGE, ROUNDS, answerPath, nextStage, parseStage, roundId, runsOf, shortest, stepTo, walk, walkRounds, type WalkRound } from './duckWalk';

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
// 오리(0) . 돌 / . . 연못
const small: WalkRound = { cols: 3, rows: 2, start: 0, goal: 5, rocks: [2], apple: -1 };

describe('아기 오리 길 찾기', () => {
  it('단계마다 다른 판 5개, 모두 놓을 수 있는 화살표로 갈 수 있다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 200; seed++) {
        const rounds = walkRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(ROUNDS);
        expect(new Set(rounds.map(roundId)).size).toBe(ROUNDS);
        for (const r of rounds) {
          const path = answerPath(r)!;
          expect(walk(r, path).stop).toBe('home');
          expect(path.length).toBeLessThanOrEqual(LONGEST - 2);
          expect(path.length).toBeGreaterThanOrEqual(2);
          expect(new Set([r.start, r.goal, ...r.rocks, ...(r.apple < 0 ? [] : [r.apple])]).size).toBe(2 + r.rocks.length + (stage === 2 ? 1 : 0));
          // 사과 단계에서 곧장 가면 사과를 못 먹는다
          if (stage === 2) expect(walk(r, shortest(r, r.start, r.goal)!).stop).toBe('apple');
        }
        if (stage === 0) expect(rounds.map((r) => runsOf(answerPath(r)!).length)).toEqual([1, 1, 2, 2, 2]);
      }
  });

  it('돌과 판 끝에서 막히고, 덜 가거나 지나친 것을 안다', () => {
    expect(stepTo(small, 0, 'left')).toBeNull();
    expect(stepTo(small, 1, 'right')).toBeNull();
    expect(stepTo(small, 2, 'right')).toBeNull(); // 다음 줄로 넘어가지 않는다
    expect(walk(small, ['right', 'right', 'down'])).toEqual({ cells: [0, 1], stop: 'block' });
    expect(walk(small, ['right', 'down']).stop).toBe('short');
    expect(walk(small, ['right', 'down', 'right']).stop).toBe('home');
    expect(walk(small, ['down', 'right', 'right', 'left']).stop).toBe('past');
    expect(walk(small, []).stop).toBe('short');
    expect(walk({ ...small, apple: 1 }, ['down', 'right', 'right']).stop).toBe('apple');
    expect(walk({ ...small, apple: 1 }, ['right', 'down', 'right']).stop).toBe('home');
  });

  it('같은 쪽 화살표를 묶어 몇 칸인지 센다', () => {
    expect(runsOf(['right', 'right', 'down', 'right'])).toEqual([{ dir: 'right', n: 2 }, { dir: 'down', n: 1 }, { dir: 'right', n: 1 }]);
    expect(runsOf([])).toEqual([]);
    expect(shortest({ cols: 2, rows: 2, rocks: [1, 2] }, 0, 3)).toBeNull();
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
