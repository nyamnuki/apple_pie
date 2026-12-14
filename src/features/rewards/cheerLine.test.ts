import { describe, expect, it } from 'vitest';
import { cheerKey } from './cheerLine';

describe('짧은 칭찬', () => {
  it('세 마디를 돌아가며 고르고, 같은 판은 같다', () => {
    expect(cheerKey(0)).toBe('reward.cheer1');
    expect(cheerKey(1)).toBe('reward.cheer2');
    expect(cheerKey(2)).toBe('reward.cheer3');
    expect(cheerKey(3)).toBe('reward.cheer1');
    expect(cheerKey(0)).toBe(cheerKey(0));
  });
});
