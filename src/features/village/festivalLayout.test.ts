import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../data/regions/regions';
import { COLS, ROWS, festivalMap, findPath, isWalkable, placeAt, startTile } from './festivalLayout';

describe('천하제일 수학대회 광장', () => {
  it('마을마다 무대 하나 (7개), 아래 출구는 사과 과수원으로', () => {
    const map = festivalMap();
    const booths = map.places.filter((p) => p.kind === 'booth');
    expect(booths.map((b) => b.kind === 'booth' && b.region)).toEqual(REGIONS.map((r) => r.id));
    expect(booths.map((b) => b.kind === 'booth' && b.stage)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const south = map.places.find((p) => p.kind === 'exitSouth');
    expect(south && south.kind === 'exitSouth' && south.to).toBe('appleOrchard');
    expect(map.cheer.length).toBeGreaterThanOrEqual(6);
  });

  it('입구에서 모든 무대 문 앞까지 걸어갈 수 있고, 무대·응원석은 못 지나간다', () => {
    const map = festivalMap();
    const start = startTile(map);
    expect(start).toEqual({ c: 4, r: 12 });
    for (const p of map.places) {
      expect(findPath(map, start, p.door), p.id).not.toBeNull();
      expect(placeAt(map, p.door)?.id).toBe(p.id);
      for (let r = p.rect.r; r < p.rect.r + p.rect.h; r++) for (let c = p.rect.c; c < p.rect.c + p.rect.w; c++) if (p.kind === 'booth') expect(isWalkable(map, { c, r })).toBe(false);
    }
    for (const t of map.cheer) expect(isWalkable(map, t)).toBe(false);
    expect(map.ground).toHaveLength(ROWS);
    for (const row of map.ground) expect(row).toHaveLength(COLS);
  });
});
