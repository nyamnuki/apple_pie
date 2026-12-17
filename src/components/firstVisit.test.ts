import { beforeEach, describe, expect, it } from 'vitest';

const data = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => data.get(k) ?? null,
  setItem: (k, v) => void data.set(k, String(v)),
  removeItem: (k) => void data.delete(k),
  clear: () => data.clear(),
};

import { FIRST_VISIT_KEY, isFirstVisit, markVisited, resetVisitMemory } from './firstVisit';
import { SAVE_KEY } from '../services/storage/gameSave';

describe('처음 보는 화면 안내', () => {
  beforeEach(() => {
    localStorage.clear();
    resetVisitMemory();
  });

  it('처음에는 안내하고, 한 번 본 화면은 다시 안내하지 않는다', () => {
    expect(isFirstVisit('workshop')).toBe(true);
    markVisited('workshop');
    expect(isFirstVisit('workshop')).toBe(false);
    expect(isFirstVisit('decorate')).toBe(true);
  });

  it('다시 열어도 (새 실행) 기억한다', () => {
    markVisited('festival');
    resetVisitMemory();
    expect(isFirstVisit('festival')).toBe(false);
  });

  it('망가진 기록이나 모르는 이름은 버린다', () => {
    localStorage.setItem(FIRST_VISIT_KEY, '{oops');
    expect(isFirstVisit('workshop')).toBe(true);
    localStorage.setItem(FIRST_VISIT_KEY, JSON.stringify(['decorate', 'nope', 3]));
    expect(isFirstVisit('decorate')).toBe(false);
    markVisited('workshop');
    expect(JSON.parse(localStorage.getItem(FIRST_VISIT_KEY)!)).toEqual(['decorate', 'workshop']);
  });

  it('진행 저장(mathTown.save)은 건드리지 않는다', () => {
    localStorage.setItem(SAVE_KEY, 'keep');
    markVisited('workshop');
    expect(localStorage.getItem(SAVE_KEY)).toBe('keep');
  });
});
