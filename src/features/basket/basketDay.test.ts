import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { isBasketDay, markBasketDone } from './basket';
import { LESSONS } from '../../data/math/lessons';

const day = new Date(2026, 11, 17, 10);
const ids = LESSONS.filter((l) => l.area !== 'chain').map((l) => l.id);

// 오늘의 놀이 버튼, 큰 지도 화살표, 마을 안 '여기부터' 가 모두 같은 곳을 가리키도록 쓰는 판단
describe('바구니 날', () => {
  beforeEach(() => localStorage.clear());

  it('모두 해 본 아이(다시 해 보기)이고 바구니가 있으면 바구니 날', () => {
    expect(isBasketDay({ kind: 'review' }, ids, day)).toBe(true);
  });

  it('새 놀이가 남은 날, 바구니가 없을 때, 오늘의 놀이가 없을 때는 아니다', () => {
    expect(isBasketDay({ kind: 'new' }, ids, day)).toBe(false);
    expect(isBasketDay({ kind: 'review' }, ids.slice(0, 2), day)).toBe(false);
    expect(isBasketDay(null, ids, day)).toBe(false);
  });

  it('오늘 바구니를 다 채우면 그날은 아니고, 다음 날 다시 바구니 날', () => {
    markBasketDone(day);
    expect(isBasketDay({ kind: 'review' }, ids, day)).toBe(false);
    expect(isBasketDay({ kind: 'review' }, ids, new Date(2026, 11, 18, 10))).toBe(true);
  });
});
