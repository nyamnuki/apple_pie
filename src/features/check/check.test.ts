import { describe, expect, it } from 'vitest';
import { CHECK_NEED, checkPassed } from './check';

describe('짧은 확인', () => {
  it('힌트 없이 맞힌 것이 기준 이상이면 다음 마을', () => {
    expect(CHECK_NEED).toBe(3);
    expect(checkPassed(3)).toBe(true);
    expect(checkPassed(2)).toBe(false);
  });
});
