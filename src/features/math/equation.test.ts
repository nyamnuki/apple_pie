import { describe, expect, it } from 'vitest';
import { equationOf, equationText, withoutPrefix } from './equation';

describe('더하기·빼기 식', () => {
  it('더하기와 빼기 장면을 식으로 옮긴다 (답을 모를 때는 ?)', () => {
    const sub = equationOf({ kind: 'subtract', item: 'blueberry', start: 14, remove: 6 }, true);
    expect(sub && equationText(sub)).toBe('14 - 6 = 8');
    const add = equationOf({ kind: 'add', item: 'frog', start: 9, add: 4 }, false);
    expect(add && equationText(add)).toBe('9 + 4 = ?');
  });

  it('다른 장면은 식이 없다', () => {
    expect(equationOf({ kind: 'count', item: 'apple', total: 5 }, true)).toBeNull();
  });

  it('정답 문장에서 칭찬 첫마디만 뺀다', () => {
    expect(withoutPrefix('맞아요! 14개에서 6개를 빼면 8개가 남아요.', '맞아요!')).toBe('14개에서 6개를 빼면 8개가 남아요.');
    expect(withoutPrefix('Yes! Great counting.', 'Yes!')).toBe('Great counting.');
    expect(withoutPrefix('다른 문장', '맞아요!')).toBe('다른 문장');
  });
});
