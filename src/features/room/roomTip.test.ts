import { describe, expect, it } from 'vitest';
import { daysAway, newCraftable, newCraftableCount, roomTip, unplacedCount } from './roomTip';
import { createInitialGameState, type GameState } from '../../app/gameState';
import { DEFAULT_LAYOUT } from './roomState';

// 방에서 루루가 하는 말: 상황마다 알맞은 한 가지
const game = (over: Partial<GameState>): GameState => ({ ...createInitialGameState(), ...over });
const stats = (plays: number) => ({ counting1: { plays, firstTry: 0, hints: 0, lastPlayed: '2026-10-26T00:00:00Z' } });

describe('roomTip', () => {
  it('처음: 놀이를 해 보자', () => {
    expect(roomTip(createInitialGameState(), DEFAULT_LAYOUT)).toEqual({ key: 'room.tips.firstGame' });
  });

  it('새로 열린 마을이 있으면 가 보자', () => {
    expect(roomTip(game({ completedLessons: ['counting1', 'comparing1'] }), DEFAULT_LAYOUT)).toEqual({ key: 'room.tips.newRegion', regionKey: 'regions.moonlightForest' });
  });

  it('가방에 놓지 않은 가구가 있으면 놓아 보자', () => {
    const g = game({ completedLessons: ['counting1'], furniture: { ...createInitialGameState().furniture, toyChest: 1 } });
    expect(roomTip(g, DEFAULT_LAYOUT)).toEqual({ key: 'room.tips.place', nameKey: 'furniture.toyChest.name' });
  });

  it('재료가 있으면 만들 수 있는 가구를 알려 준다 (아직 없는 것부터)', () => {
    const tip = roomTip(game({ completedLessons: ['counting1'], resources: { acorn: 4, apple: 2 } }), DEFAULT_LAYOUT);
    expect(tip.key).toBe('room.tips.canCraft');
    expect(['furniture.forestBookshelf.name', 'furniture.mushroomStool.name', 'furniture.leafFrame.name', 'furniture.toyChest.name', 'furniture.appleBasket.name', 'furniture.acornGarland.name', 'furniture.cloverCushion.name']).toContain(tip.nameKey);
  });

  it('잠긴 마을 재료가 필요한 가구는 권하지 않는다', () => {
    const tip = roomTip(game({ completedLessons: ['counting1'], resources: { moonDew: 9, glowBranch: 9 } }), DEFAULT_LAYOUT);
    expect(tip.key).toMatch(/^room\.tips\.cozy/);
  });

  it('그 밖에는 다정한 말이 놀이 횟수에 따라 돌아간다', () => {
    const keys = [0, 1, 2, 3].map((n) => roomTip(game({ completedLessons: ['counting1'], lessonStats: stats(n) }), DEFAULT_LAYOUT, new Date('2026-10-26T12:00:00Z')).key);
    expect(keys).toEqual(['room.tips.cozy1', 'room.tips.cozy2', 'room.tips.cozy3', 'room.tips.cozy1']);
  });

  it('안 해 본 보너스 놀이는 다정한 말 차례에서 두 번에 한 번, 열린 마을 것만', () => {
    const at = (n: number, fresh: Parameters<typeof roomTip>[3]) => roomTip(game({ completedLessons: ['counting1'], lessonStats: stats(n) }), DEFAULT_LAYOUT, new Date('2026-10-26T12:00:00Z'), fresh);
    expect(at(2, ['acornVillage', 'sunnyMeadow'])).toEqual({ key: 'room.tips.bonus', regionKey: 'regions.acornVillage' });
    expect(at(1, ['acornVillage']).key).toBe('room.tips.cozy2');
    expect(at(2, ['sunnyMeadow']).key).toBe('room.tips.cozy3'); // 아직 안 열린 마을
    expect(at(2, []).key).toBe('room.tips.cozy3');
  });

  it('방 메뉴 수: 놓지 않은 가구 수와, 재료로 새로 만들 수 있는 가구 수', () => {
    expect(unplacedCount(createInitialGameState(), DEFAULT_LAYOUT)).toBe(0);
    const g = game({ completedLessons: ['counting1'], furniture: { ...createInitialGameState().furniture, toyChest: 2 } });
    expect(unplacedCount(g, DEFAULT_LAYOUT)).toBe(2);
    expect(newCraftableCount(createInitialGameState())).toBe(0);
    const rich = game({ completedLessons: ['counting1'], resources: { acorn: 4, apple: 2 } });
    const n = newCraftableCount(rich);
    expect(n).toBeGreaterThan(0);
    // 이미 가진 가구는 세지 않는다
    const tip = roomTip(rich, DEFAULT_LAYOUT);
    const id = tip.nameKey!.split('.')[1];
    expect(newCraftableCount({ ...rich, furniture: { ...rich.furniture, [id]: 1 } })).toBe(n - 1);
    // 잠긴 마을 재료만 있으면 0
    expect(newCraftableCount(game({ completedLessons: ['counting1'], resources: { moonDew: 9, glowBranch: 9 } }))).toBe(0);
  });
});

describe('newCraftable', () => {
  it('공방 탭의 점: 새로 만들 수 있는 가구 수와 같은 목록', () => {
    const rich = game({ completedLessons: ['counting1'], resources: { acorn: 4, apple: 2 } });
    expect(newCraftable(rich)).toHaveLength(newCraftableCount(rich));
    expect(newCraftable(createInitialGameState())).toEqual([]);
  });
});

describe('며칠 만에 돌아왔을 때', () => {
  const at = (d: string) => ({ counting1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: d } });
  const now = new Date(2026, 11, 20, 9);
  it('마지막 놀이부터 며칠인지 (기록이 없으면 0)', () => {
    expect(daysAway(game({}), now)).toBe(0);
    expect(daysAway(game({ lessonStats: at(new Date(2026, 11, 17, 21).toISOString()) }), now)).toBe(3);
    expect(daysAway(game({ lessonStats: at(new Date(2026, 11, 19, 23).toISOString()) }), now)).toBe(1);
  });

  it('3일 넘게 쉬었으면 반갑게 맞고, 놀이를 하면 다음 말로', () => {
    const away = game({ completedLessons: ['counting1', 'comparing1'], lessonStats: at(new Date(2026, 11, 16, 10).toISOString()) });
    expect(roomTip(away, DEFAULT_LAYOUT, now)).toEqual({ key: 'room.tips.welcomeBack' });
    const back = game({ completedLessons: ['counting1', 'comparing1'], lessonStats: at(new Date(2026, 11, 20, 8).toISOString()) });
    expect(roomTip(back, DEFAULT_LAYOUT, now).key).toBe('room.tips.newRegion');
  });

  it('오늘의 문제만 푼 날도 왔던 날로 친다', () => {
    const old = at(new Date(2026, 11, 10, 10).toISOString());
    expect(daysAway(game({ lessonStats: old, dailyDone: ['2026-12-19'] }), now)).toBe(1);
    expect(daysAway(game({ lessonStats: old, playDays: { '2026-12-18': 2 } }), now)).toBe(2);
    expect(daysAway(game({ lessonStats: old, dailyDone: ['2026-12-20'] }), now)).toBe(0);
    expect(daysAway(game({ lessonStats: old }), now)).toBe(10);
  });

  it('덤 놀이만 한 날도 왔던 날로 친다: 어제 덤 놀이를 했으면 오랜만이라고 하지 않는다', () => {
    const old = game({ completedLessons: ['counting1', 'comparing1'], lessonStats: at(new Date(2026, 11, 10, 10).toISOString()) });
    expect(daysAway(old, now, ['2026-12-19'])).toBe(1);
    expect(roomTip(old, DEFAULT_LAYOUT, now, [], ['2026-12-19']).key).not.toBe('room.tips.welcomeBack');
    expect(roomTip(old, DEFAULT_LAYOUT, now).key).toBe('room.tips.welcomeBack');
  });
});
