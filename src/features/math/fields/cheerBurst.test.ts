import { describe, expect, it } from 'vitest';
import { cheerItems } from './CheerBurst';
import { answerOf } from '../answers';
import { LESSONS } from '../../../data/math/lessons';
import { lessonForPlay } from '../variation';

describe('맞혔을 때 모으는 물건', () => {
  it('세기·더하기는 그 물건을 모은다', () => {
    expect(cheerItems({ kind: 'count', item: 'apple', total: 10 })).toEqual({ item: 'apple', n: 10 });
    expect(cheerItems({ kind: 'add', item: 'frog', start: 8, add: 7 })).toEqual({ item: 'frog', n: 15 });
  });

  it('답이 물건의 개수가 아니거나 너무 많으면 문제 그림을 그대로 둔다', () => {
    expect(cheerItems({ kind: 'clock', hour: 3, half: false })).toBeNull();
    expect(cheerItems({ kind: 'makeTen', item: 'bee', have: 8 })).toBeNull();
    expect(cheerItems({ kind: 'share', item: 'frog', total: 14 })).toBeNull();
    expect(cheerItems({ kind: 'pattern', unit: ['leaf', 'mushroom', 'acorn'], shown: 8 })).toBeNull();
    expect(cheerItems({ kind: 'groups', item: 'pebble', groups: 5, size: 5, ones: 2 })).toBeNull();
  });

  it('모으는 물건의 개수는 언제나 답과 같다', () => {
    for (const lesson of LESSONS)
      for (const level of ['normal', 'hard'] as const)
        for (let boost = -1; boost <= 3; boost++)
          for (let p = 0; p < 30; p++) {
            const { apply } = lessonForPlay(lesson, p, level, boost);
            const pack = cheerItems(apply);
            if (pack) expect(pack.n, lesson.id).toBe(answerOf(apply));
          }
  });
});
