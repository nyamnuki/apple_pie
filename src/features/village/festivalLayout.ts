import { REGIONS } from '../../data/regions/regions';
import type { RegionId } from '../../types/resources';

// ===== 천하제일 수학대회 광장 =====
// 마을 길 끝(사과 과수원 이정표)이나 마을마다 그림 속 대회 천막에서 들어오는 축제 광장. 한 칸씩 걷는 도트 그림 장면이다.
// (마을 7곳은 수채화 그림 위를 이어서 걷는다: layout.ts·walk.ts. 광장은 아직 수채화 그림이 없어 2단계의 도트 광장을 그대로 쓴다)
// 돌 깔린 광장 양옆에 무대 천막 6개, 맨 위에 큰 무대(7번째 무대). 무대마다 그 마을 놀이 하나로 도전한다. 응원석(u)에는 친구들이 선다.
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

export const COLS = FESTIVAL[0].length;
export const ROWS = FESTIVAL.length;

export interface Tile {
  c: number; // 칸 (왼쪽부터)
  r: number; // 줄 (위부터)
}
export const same = (a: Tile, b: Tile) => a.c === b.c && a.r === b.r;

export interface Rect {
  c: number;
  r: number;
  w: number;
  h: number;
}

// 장소: 들어갈 수 있는 곳. rect 는 그림이 차지하는 칸, door 는 루루가 서는 문 앞 칸
export type PlazaPlace =
  | { kind: 'booth'; id: string; region: RegionId; stage: number; rect: Rect; door: Tile } // 무대 (stage: 1부터)
  | { kind: 'exitSouth'; id: string; to: RegionId; rect: Rect; door: Tile }; // 사과 과수원으로 (닫혀 있으면 지도로)

export interface PlazaMap {
  cheer: Tile[]; // 응원하는 친구들이 서는 자리
  places: PlazaPlace[];
  blocked: boolean[][]; // [r][c]
  ground: string[]; // 그리기용 글자 줄 (자리 글자는 풀밭·광장으로)
}

function letterIn(ch: string): Tile[] {
  const out: Tile[] = [];
  FESTIVAL.forEach((row, r) => [...row].forEach((x, c) => x === ch && out.push({ c, r })));
  return out;
}
function rectIn(ch: string): Rect {
  const tiles = letterIn(ch);
  const c = Math.min(...tiles.map((t) => t.c));
  const r = Math.min(...tiles.map((t) => t.r));
  return { c, r, w: Math.max(...tiles.map((t) => t.c)) - c + 1, h: Math.max(...tiles.map((t) => t.r)) - r + 1 };
}

export function festivalMap(): PlazaMap {
  const places: PlazaPlace[] = REGIONS.map((region, i) => {
    const slot = BOOTH_SLOTS[i];
    return { kind: 'booth', id: `booth-${region.id}`, region: region.id, stage: i + 1, rect: rectIn(slot), door: letterIn(slot.toLowerCase())[0] };
  });
  places.push({ kind: 'exitSouth', id: 'exit-south', to: REGIONS[REGIONS.length - 1].id, rect: rectIn('X'), door: letterIn('X')[0] });
  const blocked = FESTIVAL.map((row) => [...row].map((ch) => ch === 'T' || ch === 'u' || /[A-FK]/.test(ch)));
  const ground = FESTIVAL.map((row) => row.replace(/[A-FKu]/g, '.').replace(/[a-fkX]/g, '#'));
  return { places, blocked, ground, cheer: letterIn('u') };
}

export const isWalkable = (map: PlazaMap, t: Tile) => t.r >= 0 && t.r < ROWS && t.c >= 0 && t.c < COLS && !map.blocked[t.r][t.c];

// 가장 짧은 길 (위·아래·왼쪽·오른쪽으로 한 칸씩). 시작 칸은 빼고 도착 칸까지. 못 가면 null
export function findPath(map: PlazaMap, from: Tile, to: Tile): Tile[] | null {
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
export const placeAt = (map: PlazaMap, t: Tile) => map.places.find((p) => same(p.door, t)) ?? null;

// 광장에 들어올 때 서는 곳: 아래 출구 바로 안쪽 한 칸 (출구 위에 서 있으면 들어오자마자 '나가기' 안내가 떠서)
export function startTile(map: PlazaMap): Tile {
  const exit = map.places.find((p) => p.kind === 'exitSouth')!;
  return { c: exit.door.c, r: exit.door.r - 1 };
}
