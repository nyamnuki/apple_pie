import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../data/regions/regions';
import { AT_DIST, placeAt } from './layout';
import { festivalMap, startPoint } from './festivalLayout';
import { clearLine, countRegions, dist, findPath, isWalkable, toPt } from './walk';

describe('천하제일 수학대회 광장 (수채화 그림 위 걷기)', () => {
  it('마을마다 무대 하나 (7개), 아래 출구는 사과 과수원으로', () => {
    const map = festivalMap();
    const booths = map.places.filter((p) => p.kind === 'booth');
    expect(booths.map((b) => b.kind === 'booth' && b.region)).toEqual(REGIONS.map((r) => r.id));
    expect(booths.map((b) => b.kind === 'booth' && b.stage)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const south = map.places.find((p) => p.kind === 'exitSouth');
    expect(south && south.kind === 'exitSouth' && south.to).toBe('appleOrchard');
    expect(map.cheer.length).toBeGreaterThanOrEqual(6);
  });

  it('길은 한 덩어리, 들어오는 곳에서 모든 무대 문 앞까지 길로만 닿는다', () => {
    const map = festivalMap();
    expect(countRegions(map.grid)).toBe(1);
    const start = startPoint(map);
    expect(isWalkable(map.grid, start)).toBe(true);
    expect(placeAt(map, start)).toBeNull();
    for (const place of map.places) {
      expect(isWalkable(map.grid, place.door), place.id).toBe(true);
      expect(dist(place.door, toPt(place.spot)), place.id).toBeLessThanOrEqual(22); // 천막·큰 무대 바로 앞 돌길
      expect(placeAt(map, place.door)).toBe(place);
      for (const other of map.places) if (other !== place) expect(dist(place.door, other.door), `${place.id}↔${other.id}`).toBeGreaterThan(AT_DIST);
      const path = findPath(map.grid, start, place.door);
      expect(path.length, place.id).toBeGreaterThan(0);
      let at = start;
      for (const p of path) {
        expect(clearLine(map.grid, at, p), `${place.id} 길 밖으로 나감`).toBe(true);
        at = p;
      }
      expect(dist(at, place.door)).toBeLessThan(0.01);
    }
  });

  it('응원하는 친구들은 길 밖에 서서 루루 길을 막지 않는다', () => {
    const map = festivalMap();
    for (const s of map.cheer) expect(isWalkable(map.grid, toPt(s)), JSON.stringify(s)).toBe(false);
  });
});
