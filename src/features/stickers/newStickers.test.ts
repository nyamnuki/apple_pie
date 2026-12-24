import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { OUTFITS_SEEN_KEY, SEEN_KEY, forgetSeen, markOutfitsSeen, markStickersSeen, unseenOutfits, unseenStickers } from './newStickers';

describe('새로 받은 스티커', () => {
  beforeEach(() => localStorage.clear());

  it('처음에는 지금 가진 스티커를 다 본 것으로 적는다 (이미 모은 것에 새로 표시가 쏟아지지 않게)', () => {
    expect(unseenStickers(['a', 'b'])).toEqual([]);
    expect(JSON.parse(localStorage.getItem(SEEN_KEY)!)).toEqual(['a', 'b']);
  });

  it('그 뒤 받은 스티커만 새로, 도감을 열면 사라진다', () => {
    unseenStickers(['a']);
    expect(unseenStickers(['a', 'b', 'c'])).toEqual(['b', 'c']);
    markStickersSeen(['a', 'b', 'c']);
    expect(unseenStickers(['a', 'b', 'c'])).toEqual([]);
  });

  it('가진 스티커가 줄면 본 목록도 줄어서, 다시 받으면 또 새로', () => {
    markStickersSeen(['a', 'b']);
    expect(unseenStickers(['a'])).toEqual([]);
    expect(unseenStickers(['a', 'b'])).toEqual(['b']);
  });

  it('백업에서 되살린 스티커와 옷은 다 본 것으로 시작하고, 그 뒤 받은 것만 새로', () => {
    unseenStickers([]); // 새 기기에서 먼저 열어 본 뒤
    unseenOutfits([]);
    forgetSeen();
    expect(unseenStickers(['a', 'b'])).toEqual([]);
    expect(unseenOutfits(['x'])).toEqual([]);
    expect(unseenStickers(['a', 'b', 'c'])).toEqual(['c']);
  });

  it('망가진 칸은 처음처럼', () => {
    localStorage.setItem(SEEN_KEY, '{oops');
    expect(unseenStickers(['a'])).toEqual([]);
    expect(unseenStickers(['a', 'b'])).toEqual(['b']);
  });
});

describe('루루 옷장 새 옷', () => {
  beforeEach(() => localStorage.clear());

  it('스티커와 따로 적고, 처음에는 열린 옷을 다 본 것으로', () => {
    expect(unseenOutfits(['acornCap'])).toEqual([]);
    expect(unseenOutfits(['acornCap', 'berryScarf'])).toEqual(['berryScarf']);
    markOutfitsSeen(['acornCap', 'berryScarf']);
    expect(unseenOutfits(['acornCap', 'berryScarf'])).toEqual([]);
    expect(JSON.parse(localStorage.getItem(OUTFITS_SEEN_KEY)!)).toEqual(['acornCap', 'berryScarf']);
    expect(localStorage.getItem(SEEN_KEY)).toBeNull();
  });
});
