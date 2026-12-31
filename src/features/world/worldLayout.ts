import { REGIONS } from '../../data/regions/regions';
import { SNACK_SHOPS, festivalEnabled, type SnackShopId } from '../../data/map/route';
import type { RegionId } from '../../types/resources';

// ===== 셈셈마을 큰 지도 (도트 RPG) =====
// 루루가 마을 7곳 사이 흙길을 한 칸씩 걷는다. 아래(출발 광장)에서 위(사과 과수원)로 길이 지그재그로 오른다.
// 마을 앞 문(대문)에 닿으면 그 마을로 들어가 놀이 유형을 고른다 (문제를 고르는 건 걷기가 아니라 목록).
// 길가에는 간식가게 3곳, 출발 광장에는 천하제일 수학대회 천막과 루루의 집.
// 아직 안 열린 마을은 대문 앞까지는 갈 수 있고(여는 법을 볼 수 있게), 그 위 길은 울타리로 막힌다.
// 칸 좌표: c = 왼쪽부터, r = 위부터. 그림은 paintWorld.ts, 화면은 WorldScreen.tsx.

export const COLS = 12;
export const BAND = 9; // 마을 하나가 차지하는 줄 수
const TOP = 2; // 맨 위 숲 (길 끝 너머)
const START = 6; // 맨 아래 출발 광장 줄 수
export const ROWS = TOP + REGIONS.length * BAND + START;

export interface Tile {
  c: number;
  r: number;
}
export const same = (a: Tile, b: Tile) => a.c === b.c && a.r === b.r;

export interface Rect {
  c: number;
  r: number;
  w: number;
  h: number;
}

export type WorldPlace =
  | { kind: 'village'; id: string; region: RegionId; index: number; rect: Rect; door: Tile; gate: Tile; side: 'left' | 'right' } // gate: 대문이 서는 칸 (문 바로 위)
  | { kind: 'shop'; id: string; shopId: SnackShopId; lower: RegionId; rect: Rect; door: Tile }
  | { kind: 'festival'; id: string; rect: Rect; door: Tile }
  | { kind: 'home'; id: string; rect: Rect; door: Tile };

export interface Sign {
  to: RegionId; // 이 길이 가는 마을
  tile: Tile; // 이정표가 서는 칸 (풀밭)
}

export interface WorldMap {
  road: boolean[][]; // [r][c] 흙길 (걸을 수 있는 곳의 바탕)
  places: WorldPlace[];
  signs: Sign[];
  bandTop: (index: number) => number; // 마을 index 의 맨 위 줄
  roadCol: (index: number) => number;
}

// 마을 i 의 길이 지나는 칸 (지그재그: 짝수 마을은 오른쪽, 홀수 마을은 왼쪽)
const roadColOf = (i: number) => (i % 2 === 0 ? 8 : 3);
// 마을 i 의 맨 위 줄 (첫 마을이 맨 아래)
const bandTopOf = (i: number) => TOP + (REGIONS.length - 1 - i) * BAND;
const START_ROW = TOP + REGIONS.length * BAND; // 출발 광장 맨 위 줄

let cached: WorldMap | null = null;

export function worldMap(): WorldMap {
  if (cached) return cached;
  const road = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));
  const dig = (c: number, r: number) => {
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) road[r][c] = true;
  };
  const line = (c0: number, r0: number, c1: number, r1: number) => {
    for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) dig(c, r);
  };
  const places: WorldPlace[] = [];
  const signs: Sign[] = [];
  const last = REGIONS.length - 1;

  REGIONS.forEach((region, i) => {
    const r0 = bandTopOf(i);
    const col = roadColOf(i);
    // 길: 이 마을 띠를 세로로 (맨 위 마을은 대문 갈림길까지만), 아래 줄에서 앞 마을 길과 가로로 잇는다
    line(col, i === last ? r0 + 4 : r0, col, r0 + BAND - 1);
    const below = i === 0 ? 8 : roadColOf(i - 1);
    line(below, r0 + BAND - 1, col, r0 + BAND - 1);
    // 마을: 길 반대편. 대문 앞 칸(door)에서 길까지 가로 샛길
    const side: 'left' | 'right' = col > COLS / 2 ? 'left' : 'right';
    const doorCol = side === 'left' ? 4 : 7;
    const door = { c: doorCol, r: r0 + 5 };
    line(doorCol, door.r, col, door.r);
    const rect = side === 'left' ? { c: 0, r: r0, w: 7, h: 5 } : { c: 5, r: r0, w: 7, h: 5 };
    places.push({ kind: 'village', id: `village-${region.id}`, region: region.id, index: i, rect, door, gate: { c: doorCol, r: r0 + 4 }, side });
    // 간식가게: 이 마을과 다음 마을 사이 (길 건너편, 띠 위쪽)
    const shop = SNACK_SHOPS.find((s) => s.between[0] === region.id);
    if (shop) {
      const sdoor = { c: side === 'left' ? col + 1 : col - 1, r: r0 + 2 };
      dig(sdoor.c, sdoor.r);
      // 가게 그림 (2×2칸): 문 바로 위, 길에서 먼 쪽으로
      places.push({ kind: 'shop', id: `shop-${shop.id}`, shopId: shop.id, lower: region.id, rect: { c: side === 'left' ? sdoor.c : sdoor.c - 1, r: r0, w: 2, h: 2 }, door: sdoor });
    }
    // 이정표: 다음 마을로 오르는 돌계단 바로 아래 길가, 마을 집들 쪽
    // (예전에는 계단을 다 올라 이미 다음 마을 안에 서 있어서, 달빛 숲 안에서 '달빛 숲 가는 길'이라고 했다)
    if (i < last) signs.push({ to: REGIONS[i + 1].id, tile: { c: side === 'left' ? col - 1 : col + 1, r: r0 + 3 } });
  });

  // 출발 광장: 첫 마을 길이 내려와 가로길과 만난다. 왼쪽 천하제일 수학대회 천막, 오른쪽 루루의 집
  const s0 = START_ROW;
  line(8, s0, 8, s0 + 3);
  line(2, s0 + 3, 10, s0 + 3);
  if (festivalEnabled()) places.push({ kind: 'festival', id: 'festival', rect: { c: 0, r: s0, w: 4, h: 3 }, door: { c: 2, r: s0 + 3 } });
  places.push({ kind: 'home', id: 'home', rect: { c: 9, r: s0 + 1, w: 3, h: 2 }, door: { c: 10, r: s0 + 3 } });

  cached = { road, places, signs, bandTop: bandTopOf, roadCol: roadColOf };
  return cached;
}

// 울타리를 칠 마을 (REGIONS 순서 번호): 열린 마을 가운데 가장 위 마을의 바로 다음, 그 마을이 잠겨 있으면.
// 보통은 '처음으로 잠긴 마을'과 같다. 어른 설정이나 옛 저장 때문에 아래 마을이 잠긴 채 위 마을이 열려 있으면,
// 열린 마을까지 걸어갈 수 있게 그 위에 친다 (잠긴 아래 마을은 지나가기만 하고 들어가지는 못한다).
export function fenceIndex(open: readonly boolean[]): number | null {
  const top = open.lastIndexOf(true);
  const next = top + 1;
  return next < open.length && !open[next] ? next : null;
}

// 울타리 마을이 있으면, 그 대문 갈림길 바로 위 길을 막는 울타리 칸
export function fenceTile(map: WorldMap, locked: number | null): Tile | null {
  if (locked === null) return null;
  return { c: map.roadCol(locked), r: map.bandTop(locked) + 4 };
}

export const inMap = (t: Tile) => t.r >= 0 && t.r < ROWS && t.c >= 0 && t.c < COLS;

export function isWalkable(map: WorldMap, t: Tile, fence: Tile | null): boolean {
  if (!inMap(t) || !map.road[t.r][t.c]) return false;
  // 울타리 칸과 그 위로는 못 간다 (울타리 너머)
  if (fence && t.r <= fence.r) return false;
  return true;
}

// 가장 짧은 길 (위·아래·왼쪽·오른쪽 한 칸씩). 시작 칸은 빼고 도착 칸까지. 못 가면 null
export function findPath(map: WorldMap, from: Tile, to: Tile, fence: Tile | null): Tile[] | null {
  if (!isWalkable(map, to, fence)) return null;
  if (same(from, to)) return [];
  const key = (t: Tile) => t.r * COLS + t.c;
  const prev = new Map<number, Tile>();
  const queue: Tile[] = [from];
  const seen = new Set([key(from)]);
  while (queue.length) {
    const cur = queue.shift()!;
    for (const [dc, dr] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const n = { c: cur.c + dc, r: cur.r + dr };
      if (!isWalkable(map, n, fence) || seen.has(key(n))) continue;
      seen.add(key(n));
      prev.set(key(n), cur);
      if (same(n, to)) {
        const path: Tile[] = [n];
        let p = cur;
        while (!same(p, from)) {
          path.unshift(p);
          p = prev.get(key(p))!;
        }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

// 지금 서 있는 칸이 어느 장소의 문 앞인지
export const placeAt = (map: WorldMap, t: Tile) => map.places.find((p) => same(p.door, t)) ?? null;

// 누른 곳에서 가장 가까운 걸을 수 있는 칸 (풀밭을 눌러도 그 옆 길로 걷게)
export function nearestWalkable(map: WorldMap, t: Tile, fence: Tile | null, reach = 2): Tile | null {
  let best: Tile | null = null;
  let bestD = Infinity;
  for (let r = t.r - reach; r <= t.r + reach; r++)
    for (let c = t.c - reach; c <= t.c + reach; c++) {
      const n = { c, r };
      if (!isWalkable(map, n, fence)) continue;
      const d = (c - t.c) ** 2 + (r - t.r) ** 2;
      if (d < bestD) {
        best = n;
        bestD = d;
      }
    }
  return best;
}
