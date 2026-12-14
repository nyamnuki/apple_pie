import { describe, expect, it } from 'vitest';
import { cheerItems } from './CheerBurst';

describe('맞혔을 때 모으는 물건', () => {
  it('세기·더하기는 그 물건을 모은다', () => {
    expect(cheerItems({ kind: 'count', item: 'apple', total: 10 })).toEqual({ item: 'apple', n: 10 });
    expect(cheerItems({ kind: 'add', item: 'frog', start: 8, add: 7 })).toEqual({ item: 'frog', n: 15 });
  });

  it('시계처럼 물건이 없으면 숫자만 보여 준다', () => {
    expect(cheerItems({ kind: 'clock', hour: 3, half: false })).toBeNull();
  });
});
