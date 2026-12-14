import { describe, expect, it } from 'vitest';
import { FIRST_LESSON, isNewChild } from './firstPlay';

describe('처음 오는 아이', () => {
  it('끝낸 놀이가 없으면 사과 세기로 바로 간다', () => {
    expect(FIRST_LESSON).toBe('counting1');
    expect(isNewChild([])).toBe(true);
  });

  it('한 번이라도 끝낸 아이는 지금처럼 방으로 간다', () => {
    expect(isNewChild(['counting1'])).toBe(false);
  });
});
