import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../data/regions/regions';
import { LESSONS } from '../../data/math/lessons';
import { SNACK_SHOPS } from '../../data/map/route';
import { AT_DIST, placeAt, startPoint, villageMap } from './layout';
import { PAINTED_MAPS } from './paintedMaps';
import { MAP_ASPECT, buildGrid, clearLine, countRegions, dist, findPath, isWalkable, nearestWalkable, stepMove, toPt } from './walk';

describe('걸어 다니는 마을', () => {
  it('마을마다 놀이 수만큼 배움터, 간식가게는 그 길목의 아래 마을에만', () => {
    for (const region of REGIONS) {
      const map = villageMap(region.id);
      const halls = map.places.filter((p) => p.kind === 'hall');
      expect(halls.map((h) => h.kind === 'hall' && h.lessonId)).toEqual(LESSONS.filter((l) => l.region === region.id).map((l) => l.id));
      const shops = map.places.filter((p) => p.kind === 'shop');
      expect(shops.length, region.id).toBe(SNACK_SHOPS.filter((s) => s.between[0] === region.id).length);
      expect(map.places.filter((p) => p.kind === 'contest')).toHaveLength(1);
    }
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

  it('모든 문 앞은 길 위, 장소 그림 가까이, 서로 떨어져 있고, 들어오는 곳에서 길로만 닿는다', () => {
    for (const region of REGIONS) {
      const map = villageMap(region.id);
      const start = startPoint(map);
      for (const place of map.places) {
        expect(isWalkable(map.grid, place.door), place.id).toBe(true);
        expect(dist(place.door, toPt(place.spot)), `${region.id} ${place.id}`).toBeLessThanOrEqual(10);
        expect(placeAt(map, place.door)).toBe(place);
        for (const other of map.places) if (other !== place) expect(dist(place.door, other.door), `${region.id} ${place.id}↔${other.id}`).toBeGreaterThan(AT_DIST);
        const path = findPath(map.grid, start, place.door);
        expect(path.length, `${region.id} → ${place.id}`).toBeGreaterThan(0);
        let at = start;
        for (const p of path) {
          expect(clearLine(map.grid, at, p), `${region.id} → ${place.id} 길 밖으로 나감`).toBe(true);
          at = p;
        }
        expect(dist(at, place.door)).toBeLessThan(0.01);
      }
    }
  });

  it('들어올 때는 출구 바로 안쪽에 서서 아무 장소 앞도 아니다, 놀이를 마치면 그 배움터 문 앞', () => {
    for (const region of REGIONS) {
      const map = villageMap(region.id);
      for (const from of [{}, { fromNorth: true }]) {
        const p = startPoint(map, from);
        expect(isWalkable(map.grid, p), region.id).toBe(true);
        expect(placeAt(map, p), `${region.id} ${JSON.stringify(from)}`).toBeNull();
      }
    }
    const map = villageMap('acornVillage');
    const hall = map.places.find((p) => p.kind === 'hall' && p.lessonId === 'addition1')!;
    expect(startPoint(map, { lesson: 'addition1' })).toEqual(hall.door);
  });

  it('장소 그림 자리가 서로 겹치지 않는다 (누르는 단추가 겹치지 않게)', () => {
    for (const region of REGIONS) {
      const m = PAINTED_MAPS[region.id];
      const spots = [...m.halls, m.shop, m.sign, m.contest, { x: m.paths[0][0][0], y: Math.min(m.paths[0][0][1], 96) }];
      for (let i = 0; i < spots.length; i++) {
        expect(spots[i].x, region.id).toBeGreaterThanOrEqual(8);
        expect(spots[i].x, region.id).toBeLessThanOrEqual(92);
        expect(spots[i].y, region.id).toBeGreaterThanOrEqual(4);
        expect(spots[i].y, region.id).toBeLessThanOrEqual(96);
        for (let j = i + 1; j < spots.length; j++) {
          const apart = Math.abs(spots[i].x - spots[j].x) >= 14 || Math.abs(spots[i].y - spots[j].y) >= 9;
          expect(apart, `${region.id} ${JSON.stringify(spots[i])} ${JSON.stringify(spots[j])}`).toBe(true);
        }
      }
    }
  });
});

describe('길 위로만 걷기', () => {
  const all = REGIONS.map((r) => ({ id: r.id, m: PAINTED_MAPS[r.id], g: buildGrid(PAINTED_MAPS[r.id].paths) }));

  it('마을마다 길이 한 덩어리로 이어져 있어 어디든 걸어갈 수 있다', () => {
    for (const { id, g } of all) expect(countRegions(g), id).toBe(1);
  });

  it('길 밖을 누르면 가장 가까운 길 위로 간다', () => {
    const { g } = all[0];
    expect(isWalkable(g, { u: 1, v: 1 })).toBe(false);
    expect(isWalkable(g, nearestWalkable(g, { u: 1, v: 1 }))).toBe(true);
  });

  it('방향키로 아무리 걸어도 집·담장·물 쪽 (길 밖)으로 나가지 않는다', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (const { id, m, g } of all) {
      const [x, y] = m.paths[0][0];
      let p = toPt({ x, y });
      for (let i = 0; i < 2000; i++) {
        p = stepMove(g, p, rand() * 1.5, rand() * 1.5);
        expect(isWalkable(g, p), id).toBe(true);
      }
    }
  });

  it('위 키만 누르고 있어도 비스듬한 길을 따라 올라간다 (모서리에 걸려 멈추지 않는다)', () => {
    for (const region of REGIONS) {
      const map = villageMap(region.id);
      const start = startPoint(map);
      let p = start;
      for (let i = 0; i < 300; i++) p = stepMove(map.grid, p, 0, -0.4);
      expect(isWalkable(map.grid, p), region.id).toBe(true);
      expect((start.v - p.v) / MAP_ASPECT, region.id).toBeGreaterThan(15);
    }
  });

  it('막힌 쪽으로 밀면 제자리에 선다', () => {
    const { g } = all[0];
    let p = nearestWalkable(g, { u: 66, v: 99 * MAP_ASPECT });
    for (let i = 0; i < 200; i++) p = stepMove(g, p, 0, 1);
    expect(isWalkable(g, p)).toBe(true);
    expect(p.v).toBeLessThan(100 * MAP_ASPECT);
  });
});

describe('천하제일 수학대회로 가는 길', () => {
  it('사과 과수원의 이정표가 수학대회로 이어진다', () => {
    const north = villageMap('appleOrchard').places.find((p) => p.kind === 'exitNorth');
    expect(north && north.kind === 'exitNorth' && north.to).toBe('festival');
  });

  it('마을마다 대회 천막이 하나 있다', () => {
    for (const r of REGIONS) expect(villageMap(r.id).places.filter((p) => p.kind === 'contest'), r.id).toHaveLength(1);
  });
});
