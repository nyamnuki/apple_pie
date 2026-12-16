import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import { shopBetween, type SnackShopId } from '../../data/map/route';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';

// ===== 걸어 다니는 마을 =====
// 마을마다 같은 틀(10칸 × 14줄)을 쓴다. 아래 출구로 들어와 가운데 길을 따라 걷고,
// 길 양옆의 배움터(놀이 하나에 한 채)와 간식가게 문 앞에 가면 들어갈 수 있다. 위 출구는 다음 마을로 가는 길.
//
// 글자 뜻:  .  풀밭(걸을 수 있음)   #  길   T  나무(못 지나감)   ~  연못(못 지나감)
//          A~E 배움터 자리(2×2, 못 지나감)  a~e 그 문 앞   S 간식가게 자리  s 그 문 앞
//          N 위 출구(다음 마을)  X 아래 출구(지도·앞 마을)
const TEMPLATE = [
  'TTT.NN.TTT',
  'T...##...T',
  '.AA.##.BB.',
  '.AA.##.BB.',
  '..a####b..',
  'T...##...T',
  '.CC.##.SS.',
  '.CC.##.SS.',
  '..c####s..',
  'T~..##...T',
  '.DD.##.EE.',
  '.DD.##.EE.',
  '..d####e..',
  'TTT.XX.TTT',
] as const;

export const COLS = TEMPLATE[0].length;
export const ROWS = TEMPLATE.length;

export interface Tile {
  c: number; // 칸 (왼쪽부터)
  r: number; // 줄 (위부터)
}
export const same = (a: Tile, b: Tile) => a.c === b.c && a.r === b.r;

const HALL_SLOTS = ['A', 'B', 'C', 'D', 'E'] as const;

// 장소: 들어갈 수 있는 곳. rect 는 그림이 차지하는 칸, door 는 루루가 서는 문 앞 칸
export type Place =
  | { kind: 'hall'; id: string; lessonId: LessonId; rect: Rect; door: Tile }
  | { kind: 'shop'; id: string; shopId: SnackShopId; rect: Rect; door: Tile }
  | { kind: 'exitNorth'; id: string; to: RegionId | null; rect: Rect; door: Tile } // null: 길 끝 (지도로)
  | { kind: 'exitSouth'; id: string; to: RegionId | null; rect: Rect; door: Tile }; // null: 첫 마을 (지도로)

export interface Rect {
  c: number;
  r: number;
  w: number;
  h: number;
}

// 꾸밈 그림 자리 (쓰지 않는 배움터 자리는 꽃밭, 간식가게가 없는 마을은 우물)
export interface Decor {
  kind: 'flowers' | 'well';
  rect: Rect;
}

export interface VillageMap {
  region: RegionId;
  places: Place[];
  decor: Decor[];
  blocked: boolean[][]; // [r][c]
  ground: string[]; // 그리기용 글자 줄 (자리 글자는 풀밭으로)
}

function findLetter(ch: string): Tile[] {
  const out: Tile[] = [];
  TEMPLATE.forEach((row, r) => [...row].forEach((x, c) => x === ch && out.push({ c, r })));
  return out;
}

function rectOf(ch: string): Rect {
  const tiles = findLetter(ch);
  const c = Math.min(...tiles.map((t) => t.c));
  const r = Math.min(...tiles.map((t) => t.r));
  return { c, r, w: Math.max(...tiles.map((t) => t.c)) - c + 1, h: Math.max(...tiles.map((t) => t.r)) - r + 1 };
}

const isBlockedLetter = (ch: string) => ch === 'T' || ch === '~' || /[A-ES]/.test(ch);

// 마을 하나의 지도를 만든다 (그 마을 놀이 순서대로 배움터 A, B, C… 에 배치)
export function villageMap(region: RegionId): VillageMap {
  const index = REGIONS.findIndex((r) => r.id === region);
  const lessons = LESSONS.filter((l) => l.region === region);
  if (lessons.length > HALL_SLOTS.length) throw new Error(`배움터 자리가 모자라요: ${region}`);
  const places: Place[] = [];
  const decor: Decor[] = [];
  HALL_SLOTS.forEach((slot, i) => {
    const lesson = lessons[i];
    if (lesson) places.push({ kind: 'hall', id: `hall-${lesson.id}`, lessonId: lesson.id, rect: rectOf(slot), door: findLetter(slot.toLowerCase())[0] });
    else decor.push({ kind: 'flowers', rect: rectOf(slot) });
  });
  const next = REGIONS[index + 1]?.id ?? null;
  const prev = REGIONS[index - 1]?.id ?? null;
  const shop = next ? shopBetween(region, next) : null;
  if (shop) places.push({ kind: 'shop', id: `shop-${shop.id}`, shopId: shop.id, rect: rectOf('S'), door: findLetter('s')[0] });
  else decor.push({ kind: 'well', rect: rectOf('S') });
  places.push({ kind: 'exitNorth', id: 'exit-north', to: next, rect: rectOf('N'), door: findLetter('N')[0] });
  places.push({ kind: 'exitSouth', id: 'exit-south', to: prev, rect: rectOf('X'), door: findLetter('X')[0] });

  const blocked = TEMPLATE.map((row) => [...row].map(isBlockedLetter));
  const ground = TEMPLATE.map((row) => row.replace(/[A-ESa-esNX]/g, (ch) => (/[a-esNX]/.test(ch) ? '#' : '.')));
  return { region, places, decor, blocked, ground };
}

export const isWalkable = (map: VillageMap, t: Tile) => t.r >= 0 && t.r < ROWS && t.c >= 0 && t.c < COLS && !map.blocked[t.r][t.c];

// 가장 짧은 길 (위·아래·왼쪽·오른쪽으로 한 칸씩). 시작 칸은 빼고 도착 칸까지. 못 가면 null
export function findPath(map: VillageMap, from: Tile, to: Tile): Tile[] | null {
  if (!isWalkable(map, to)) return null;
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
      if (!isWalkable(map, n) || seen.has(key(n))) continue;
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
export const placeAt = (map: VillageMap, t: Tile) => map.places.find((p) => same(p.door, t)) ?? null;

// 마을에 들어올 때 서는 곳: 지도·앞 마을에서 오면 아래 출구, 다음 마을에서 돌아오면 위 출구, 놀이를 마치면 그 배움터 문 앞
export function startTile(map: VillageMap, from: { lesson?: LessonId; fromNorth?: boolean } = {}): Tile {
  if (from.lesson) {
    const hall = map.places.find((p) => p.kind === 'hall' && p.lessonId === from.lesson);
    if (hall) return hall.door;
  }
  // 출구 바로 안쪽 한 칸 (출구 위에 서 있으면 들어오자마자 '나가기' 안내가 떠서)
  const exit = map.places.find((p) => p.kind === (from.fromNorth ? 'exitNorth' : 'exitSouth'))!;
  return { c: exit.door.c, r: exit.door.r + (from.fromNorth ? 1 : -1) };
}
