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

  it('출구는 앞뒤 마을로 이어지고, 길 끝은 수학대회, 처음은 지도로', () => {
    const ids = REGIONS.map((r) => r.id);
    ids.forEach((id, i) => {
      const map = villageMap(id);
      const north = map.places.find((p) => p.kind === 'exitNorth');
      const south = map.places.find((p) => p.kind === 'exitSouth');
      expect(north && north.kind === 'exitNorth' && north.to).toBe(ids[i + 1] ?? 'festival'); // 길 끝(사과 과수원) 위는 천하제일 수학대회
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

describe('천하제일 수학대회 광장', () => {
  it('마을마다 무대 하나 (7개), 아래 출구는 사과 과수원으로', async () => {
    const { festivalMap } = await import('./layout');
    const map = festivalMap();
    const booths = map.places.filter((p) => p.kind === 'booth');
    expect(booths.map((b) => b.kind === 'booth' && b.region)).toEqual(REGIONS.map((r) => r.id));
    expect(booths.map((b) => b.kind === 'booth' && b.stage)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const south = map.places.find((p) => p.kind === 'exitSouth');
    expect(south && south.kind === 'exitSouth' && south.to).toBe('appleOrchard');
    expect(map.places.some((p) => p.kind === 'exitNorth')).toBe(false);
    expect(map.cheer.length).toBeGreaterThanOrEqual(6);
  });

  it('입구에서 모든 무대 문 앞까지 걸어갈 수 있고, 무대·응원석은 못 지나간다', async () => {
    const { festivalMap } = await import('./layout');
    const map = festivalMap();
    const start = startTile(map, {});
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

  it('사과 과수원의 위 출구가 수학대회로 이어진다', () => {
    const north = villageMap('appleOrchard').places.find((p) => p.kind === 'exitNorth');
    expect(north && north.kind === 'exitNorth' && north.to).toBe('festival');
  });
});
