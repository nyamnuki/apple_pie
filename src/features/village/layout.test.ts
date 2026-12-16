import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../data/regions/regions';
import { LESSONS } from '../../data/math/lessons';
import { SNACK_SHOPS } from '../../data/map/route';
import { COLS, ROWS, findPath, isWalkable, placeAt, startTile, villageMap } from './layout';

describe('걸어 다니는 마을', () => {
  it('마을마다 놀이 수만큼 배움터, 간식가게는 그 길목의 아래 마을에만', () => {
    for (const region of REGIONS) {
      const map = villageMap(region.id);
      const halls = map.places.filter((p) => p.kind === 'hall');
      expect(halls.map((h) => h.kind === 'hall' && h.lessonId)).toEqual(LESSONS.filter((l) => l.region === region.id).map((l) => l.id));
      const shops = map.places.filter((p) => p.kind === 'shop');
      expect(shops.length, region.id).toBe(SNACK_SHOPS.filter((s) => s.between[0] === region.id).length);
    }
    // 간식가게 3곳이 모두 어느 마을 안에 있다
    const all = REGIONS.flatMap((r) => villageMap(r.id).places.filter((p) => p.kind === 'shop'));
    expect(all).toHaveLength(SNACK_SHOPS.length);
  });

  it('출구는 앞뒤 마을로 이어지고, 길 끝과 처음은 지도로', () => {
    const ids = REGIONS.map((r) => r.id);
    ids.forEach((id, i) => {
      const map = villageMap(id);
      const north = map.places.find((p) => p.kind === 'exitNorth');
      const south = map.places.find((p) => p.kind === 'exitSouth');
      expect(north && north.kind === 'exitNorth' && north.to).toBe(ids[i + 1] ?? null);
      expect(south && south.kind === 'exitSouth' && south.to).toBe(ids[i - 1] ?? null);
    });
  });

  it('모든 문 앞은 걸을 수 있고, 들어오는 곳에서 걸어서 닿을 수 있다', () => {
    for (const region of REGIONS) {
      const map = villageMap(region.id);
      const start = startTile(map);
      for (const place of map.places) {
        expect(isWalkable(map, place.door), place.id).toBe(true);
        expect(findPath(map, start, place.door), `${region.id} ${place.id}`).not.toBeNull();
        expect(placeAt(map, place.door)).toBe(place);
      }
    }
  });

  it('건물·나무·연못은 지나갈 수 없고, 길은 한 칸씩 이어진다', () => {
    const map = villageMap('acornVillage');
    for (const place of map.places.filter((p) => p.kind === 'hall' || p.kind === 'shop')) {
      for (let r = place.rect.r; r < place.rect.r + place.rect.h; r++) for (let c = place.rect.c; c < place.rect.c + place.rect.w; c++) expect(isWalkable(map, { c, r })).toBe(false);
    }
    expect(isWalkable(map, { c: 0, r: 0 })).toBe(false); // 나무
    expect(isWalkable(map, { c: -1, r: 5 })).toBe(false); // 마을 밖
    expect(isWalkable(map, { c: COLS, r: 5 })).toBe(false);
    expect(isWalkable(map, { c: 1, r: ROWS })).toBe(false);
    const path = findPath(map, startTile(map), startTile(map, { fromNorth: true }))!;
    let at = startTile(map);
    for (const step of path) {
      expect(Math.abs(step.c - at.c) + Math.abs(step.r - at.r)).toBe(1);
      expect(isWalkable(map, step)).toBe(true);
      at = step;
    }
    expect(findPath(map, startTile(map), { c: 1, r: 2 })).toBeNull(); // 건물 안으로는 못 감
    expect(findPath(map, startTile(map), startTile(map))).toEqual([]);
  });

  it('놀이를 마치고 돌아오면 그 배움터 문 앞에 선다', () => {
    const map = villageMap('acornVillage');
    const hall = map.places.find((p) => p.kind === 'hall' && p.lessonId === 'addition1')!;
    expect(startTile(map, { lesson: 'addition1' })).toEqual(hall.door);
  });
});
