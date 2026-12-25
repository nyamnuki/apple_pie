import { beforeEach, describe, expect, it } from 'vitest';
import { itemsNow, needsRescue, putBack, usable } from './safeCopy';
import { SAVE_KEY, saveGame } from './gameSave';
import { createInitialGameState } from '../../app/gameState';
import { DEFAULT_LAYOUT } from '../../features/room/roomState';

const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
});

describe('진행 상황의 두 번째 사본', () => {
  it('이 앱의 칸만 담고, 게임 저장이 비어 있으면 담지 않는다', () => {
    data.set('mathTown.quickLook', '{"stage":2}');
    data.set('other', 'x');
    expect(itemsNow()).toBeNull();
    saveGame(createInitialGameState(), DEFAULT_LAYOUT);
    expect(Object.keys(itemsNow()!).sort()).toEqual(['mathTown.quickLook', SAVE_KEY].sort());
  });
  it('비어 있는 칸에만 도로 넣는다', () => {
    saveGame(createInitialGameState(), DEFAULT_LAYOUT);
    data.set('mathTown.quickLook', '{"stage":2}');
    const items = usable(JSON.parse(JSON.stringify(itemsNow())))!;
    data.delete(SAVE_KEY);
    data.set('mathTown.quickLook', '{"stage":1}');
    expect(needsRescue()).toBe(true);
    expect(putBack(items)).toBe(1);
    expect(data.get('mathTown.quickLook')).toBe('{"stage":1}');
    expect(needsRescue()).toBe(false);
  });
  it('읽을 수 없는 저장은 되살릴 때이고, 읽을 수 없는 사본은 쓰지 않는다', () => {
    data.set(SAVE_KEY, '{망가짐');
    expect(needsRescue()).toBe(true);
    for (const bad of [null, 'x', [], {}, { [SAVE_KEY]: 3 }, { [SAVE_KEY]: '{망가짐' }]) expect(usable(bad)).toBeNull();
  });
});
