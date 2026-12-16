import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import { festivalEnabled, shopBetween, type SnackShopId } from '../../data/map/route';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';
import { PAINTED_MAPS, type MapSpot } from './paintedMaps';
import { buildGrid, dist, findPath, nearestWalkable, toPt, type Pt, type WalkGrid } from './walk';

// ===== 걸어 다니는 마을 =====
// 마을마다 수채화 한 장(paintedMaps.ts) 위를 루루가 걷는다. 걸을 수 있는 곳은 그림 속 길뿐이고 (walk.ts),
// 길가의 배움터(놀이 하나에 한 채)·간식가게·이정표 앞에 서면 들어갈 수 있다.
// 아래 입구 = 앞 마을(첫 마을은 지도)로, 길 끝 이정표 = 다음 마을로. 사과 과수원의 이정표는 천하제일 수학대회 광장으로.
// 마을마다 그림 속 대회 천막도 수학대회 광장으로 이어진다 (광장은 FestivalScreen.tsx).
// 좌표: 장소의 spot 은 그림 위 자리(%), door 는 루루가 서는 길 위 점(walk.ts 의 u·v).

// 문 앞에 섰다고 보는 거리 (너비 % 단위)
export const AT_DIST = 6;
// 출구로 들어올 때 출구에서 이만큼 안쪽에 선다 (들어오자마자 '나가기' 안내가 뜨지 않게)
export const ENTRY_STEP = 12;

// 걸어 다니는 장소: 마을 7곳 + 천하제일 수학대회 광장
export type SceneId = RegionId | 'festival';

export type Place =
  | { kind: 'hall'; id: string; lessonId: LessonId; spot: MapSpot; door: Pt }
  | { kind: 'shop'; id: string; shopId: SnackShopId; spot: MapSpot; door: Pt }
  | { kind: 'contest'; id: string; spot: MapSpot; door: Pt } // 수학대회 천막: 천하제일 수학대회 광장으로 (꺼져 있으면 닫힘)
  | { kind: 'exitNorth'; id: string; to: RegionId | 'festival' | null; spot: MapSpot; door: Pt } // null: 길 끝 (지도로), festival: 수학대회 광장
  | { kind: 'exitSouth'; id: string; to: RegionId | null; spot: MapSpot; door: Pt }; // null: 첫 마을 (지도로)

export interface VillageMap {
  region: RegionId;
  places: Place[];
  grid: WalkGrid;
}

const door = (grid: WalkGrid, spot: MapSpot) => nearestWalkable(grid, toPt(spot));

// 마을 하나의 지도 (그 마을 놀이 순서대로 배움터 집에 배치)
export function villageMap(region: RegionId): VillageMap {
  const art = PAINTED_MAPS[region];
  const index = REGIONS.findIndex((r) => r.id === region);
  const lessons = LESSONS.filter((l) => l.region === region);
  if (lessons.length !== art.halls.length) throw new Error(`배움터 집 수가 놀이 수와 달라요: ${region}`);
  const grid = buildGrid(art.paths);
  const places: Place[] = lessons.map((lesson, i) => ({ kind: 'hall', id: `hall-${lesson.id}`, lessonId: lesson.id, spot: art.halls[i], door: door(grid, art.halls[i]) }));
  // 길 끝(사과 과수원)의 이정표는 천하제일 수학대회로 (켜져 있을 때), 아니면 지도로
  const next: RegionId | 'festival' | null = index + 1 < REGIONS.length ? REGIONS[index + 1].id : festivalEnabled() ? 'festival' : null;
  const prev = REGIONS[index - 1]?.id ?? null;
  const shop = next && next !== 'festival' ? shopBetween(region, next) : null;
  if (shop) places.push({ kind: 'shop', id: `shop-${shop.id}`, shopId: shop.id, spot: art.shop, door: door(grid, art.shop) });
  places.push({ kind: 'contest', id: 'contest', spot: art.contest, door: door(grid, art.contest) });
  places.push({ kind: 'exitNorth', id: 'exit-north', to: next, spot: art.sign, door: door(grid, art.sign) });
  const [ex, ey] = art.paths[0][0];
  const entrance = { x: ex, y: Math.min(ey, 96) };
  places.push({ kind: 'exitSouth', id: 'exit-south', to: prev, spot: entrance, door: door(grid, entrance) });
  return { region, places, grid };
}

// 지금 서 있는 곳이 어느 장소의 문 앞인지 (가장 가까운 문, AT_DIST 안)
// (수학대회 광장도 같은 방식이라 문(door)이 있는 장소면 무엇이든)
export function placeAt<P extends { door: Pt }>(map: { places: P[] }, p: Pt): P | null {
  let best: P | null = null;
  let bestD = AT_DIST;
  for (const place of map.places) {
    const d = dist(place.door, p);
    if (d <= bestD) {
      best = place;
      bestD = d;
    }
  }
  return best;
}

// 꺾은선을 따라 from 에서 d 만큼 간 점
export function along(from: Pt, points: Pt[], d: number): Pt {
  let at = from;
  let left = d;
  for (const q of points) {
    const seg = dist(at, q);
    if (seg >= left) return { u: at.u + ((q.u - at.u) * left) / seg, v: at.v + ((q.v - at.v) * left) / seg };
    left -= seg;
    at = q;
  }
  return at;
}

// 마을에 들어올 때 서는 곳: 지도·앞 마을에서 오면 아래 입구 안쪽, 다음 마을에서 돌아오면 이정표 안쪽,
// 놀이를 마치면 그 배움터 문 앞
export function startPoint(map: VillageMap, from: { lesson?: LessonId; fromNorth?: boolean } = {}): Pt {
  if (from.lesson) {
    const hall = map.places.find((p) => p.kind === 'hall' && p.lessonId === from.lesson);
    if (hall) return hall.door;
  }
  const exit = map.places.find((p) => p.kind === (from.fromNorth ? 'exitNorth' : 'exitSouth'))!;
  const other = map.places.find((p) => p.kind === (from.fromNorth ? 'exitSouth' : 'exitNorth'))!;
  return along(exit.door, findPath(map.grid, exit.door, other.door), ENTRY_STEP);
}
