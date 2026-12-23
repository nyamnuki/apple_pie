import { describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { addPlayTime, countingIsNew, playMinutes, playTimeSince, readPlayTime, savePlayTime, PLAY_TIME_KEY, PLAY_TIME_SINCE_KEY, KEEP_DAYS } from './playTime';

describe('놀이 시간', () => {
  const now = new Date(2026, 11, 18, 20);

  it('오늘에 더하고 오래된 날은 지운다', () => {
    let log = addPlayTime({ '2026-11-01': 600, '2026-12-17': 120 }, 90, now);
    log = addPlayTime(log, 30, now);
    expect(log).toEqual({ '2026-12-17': 120, '2026-12-18': 120 });
    expect(Object.keys(addPlayTime({}, 1, now))).toHaveLength(1);
    expect(KEEP_DAYS).toBeGreaterThanOrEqual(7);
  });

  it('오늘과 최근 7일을 분으로 (조금이라도 놀았으면 1분)', () => {
    const log = { '2026-12-18': 20, '2026-12-15': 600, '2026-12-12': 300, '2026-12-11': 9999 };
    expect(playMinutes(log, now)).toEqual({ today: 1, week: 15 });
    expect(playMinutes({}, now)).toEqual({ today: 0, week: 0 });
  });

  it('망가진 값은 버린다', () => {
    localStorage.setItem(PLAY_TIME_KEY, JSON.stringify({ '2026-12-18': 30, bad: 5, '2026-12-17': -3, '2026-12-16': 'x' }));
    expect(readPlayTime()).toEqual({ '2026-12-18': 30 });
    localStorage.setItem(PLAY_TIME_KEY, '[1,2]');
    expect(readPlayTime()).toEqual({});
    localStorage.setItem(PLAY_TIME_KEY, '{');
    expect(readPlayTime()).toEqual({});
  });
});

describe('놀이 시간을 처음 센 날', () => {
  const now = new Date(2026, 11, 20, 9);
  it('처음 적을 때 한 번만 남고, 일주일이 지나면 새로 센 것이 아니다', () => {
    localStorage.removeItem(PLAY_TIME_SINCE_KEY);
    savePlayTime(30, new Date(2026, 11, 18, 9));
    savePlayTime(30, now);
    expect(playTimeSince()).toBe('2026-12-18');
    expect(countingIsNew('2026-12-18', now)).toBe(true);
    expect(countingIsNew('2026-12-14', now)).toBe(false); // 지난 7일의 첫날
    expect(countingIsNew('2026-12-15', now)).toBe(true);
    expect(countingIsNew(null, now)).toBe(true);
  });
});
