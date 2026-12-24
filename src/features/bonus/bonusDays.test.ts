import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { BONUS_DAYS_KEY, addBonusDay, clearBonusDays, readBonusDays } from './bonusDays';
import { DAY_LOG_KEY, clearDayLog, noteBonus } from '../wrapUp/dayLog';

describe('날마다 한 보너스 놀이', () => {
  beforeEach(() => store.clear());

  it('끝까지 할 때마다 그날에 하나씩, 두 주가 지난 날은 지운다', () => {
    addBonusDay(new Date(2026, 11, 10));
    noteBonus('quick', new Date(2026, 11, 23)); // 같은 놀이를 다시 해도 센다
    noteBonus('quick', new Date(2026, 11, 23));
    expect(readBonusDays()).toEqual({ '2026-12-10': 1, '2026-12-23': 2 });
    addBonusDay(new Date(2026, 11, 24));
    expect(readBonusDays()).toEqual({ '2026-12-23': 2, '2026-12-24': 1 });
  });

  it('망가진 값은 버리고, 지우면 오늘 기록과 함께 사라진다', () => {
    store.set(BONUS_DAYS_KEY, JSON.stringify({ '2026-12-24': 2, '2026-12-23': -1, '2026-12-22': 'x', oops: 3 }));
    expect(readBonusDays()).toEqual({ '2026-12-24': 2 });
    for (const bad of ['{', '[]', 'null', '3']) {
      store.set(BONUS_DAYS_KEY, bad);
      expect(readBonusDays(), bad).toEqual({});
    }
    noteBonus('balance');
    clearBonusDays();
    clearDayLog();
    expect(store.has(BONUS_DAYS_KEY) || store.has(DAY_LOG_KEY)).toBe(false);
  });
});
