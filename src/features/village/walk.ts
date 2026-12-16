import type { MapSpot } from './paintedMaps';

// ===== 마을 안을 걸어 다니기 =====
// 마을 그림 위에서 루루가 다닐 수 있는 곳은 '길'뿐이다. 길은 paintedMaps.ts 에 꺾은선(paths)으로 적고,
// 선 둘레로 일정한 폭(WALK_RADIUS)만큼이 걸을 수 있는 땅이다. 담장·나무·집·물가는 그 밖이라 지나가지 못한다.
//
// 좌표: 지도 좌표는 그림 너비·높이에 대한 % 다. 거리를 바르게 재려고 안에서는 '너비 % 단위'로 바꾼다.
//   u = x (0~100), v = y × (그림 높이 / 너비)  → 그림이 756×1344 라서 v 는 0~177.8
// 계산은 작은 칸(GRID_CELL) 격자로 한다. 칸 가운데가 길 폭 안에 있으면 걸을 수 있는 칸.

export const MAP_ASPECT = 1344 / 756; // 그림 높이 / 너비
export const WALK_RADIUS = 5; // 길 폭의 절반 (너비 % 단위)
export const GRID_CELL = 2; // 격자 한 칸 (너비 % 단위)
export const NEAR_DIST = 10; // 이만큼 가까이 가면 말풍선이 뜬다

export interface Pt {
  u: number;
  v: number;
}

export type Polyline = [number, number][]; // [x%, y%] 점들

export interface WalkGrid {
  cols: number;
  rows: number;
  open: Uint8Array; // 1 = 걸을 수 있는 칸
  segs: [Pt, Pt][]; // 길 가운데 선 (방향키로 걸을 때 길을 따라가게)
}

export const toPt = (s: MapSpot): Pt => ({ u: s.x, v: s.y * MAP_ASPECT });
export const toSpot = (p: Pt): MapSpot => ({ x: p.u, y: p.v / MAP_ASPECT });
export const dist = (a: Pt, b: Pt) => Math.hypot(a.u - b.u, a.v - b.v);

function segDist(p: Pt, a: Pt, b: Pt) {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const len2 = du * du + dv * dv;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.u - a.u) * du + (p.v - a.v) * dv) / len2));
  return Math.hypot(p.u - (a.u + t * du), p.v - (a.v + t * dv));
}

export function buildGrid(paths: Polyline[], radius = WALK_RADIUS): WalkGrid {
  const cols = Math.ceil(100 / GRID_CELL);
  const rows = Math.ceil((100 * MAP_ASPECT) / GRID_CELL);
  const open = new Uint8Array(cols * rows);
  const segs: [Pt, Pt][] = [];
  for (const line of paths) {
    const pts = line.map(([x, y]) => toPt({ x, y }));
    if (pts.length === 1) segs.push([pts[0], pts[0]]);
    for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = cellCenter(c, r);
      if (segs.some(([a, b]) => segDist(p, a, b) <= radius)) open[r * cols + c] = 1;
    }
  }
  return { cols, rows, open, segs };
}

const cellCenter = (c: number, r: number): Pt => ({ u: (c + 0.5) * GRID_CELL, v: (r + 0.5) * GRID_CELL });
const cellOf = (g: WalkGrid, p: Pt) => ({
  c: Math.max(0, Math.min(g.cols - 1, Math.floor(p.u / GRID_CELL))),
  r: Math.max(0, Math.min(g.rows - 1, Math.floor(p.v / GRID_CELL))),
});

export function isWalkable(g: WalkGrid, p: Pt) {
  if (p.u < 0 || p.v < 0 || p.u >= 100 || p.v >= 100 * MAP_ASPECT) return false; // 그림 밖
  const { c, r } = cellOf(g, p);
  return g.open[r * g.cols + c] === 1;
}

// 길 밖을 누르면 가장 가까운 길 위 점으로 (그 점이 이미 길이면 그대로)
export function nearestWalkable(g: WalkGrid, p: Pt): Pt {
  if (isWalkable(g, p)) return p;
  let best: Pt = p;
  let bestD = Infinity;
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      if (!g.open[r * g.cols + c]) continue;
      const q = cellCenter(c, r);
      const d = dist(p, q);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
  }
  return best;
}

// 두 점 사이 직선이 길 밖으로 안 나가나 (짧은 간격으로 찍어 본다)
export function clearLine(g: WalkGrid, a: Pt, b: Pt) {
  const steps = Math.max(1, Math.ceil(dist(a, b) / (GRID_CELL / 2)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!isWalkable(g, { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t })) return false;
  }
  return true;
}

// 길 위로만 가는 길찾기 (A*, 8방향). 돌아가는 꺾임은 줄여서 점 몇 개로 돌려준다. 못 가면 빈 배열.
export function findPath(g: WalkGrid, from: Pt, to: Pt): Pt[] {
  const start = cellOf(g, nearestWalkable(g, from));
  const goalPt = nearestWalkable(g, to);
  const goal = cellOf(g, goalPt);
  const idx = (c: number, r: number) => r * g.cols + c;
  const s = idx(start.c, start.r);
  const e = idx(goal.c, goal.r);
  const cost = new Float64Array(g.cols * g.rows).fill(Infinity);
  const prev = new Int32Array(g.cols * g.rows).fill(-1);
  const done = new Uint8Array(g.cols * g.rows);
  const h = (i: number) => Math.hypot((i % g.cols) - goal.c, Math.floor(i / g.cols) - goal.r);
  cost[s] = 0;
  const queue: number[] = [s];
  while (queue.length) {
    // 칸이 수천 개뿐이라 단순한 최솟값 찾기로 충분하다
    let bi = 0;
    for (let i = 1; i < queue.length; i++) if (cost[queue[i]] + h(queue[i]) < cost[queue[bi]] + h(queue[bi])) bi = i;
    const cur = queue.splice(bi, 1)[0];
    if (done[cur]) continue;
    done[cur] = 1;
    if (cur === e) break;
    const cc = cur % g.cols;
    const cr = Math.floor(cur / g.cols);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
        const n = idx(nc, nr);
        if (!g.open[n] || done[n]) continue;
        // 대각선은 옆 두 칸이 다 열려 있을 때만 (모서리를 뚫고 지나가지 않게)
        if (dr && dc && (!g.open[idx(cc + dc, cr)] || !g.open[idx(cc, cr + dr)])) continue;
        const nCost = cost[cur] + (dr && dc ? Math.SQRT2 : 1);
        if (nCost < cost[n]) {
          cost[n] = nCost;
          prev[n] = cur;
          queue.push(n);
        }
      }
    }
  }
  if (!done[e]) return [];
  const cells: Pt[] = [];
  for (let i = e; i !== -1; i = prev[i]) cells.unshift(cellCenter(i % g.cols, Math.floor(i / g.cols)));
  cells[cells.length - 1] = goalPt;
  // 줄 당기기: 직선으로 갈 수 있는 데까지 건너뛴다
  const out: Pt[] = [];
  let anchor = isWalkable(g, from) ? from : cells[0];
  let i = 0;
  while (i < cells.length - 1) {
    let j = cells.length - 1;
    while (j > i + 1 && !clearLine(g, anchor, cells[j])) j--;
    out.push(cells[j]);
    anchor = cells[j];
    i = j;
  }
  if (!out.length) out.push(goalPt);
  return out;
}

// 방향키로 한 걸음. 막히면 가장 가까운 길 가운데 선을 따라 (누른 쪽에 가까운 방향으로) 미끄러지고,
// 길 가운데로 살짝 끌려간다. 비스듬한 길에서 위 키만 눌러도 길을 따라 올라가게. 그래도 막히면 방향을 조금씩 틀어 본다.
const SLIDE_DEG = [30, -30, 55, -55, 80, -80, 90, -90];
export function stepMove(g: WalkGrid, p: Pt, du: number, dv: number): Pt {
  const len = Math.hypot(du, dv);
  if (!len) return p;
  const direct = { u: p.u + du, v: p.v + dv };
  if (isWalkable(g, direct)) return direct;
  // 가장 가까운 길 가운데 선
  let best: { a: Pt; b: Pt; t: number; d: number } | null = null;
  for (const [a, b] of g.segs) {
    const su = b.u - a.u;
    const sv = b.v - a.v;
    const l2 = su * su + sv * sv;
    if (!l2) continue;
    const t = Math.max(0, Math.min(1, ((p.u - a.u) * su + (p.v - a.v) * sv) / l2));
    const d = Math.hypot(p.u - (a.u + t * su), p.v - (a.v + t * sv));
    if (!best || d < best.d) best = { a, b, t, d };
  }
  if (best) {
    const su = best.b.u - best.a.u;
    const sv = best.b.v - best.a.v;
    const sl = Math.hypot(su, sv);
    const tu = su / sl;
    const tv = sv / sl;
    const dot = (du * tu + dv * tv) / len;
    if (Math.abs(dot) > 0.15) {
      const sign = Math.sign(dot);
      const speed = len * Math.max(Math.abs(dot), 0.5);
      // 길 가운데 쪽으로 조금
      const cu = best.a.u + best.t * su - p.u;
      const cv = best.a.v + best.t * sv - p.v;
      const cl = Math.hypot(cu, cv) || 1;
      const pull = Math.min(best.d, len * 0.5);
      const q = { u: p.u + sign * tu * speed + (cu / cl) * pull, v: p.v + sign * tv * speed + (cv / cl) * pull };
      if (isWalkable(g, q)) return q;
    }
  }
  // 방향을 틀어 본다: 누른 쪽으로 가장 많이 가는 것, 같으면 길 가운데에 더 가까운 것
  let pick: Pt | null = null;
  let pickScore = -Infinity;
  for (const deg of SLIDE_DEG) {
    const a = (deg * Math.PI) / 180;
    const k = Math.max(Math.cos(a), 0.5); // 옆으로 꺾을수록 느리게 (바로 옆으로도 반 걸음)
    const q = { u: p.u + (du * Math.cos(a) - dv * Math.sin(a)) * k, v: p.v + (du * Math.sin(a) + dv * Math.cos(a)) * k };
    if (!isWalkable(g, q)) continue;
    const score = ((q.u - p.u) * du + (q.v - p.v) * dv) / len - 0.05 * centerDist(g, q);
    if (score > pickScore) {
      pick = q;
      pickScore = score;
    }
  }
  return pick ?? p;
}

// 길 가운데 선까지 거리
function centerDist(g: WalkGrid, p: Pt) {
  return g.segs.reduce((m, [a, b]) => Math.min(m, segDist(p, a, b)), Infinity);
}

// 걸을 수 있는 칸끼리 이어진 덩어리 수 (테스트용: 마을마다 1이어야 어디든 갈 수 있다)
export function countRegions(g: WalkGrid) {
  const seen = new Uint8Array(g.open.length);
  let n = 0;
  for (let i = 0; i < g.open.length; i++) {
    if (!g.open[i] || seen[i]) continue;
    n++;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const cur = stack.pop()!;
      const c = cur % g.cols;
      const r = Math.floor(cur / g.cols);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
        const ni = nr * g.cols + nc;
        if (g.open[ni] && !seen[ni]) {
          seen[ni] = 1;
          stack.push(ni);
        }
      }
    }
  }
  return n;
}
