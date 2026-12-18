import { describe, expect, it } from 'vitest';
import { giftProgress } from './nextGift';

describe('giftProgress', () => {
  it('처음에는 첫 반려 친구(3장)까지 3칸', () => {
    expect(giftProgress(0)).toEqual({ gift: { kind: 'pet', id: 'duckling', at: 3 }, have: 0, need: 3 });
  });
  it('3장이면 다음은 도토리 모자(4장)까지 1칸', () => {
    expect(giftProgress(3)).toEqual({ gift: { kind: 'outfit', id: 'acornCap', at: 4 }, have: 0, need: 1 });
  });
  it('지난 선물부터 센다: 13장이면 11장 꽃 화관 뒤로 2장, 15장 친구까지 4칸', () => {
    expect(giftProgress(13)).toEqual({ gift: { kind: 'pet', id: 'owlet', at: 15 }, have: 2, need: 4 });
  });
  it('30장 이상이면 선물을 다 받아서 없다', () => {
    expect(giftProgress(30)).toBeNull();
    expect(giftProgress(42)).toBeNull();
  });
});
