import { describe, expect, it } from 'vitest';
import { REACH, distanceTo, nearest, type Box } from './nearTap';

const box = (left: number, top: number, size = 24): Box => ({ left, top, right: left + size, bottom: top + size });

describe('살짝 빗나간 누름', () => {
  const row = [box(0, 0), box(30, 0), box(60, 0)];
  it('거리는 칸 안이면 0, 밖이면 가장 가까운 가장자리까지', () => {
    expect(distanceTo(10, 10, row[0])).toBe(0);
    expect(distanceTo(27, 10, row[0])).toBe(3);
    expect(distanceTo(27, 28, row[0])).toBe(5);
  });
  it('칸 사이를 누르면 더 가까운 칸', () => {
    expect(nearest(26, 10, row, [])).toBe(0);
    expect(nearest(28, 10, row, [])).toBe(1);
    expect(nearest(88, 30, row, [])).toBe(2);
  });
  it('이미 센 물건이 더 가까우면 아무것도 누르지 않는다', () => {
    expect(nearest(26, 10, row.slice(1), [row[0]])).toBe(-1);
    expect(nearest(28, 10, row.slice(1), [row[0]])).toBe(0);
  });
  it('멀리 누른 것은 그대로 둔다', () => {
    expect(nearest(10, 24 + REACH + 1, row, [])).toBe(-1);
    expect(nearest(10, 10, [], [])).toBe(-1);
  });
});
