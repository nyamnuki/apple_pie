import { describe, expect, it } from 'vitest';
import { isNewAsk } from './newAsk';

describe('묻는 말이 바뀐 문제', () => {
  it('첫 문제와, 앞 문제와 묻는 것이 다른 문제만', () => {
    const rounds = [{ ask: 'two' }, { ask: 'two' }, { ask: 'half' }, { ask: 'two' }, { ask: 'two' }];
    expect(rounds.map((_, i) => isNewAsk(rounds, i, (r) => r.ask))).toEqual([true, false, true, true, false]);
  });
});
