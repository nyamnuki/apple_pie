import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../data/regions/regions';
import { SNACK_SHOPS } from '../../data/map/route';
import { COLS, ROWS, fenceIndex, fenceTile, findPath, isWalkable, nearestWalkable, placeAt, same, worldMap } from './worldLayout';
import { HEIGHT, WIDTH, doorsteps, isRoadDrawn, paintWorld } from './paintWorld';
import { isCrisp } from './WorldArt';
import { TILE } from './pixel';
import { OPPONENT_H, OPPONENT_OF, OPPONENT_W, paintOpponent } from './opponents';
import { LULU_H, LULU_SMILE, LULU_W, paintLulu } from './lulu';

const map = worldMap();
const home = map.places.find((p) => p.kind === 'home')!;
const villages = map.places.filter((p) => p.kind === 'village');

describe('셈셈마을 큰 지도', () => {
  it('마을 7곳이 아래에서 위로 차례대로, 대문은 모두 길 위', () => {
    expect(villages.map((v) => (v.kind === 'village' ? v.region : null))).toEqual(REGIONS.map((r) => r.id));
    for (let i = 1; i < villages.length; i++) expect(villages[i].door.r).toBeLessThan(villages[i - 1].door.r);
    for (const p of map.places) expect(map.road[p.door.r][p.door.c], p.id).toBe(true);
  });

  it('간식가게 3곳, 수학대회 천막, 집이 있고 문 자리가 겹치지 않는다', () => {
    expect(map.places.filter((p) => p.kind === 'shop')).toHaveLength(SNACK_SHOPS.length);
    expect(map.places.filter((p) => p.kind === 'festival')).toHaveLength(1);
    expect(home).toBeTruthy();
    const doors = map.places.map((p) => `${p.door.c},${p.door.r}`);
    expect(new Set(doors).size).toBe(doors.length);
    for (const p of map.places) expect(placeAt(map, p.door)).toBe(p);
  });

  it('그림 자리(건물)는 길을 덮지 않고 지도 안에 있다', () => {
    for (const p of map.places) {
      expect(p.rect.c >= 0 && p.rect.r >= 0 && p.rect.c + p.rect.w <= COLS && p.rect.r + p.rect.h <= ROWS, p.id).toBe(true);
      for (let r = p.rect.r; r < p.rect.r + p.rect.h; r++) for (let c = p.rect.c; c < p.rect.c + p.rect.w; c++) expect(map.road[r][c], `${p.id} ${c},${r}`).toBe(false);
    }
    for (const s of map.signs) expect(map.road[s.tile.r][s.tile.c], s.to).toBe(false);
  });

  it('모두 열렸으면 집에서 모든 문까지 걸어갈 수 있다', () => {
    for (const p of map.places) expect(findPath(map, home.door, p.door, null), p.id).not.toBeNull();
  });

  it('안 열린 마을이 있으면 그 대문 앞까지만 가고, 그 위로는 울타리에 막힌다', () => {
    for (let k = 1; k < REGIONS.length; k++) {
      const fence = fenceTile(map, k)!;
      villages.forEach((v, i) => {
        const path = findPath(map, home.door, v.door, fence);
        if (i <= k) expect(path, `${k}: ${v.id}`).not.toBeNull();
        else expect(path, `${k}: ${v.id}`).toBeNull();
      });
      // 열린 아랫마을의 간식가게는 갈 수 있다
      for (const shop of map.places) {
        if (shop.kind !== 'shop') continue;
        const lower = REGIONS.findIndex((r) => r.id === shop.lower);
        if (lower < k) expect(findPath(map, home.door, shop.door, fence), `${k}: ${shop.id}`).not.toBeNull();
      }
      expect(isWalkable(map, fence, fence)).toBe(false);
    }
  });

  it('풀밭을 누르면 가까운 길 칸을 찾는다', () => {
    const v = villages[0];
    const near = nearestWalkable(map, { c: v.door.c, r: v.door.r - 1 }, null)!;
    expect(near).toBeTruthy();
    expect(Math.abs(near.c - v.door.c) + Math.abs(near.r - v.door.r)).toBeLessThanOrEqual(2);
    expect(same(near, v.door) || map.road[near.r][near.c]).toBe(true);
  });

  it('지도 그림 크기는 칸 수 × 32점이고, 그릴 때마다 같다', () => {
    expect(WIDTH).toBe(COLS * TILE);
    expect(HEIGHT).toBe(ROWS * TILE);
    const a = paintWorld();
    expect(a.length).toBe(WIDTH * HEIGHT * 4);
    // 비어 있는 점이 없다 (땅이 다 칠해짐)
    let empty = 0;
    for (let i = 3; i < a.length; i += 4) if (a[i] === 0) empty++;
    expect(empty).toBe(0);
    expect(paintWorld()).toBe(a);
  });
});

describe('지도 그림이 한 곳처럼 이어진다 (2026-12-30, 느낌이 이상하다는 말)', () => {
  it('집에서 나선 길이 끊기지 않고 모든 문 앞과 걷는 칸까지 닿는다', () => {
    const seen = new Uint8Array(WIDTH * HEIGHT);
    const start = { x: home.door.c * TILE + 16, y: home.door.r * TILE + 16 };
    expect(isRoadDrawn(start.x, start.y)).toBe(true);
    const stack = [start.y * WIDTH + start.x];
    seen[stack[0]] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % WIDTH;
      const y = (i - x) / WIDTH;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT || seen[ny * WIDTH + nx] || !isRoadDrawn(nx, ny)) continue;
        seen[ny * WIDTH + nx] = 1;
        stack.push(ny * WIDTH + nx);
      }
    }
    // 문 앞 자리는 6점 안에 길이 있으면 닿은 것
    const near = (x: number, y: number, d: number) => {
      for (let yy = y - d; yy <= y + d; yy++) for (let xx = x - d; xx <= x + d; xx++) if (seen[yy * WIDTH + xx]) return true;
      return false;
    };
    const missed = doorsteps().filter((s) => !near(s.x, s.y, 6)).map((s) => s.id);
    expect(missed).toEqual([]);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (map.road[r][c]) expect(near(c * TILE + 16, r * TILE + 16, 3), `걷는 칸 ${c},${r}`).toBe(true);
  });

  it('이정표는 다음 마을 안이 아니라, 그 마을로 오르는 계단 아래 길가에 선다', () => {
    map.signs.forEach((s, i) => {
      expect(s.to).toBe(REGIONS[i + 1].id);
      expect(s.tile.r).toBeGreaterThanOrEqual(map.bandTop(i));
      expect(Math.abs(s.tile.c - map.roadCol(i))).toBe(1);
    });
  });

  it('지도는 화면의 진짜 점보다 작게 줄일 때만 부드럽게 (아이폰에서 흐릿하지 않게)', () => {
    expect(isCrisp(0.9, 3)).toBe(true);
    expect(isCrisp(0.9, 2)).toBe(true);
    expect(isCrisp(1, 1)).toBe(true);
    expect(isCrisp(0.8, 1)).toBe(false);
  });
});

describe('상대 친구와 루루 (도트)', () => {
  it('루루는 웃는 얼굴: 입꼬리가 입 가운데보다 위', () => {
    const xs = LULU_SMILE.map(([x]) => x);
    const ends = LULU_SMILE.filter(([x]) => x === Math.min(...xs) || x === Math.max(...xs));
    const middle = LULU_SMILE.filter(([x]) => x !== Math.min(...xs) && x !== Math.max(...xs));
    expect(Math.max(...ends.map(([, y]) => y))).toBeLessThan(Math.min(...middle.map(([, y]) => y)));
    // 귀 끝이 그림 밖으로 잘리지 않는다: 맨 윗줄에는 짙은 테두리만
    for (const f of ['down', 'up', 'left', 'right'] as const) {
      const px = paintLulu(f, 0);
      for (let x = 0; x < LULU_W; x++) if (px[x * 4 + 3]) expect([px[x * 4], px[x * 4 + 1], px[x * 4 + 2]], `${f} ${x}`).toEqual([46, 32, 24]);
    }
  });

  it('마을마다 다른 친구가 하나씩', () => {
    const ids = REGIONS.map((r) => OPPONENT_OF[r.id]);
    expect(new Set(ids).size).toBe(REGIONS.length);
    for (const id of ids) {
      const px = paintOpponent(id);
      expect(px.length).toBe(OPPONENT_W * OPPONENT_H * 4);
      let filled = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i] > 0) filled++;
      expect(filled, id).toBeGreaterThan(200);
    }
  });

  it('루루는 네 방향 × 두 걸음', () => {
    for (const f of ['down', 'up', 'left', 'right'] as const) for (const s of [0, 1] as const) expect(paintLulu(f, s).length).toBe(LULU_W * LULU_H * 4);
  });
});

describe('울타리를 칠 마을', () => {
  it('보통은 처음으로 잠긴 마을', () => {
    expect(fenceIndex([true, false, false, false, false, false, false])).toBe(1);
    expect(fenceIndex([true, true, true, false, false, false, false])).toBe(3);
  });
  it('모두 열렸으면 울타리 없음', () => {
    expect(fenceIndex([true, true, true, true, true, true, true])).toBeNull();
  });
  it('아래 마을이 잠긴 채 위 마을이 열려 있으면 열린 마을 위에 친다 (거기까지 걸어갈 수 있게)', () => {
    // 도토리 마을과 무지개 호수만 열림 → 사과 과수원(6번) 위가 아니라, 호수(5번) 다음 마을에
    expect(fenceIndex([true, false, false, false, false, true, false])).toBe(6);
    // 과수원까지 열렸으면 울타리 없음
    expect(fenceIndex([true, false, false, false, false, true, true])).toBeNull();
  });
  it('그렇게 쳐도 열린 위 마을 대문까지 가는 길이 있다', () => {
    const map = worldMap();
    const open = [true, false, false, false, false, true, true];
    const fence = fenceTile(map, fenceIndex(open));
    const from = map.places.find((p) => p.id === 'village-acornVillage')!.door;
    for (const i of [5, 6]) {
      const to = map.places.find((p) => p.kind === 'village' && p.region === REGIONS[i].id)!.door;
      expect(findPath(map, from, to, fence)).not.toBeNull();
    }
  });
});
