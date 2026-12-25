import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { SCREENS, bonusesIn } from './bonus';
import { BONUS_GIFT_KEY, clearBonusGift, giftFor, giftedToday, takeGift } from './gift';
import { getResource } from '../../data/resources/resources';
import { REGIONS } from '../../data/regions/regions';
import { createInitialGameState, gameReducer } from '../../app/gameState';
import type { BonusScreen } from '../../app/screens';

const TODAY = new Date(2026, 11, 26, 9);
const TOMORROW = new Date(2026, 11, 27, 9);

describe('보너스 놀이의 작은 선물', () => {
  beforeEach(() => store.clear());

  it('모든 보너스 놀이가 그 마을에서 흔히 나는 재료를 준다', () => {
    for (const region of REGIONS)
      for (const { screen } of bonusesIn(region.id)) {
        const def = getResource(giftFor(screen)!);
        expect(def.region).toBe(region.id);
        expect(def.rare).toBe(false);
      }
    expect([...SCREENS].filter((s) => giftFor(s as BonusScreen) === null)).toEqual([]);
  });

  it('놀이마다 하루에 한 번. 다음 날에는 다시 준다', () => {
    expect(takeGift('quick', TODAY)).toBe(true);
    expect(takeGift('quick', TODAY)).toBe(false);
    expect(takeGift('pie', TODAY)).toBe(true);
    expect(giftedToday(TODAY)).toEqual(['quick', 'pie']);
    expect(giftedToday(TOMORROW)).toEqual([]);
    expect(takeGift('quick', TOMORROW)).toBe(true);
    expect(giftedToday(TOMORROW)).toEqual(['quick']);
    clearBonusGift();
    expect(store.size).toBe(0);
  });

  it('망가진 기록은 없는 것으로 본다', () => {
    for (const bad of ['', 'x', 'null', '[]', '{"date":"2026-12-26"}', '{"date":"2026-12-26","screens":"quick"}']) {
      store.set(BONUS_GIFT_KEY, bad);
      expect(giftedToday(TODAY)).toEqual([]);
    }
    store.set(BONUS_GIFT_KEY, JSON.stringify({ date: '2026-12-26', screens: ['quick', 'nope', 3] }));
    expect(giftedToday(TODAY)).toEqual(['quick']);
  });

  it('게임에는 재료의 수만 늘어난다', () => {
    const before = createInitialGameState();
    const after = gameReducer(gameReducer(before, { type: 'gift', resource: 'acorn' }), { type: 'gift', resource: 'acorn' });
    expect(after).toEqual({ ...before, resources: { acorn: 2 } });
  });
});
