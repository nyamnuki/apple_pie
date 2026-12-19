import { describe, expect, it } from 'vitest';
import { RELOAD_GAP_MS, shouldReload } from './staleChunk';

describe('옛 조각을 못 받을 때 다시 열기', () => {
  it('처음이거나 오래전에 다시 열었으면 다시 연다', () => {
    expect(shouldReload(null, 1_000_000)).toBe(true);
    expect(shouldReload(1_000_000 - RELOAD_GAP_MS - 1, 1_000_000)).toBe(true);
    expect(shouldReload(Number.NaN, 1_000_000)).toBe(true);
  });

  it('바로 전에 다시 열었으면 또 열지 않는다 (되풀이 막기)', () => {
    expect(shouldReload(1_000_000 - 5_000, 1_000_000)).toBe(false);
  });

  it('기기 시계가 거꾸로 갔으면 다시 연다', () => {
    expect(shouldReload(2_000_000, 1_000_000)).toBe(true);
  });
});
