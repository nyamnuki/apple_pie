import { beforeEach, describe, expect, it } from 'vitest';
import { firstTimeToday, resetHeardMemory, HEARD_KEY } from './dailyRead';

// 브라우저 저장소를 메모리로 흉내 낸다 (시험은 node 에서 돈다)
const data = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => data.get(k) ?? null,
  setItem: (k, v) => void data.set(k, String(v)),
  removeItem: (k) => void data.delete(k),
  clear: () => data.clear(),
};

describe('화면 안내는 하루에 한 번만 저절로', () => {
  beforeEach(() => {
    localStorage.clear();
    resetHeardMemory();
  });

  it('같은 날 같은 화면은 처음 한 번만, 다른 화면은 따로', () => {
    const day = new Date(2026, 11, 17, 9);
    expect(firstTimeToday('room:ko', day)).toBe(true);
    expect(firstTimeToday('room:ko', day)).toBe(false);
    expect(firstTimeToday('map:ko', day)).toBe(true);
  });

  it('다음 날이면 다시 읽는다, 다시 열어도 (기억은 따로 된 칸에)', () => {
    expect(firstTimeToday('room:ko', new Date(2026, 11, 17, 9))).toBe(true);
    resetHeardMemory(); // 앱을 다시 연 것처럼
    expect(firstTimeToday('room:ko', new Date(2026, 11, 17, 20))).toBe(false);
    expect(firstTimeToday('room:ko', new Date(2026, 11, 18, 8))).toBe(true);
  });

  it('망가진 기록이 있어도 멈추지 않는다', () => {
    localStorage.setItem(HEARD_KEY, '{oops');
    expect(firstTimeToday('room:ko', new Date(2026, 11, 17))).toBe(true);
  });
});
