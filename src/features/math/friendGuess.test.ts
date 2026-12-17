import { describe, expect, it } from 'vitest';
import { friendGuess, friendOutcome, seedNumber } from './friendGuess';

describe('상대 친구의 예상', () => {
  it('같은 놀이·같은 판이면 언제나 같은 예상', () => {
    expect(friendGuess([3, 4, 5], 4, 'counting1:2')).toBe(friendGuess([3, 4, 5], 4, 'counting1:2'));
  });

  it('언제나 보기 가운데 하나를 고른다', () => {
    for (let i = 0; i < 50; i++) expect([6, 7, 8, 9]).toContain(friendGuess([6, 7, 8, 9], 7, `x:${i}`));
  });

  it('대부분 맞히고, 가끔 다르게 고른다', () => {
    let right = 0;
    for (let i = 0; i < 200; i++) if (friendGuess([1, 2, 3], 2, `lesson:${i}`) === 2) right++;
    expect(right).toBeGreaterThan(90);
    expect(right).toBeLessThan(170);
  });

  it('다르게 고를 때는 정답에 가까운 수', () => {
    for (let i = 0; i < 100; i++) {
      const g = friendGuess([2, 9, 10, 20], 9, `near:${i}`);
      expect([9, 10]).toContain(g);
    }
  });

  it('수가 아닌 보기도 고를 수 있다', () => {
    for (let i = 0; i < 30; i++) expect(['a', 'b', 'same']).toContain(friendGuess(['a', 'b', 'same'], 'b', `cmp:${i}`));
  });

  it('보기가 하나뿐이면 그 답', () => {
    expect(friendGuess([5], 5, 'one')).toBe(5);
  });

  it('씨앗 수는 0 이상', () => {
    expect(seedNumber('')).toBeGreaterThanOrEqual(0);
    expect(seedNumber('도토리')).toBeGreaterThanOrEqual(0);
  });

  it('결과: 둘 다 맞음, 친구만, 나만, 둘 다 다름', () => {
    expect(friendOutcome(3, 3, 3)).toBe('bothRight');
    expect(friendOutcome(2, 3, 3)).toBe('friendRight');
    expect(friendOutcome(3, 2, 3)).toBe('youRight');
    expect(friendOutcome(1, 2, 3)).toBe('bothOff');
  });
});
