import { describe, expect, it } from 'vitest';
import { newOutfit } from './outfits';

// 보상 화면 '루루 옷장에 새 옷': 이번 판 스티커로 문턱을 넘었을 때만
describe('newOutfit', () => {
  it('스티커 4장째에 도토리 모자, 넘지 않으면 없음', () => {
    expect(newOutfit(3, 4)?.id).toBe('acornCap');
    expect(newOutfit(4, 5)).toBeNull();
    expect(newOutfit(6, 7)?.id).toBe('berryScarf');
    expect(newOutfit(30, 30)).toBeNull();
  });
});
