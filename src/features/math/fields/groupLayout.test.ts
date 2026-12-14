import { describe, expect, it } from 'vitest';
import { groupsNeedStack } from './AddField';

describe('더하기 묶음과 + 기호', () => {
  it('한 줄에 다 들어가면 가로, 넘치면 세로로 기호를 두 묶음 사이에 둔다', () => {
    expect(groupsNeedStack([320, 36, 280], 12, 700)).toBe(false);
    expect(groupsNeedStack([320, 36, 408], 12, 704)).toBe(true);
    expect(groupsNeedStack([300, 36, 300], 12, 320)).toBe(true);
  });

  it('묶음이 하나면 세로로 쌓지 않는다', () => {
    expect(groupsNeedStack([320], 12, 200)).toBe(false);
    expect(groupsNeedStack([], 12, 400)).toBe(false);
  });
});
