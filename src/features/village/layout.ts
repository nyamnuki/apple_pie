import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import { festivalEnabled, shopBetween, type SnackShopId } from '../../data/map/route';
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
  | { kind: 'exitNorth'; id: string; to: RegionId | 'festival' | null; rect: Rect; door: Tile } // null: 길 끝 (지도로), festival: 천하제일 수학대회
  | { kind: 'exitSouth'; id: string; to: RegionId | null; rect: Rect; door: Tile } // null: 첫 마을 (지도로)
  | { kind: 'booth'; id: string; region: RegionId; stage: number; rect: Rect; door: Tile }; // 천하제일 수학대회 무대 (stage: 1부터)

// 걸어 다니는 장소: 마을 7곳 + 천하제일 수학대회
export type SceneId = RegionId | 'festival';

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
  region: SceneId;
  cheer: Tile[]; // 응원하는 친구들이 서는 자리 (수학대회만)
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
  // 길 끝(사과 과수원)의 위 출구는 천하제일 수학대회로 (켜져 있을 때), 아니면 지도로
  const next: RegionId | 'festival' | null = index + 1 < REGIONS.length ? REGIONS[index + 1].id : festivalEnabled() ? 'festival' : null;
  const prev = REGIONS[index - 1]?.id ?? null;
  const shop = next && next !== 'festival' ? shopBetween(region, next) : null;
  if (shop) places.push({ kind: 'shop', id: `shop-${shop.id}`, shopId: shop.id, rect: rectOf('S'), door: findLetter('s')[0] });
  else decor.push({ kind: 'well', rect: rectOf('S') });
  places.push({ kind: 'exitNorth', id: 'exit-north', to: next, rect: rectOf('N'), door: findLetter('N')[0] });
  places.push({ kind: 'exitSouth', id: 'exit-south', to: prev, rect: rectOf('X'), door: findLetter('X')[0] });

  const blocked = TEMPLATE.map((row) => [...row].map(isBlockedLetter));
  const ground = TEMPLATE.map((row) => row.replace(/[A-ESa-esNX]/g, (ch) => (/[a-esNX]/.test(ch) ? '#' : '.')));
  return { region, places, decor, blocked, ground, cheer: [] };
}

// ===== 천하제일 수학대회 =====
// 마을 길 끝(사과 과수원 위 출구)에서 걸어 들어오는 축제 광장. 돌 깔린 광장 양옆에 무대 천막 6개,
// 맨 위에 큰 무대(7번째 무대). 무대마다 그 마을 놀이 하나로 도전한다. 응원석(u)에는 친구들이 선다.
// 글자 뜻:  .  풀밭   #  돌 광장   T  나무   K  큰 무대(2줄×6칸)  k 그 앞
//          A~F 무대 천막(2×2)  a~f 그 앞   u 응원석(못 지나감)   X 아래 출구(사과 과수원·지도)
const FESTIVAL = [
  'TTKKKKKKTT',
  'TTKKKKKKTT',
  'T.u.k#.u.T',
  '.AA.##.BB.',
  '.AA.##.BB.',
  'u.a####b.u',
  '.CC.##.DD.',
  '.CC.##.DD.',
  'u.c####d.u',
  '.EE.##.FF.',
  '.EE.##.FF.',
  '..e####f..',
  'T.u.##.u.T',
  'TTT.XX.TTT',
] as const;
const BOOTH_SLOTS = ['A', 'B', 'C', 'D', 'E', 'F', 'K'] as const;

function letterIn(rows: readonly string[], ch: string): Tile[] {
  const out: Tile[] = [];
  rows.forEach((row, r) => [...row].forEach((x, c) => x === ch && out.push({ c, r })));
  return out;
}
function rectIn(rows: readonly string[], ch: string): Rect {
  const tiles = letterIn(rows, ch);
  const c = Math.min(...tiles.map((t) => t.c));
  const r = Math.min(...tiles.map((t) => t.r));
  return { c, r, w: Math.max(...tiles.map((t) => t.c)) - c + 1, h: Math.max(...tiles.map((t) => t.r)) - r + 1 };
}

export function festivalMap(): VillageMap {
  const places: Place[] = REGIONS.map((region, i) => {
    const slot = BOOTH_SLOTS[i];
    return { kind: 'booth', id: `booth-${region.id}`, region: region.id, stage: i + 1, rect: rectIn(FESTIVAL, slot), door: letterIn(FESTIVAL, slot.toLowerCase())[0] };
  });
  places.push({ kind: 'exitSouth', id: 'exit-south', to: REGIONS[REGIONS.length - 1].id, rect: rectIn(FESTIVAL, 'X'), door: letterIn(FESTIVAL, 'X')[0] });
  const blocked = FESTIVAL.map((row) => [...row].map((ch) => ch === 'T' || ch === 'u' || /[A-FK]/.test(ch)));
  const ground = FESTIVAL.map((row) => row.replace(/[A-FKu]/g, '.').replace(/[a-fkX]/g, '#'));
  return { region: 'festival', places, decor: [], blocked, ground, cheer: letterIn(FESTIVAL, 'u') };
}

export const sceneMap = (scene: SceneId) => (scene === 'festival' ? festivalMap() : villageMap(scene));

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
  // 수학대회에는 위 출구가 없다: 늘 아래 출구로 들어온다
  if (!map.places.some((p) => p.kind === 'exitNorth')) from = { ...from, fromNorth: false };
  // 출구 바로 안쪽 한 칸 (출구 위에 서 있으면 들어오자마자 '나가기' 안내가 떠서)
  const exit = map.places.find((p) => p.kind === (from.fromNorth ? 'exitNorth' : 'exitSouth'))!;
  return { c: exit.door.c, r: exit.door.r + (from.fromNorth ? 1 : -1) };
}
