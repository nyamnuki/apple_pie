import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AGAIN_DAYS, BONUS_LAST_KEY, againIn, clearBonusLast, noteBonusLast, readBonusLast } from './again';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
const day = (d: number) => new Date(2026, 11, d, 15);

describe('오랜만에 다시 해 볼 덤 놀이', () => {
  it('일주일이 지난 것 가운데 가장 오래된 하나만 부른다', () => {
    noteBonusLast('starLine', day(5));
    noteBonusLast('cover', day(3));
    expect(againIn('moonlightForest', day(3 + AGAIN_DAYS - 1))).toBeNull();
    expect(againIn('moonlightForest', day(3 + AGAIN_DAYS))).toBe('cover');
    expect(againIn('moonlightForest', day(20))).toBe('cover');
    expect(againIn('crystalCave', day(20))).toBeNull(); // 해 본 적이 없거나 언제 했는지 모르는 마을
    noteBonusLast('cover', day(20));
    expect(againIn('moonlightForest', day(20))).toBe('starLine');
    noteBonusLast('starLine', day(20));
    expect(againIn('moonlightForest', day(20))).toBeNull();
    clearBonusLast();
    expect(store.size).toBe(0);
  });

  it('달과 해가 바뀌어도 날을 바로 센다', () => {
    noteBonusLast('coins', new Date(2026, 11, 28));
    expect(againIn('crystalCave', new Date(2027, 0, 3))).toBeNull();
    expect(againIn('crystalCave', new Date(2027, 0, 4))).toBe('coins');
  });

  it('망가진 기록은 버린다', () => {
    for (const bad of ['oops', 'null', '[1]', '3']) {
      store.set(BONUS_LAST_KEY, bad);
      expect(readBonusLast(), bad).toEqual({});
    }
    store.set(BONUS_LAST_KEY, '{"coins":"2026-12-01","nowhere":"2026-12-01","frog":5,"dots":"어제"}');
    expect(readBonusLast()).toEqual({ coins: '2026-12-01' });
  });
});
