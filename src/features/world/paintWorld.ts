import { C, Canvas, TILE, bush, canopy, clumpsAround, fence, flowerClump, gate, hash, mushroom, pebbles, rgb, rnd, rock, shade, smooth, tuft, type Palette, type RGB, STAGE_COLORS } from './pixel';
import { BAND, COLS, ROWS, worldMap, type WorldMap, type WorldPlace } from './worldLayout';
import { REGIONS } from '../../data/regions/regions';

// 큰 지도 전체를 캔버스 한 장에 점 하나하나 그린다 (가로 12칸 × 세로 71칸, 한 칸 = 32점).
// 마을마다 땅·나무 색이 다르고(도토리 숲 → 밤의 숲 → 바위 동굴 → 해바라기 들판 → 풍차 언덕 → 호수 → 과수원),
// 마을 앞에는 그 마을다운 큰 건물(도토리 집, 버섯 집, 동굴 입구, 벌집, 풍차, 무지개 다리, 빨간 헛간)과 작은 집, 대문.
// 그림은 늘 같다 (잠긴 울타리·사람·글자는 화면이 위에 따로 얹는다). 한 번 그리면 다시 쓰도록 담아 둔다.
// 모두 이 게임을 위해 새로 그린 그림 (옛날 도트 RPG 분위기만 빌림).

export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;

const P = (...hex: string[]): RGB[] => hex.map(rgb);

interface Biome extends Palette {
  roof: RGB[]; // 작은 집 지붕 4단계
  deco: 'acorn' | 'firefly' | 'crystal' | 'sunflower' | 'breeze' | 'lily' | 'apple';
  flowers: RGB[];
}

// 마을 순서대로 (REGIONS 순서)
const BIOMES: Biome[] = [
  // 도토리 마을: 봄 숲, 도토리 나무
  {
    grass: P('#3F7A34', '#529140', '#67A64C', '#7EBA5A', '#9CCF72'),
    dirt: P('#8A6A48', '#B08A62', '#C8A47A', '#DEC09A'),
    leaf: P('#2B5A30', '#3B7438', '#4F8E42', '#6AAA52', '#8CC66C'),
    fruit: P('#5A3A22', '#9C6E44', '#D8B07E'),
    bush: P('#C2508A', '#E070A4', '#F59AC2', '#FFC8E0'),
    roof: P('#5A3A22', '#7A5232', '#9C6E44', '#BE9260'),
    deco: 'acorn',
    flowers: P('#F2CF5B', '#F6F2EA', '#E98AB0'),
  },
  // 달빛 숲: 밤의 푸른 풀, 보랏빛 나무, 빛나는 열매와 반딧불
  {
    grass: P('#1E3A44', '#28505A', '#336670', '#447C84', '#5E979C'),
    dirt: P('#4A4660', '#625C7C', '#7C7496', '#968EB0'),
    leaf: P('#1A2448', '#25335E', '#344678', '#465C94', '#6278B0'),
    fruit: P('#7AC8E8', '#B8F0FF', '#FFFFFF'),
    bush: P('#4E3E7A', '#6A56A0', '#8A78C4', '#B4A6E4'),
    roof: P('#2E2A5A', '#443E7E', '#5C56A0', '#7C76C0'),
    deco: 'firefly',
    flowers: P('#B8F0FF', '#D6C4FF', '#FFF2A8'),
  },
  // 수정 동굴: 바위 언덕, 짙은 풀, 수정 조각
  {
    grass: P('#3A5246', '#4A6656', '#5C7A68', '#728E7C', '#8EA696'),
    dirt: P('#6A625C', '#8A8178', '#A89E94', '#C4BAB0'),
    leaf: P('#1E3E34', '#2A5244', '#386856', '#4C806A', '#66987E'),
    fruit: P('#6CB8E0', '#9AD8F0', '#D2F2FF'),
    bush: P('#4E7AA0', '#6C98C0', '#94B8DA', '#C4DCF0'),
    roof: P('#3E3E46', '#5E5E66', '#82828A', '#A6A6AC'),
    deco: 'crystal',
    flowers: P('#9AD8F0', '#D6C4FF', '#F6F2EA'),
  },
  // 햇살 들판: 노란빛 풀, 해바라기, 벌집
  {
    grass: P('#6A8A2A', '#82A236', '#9CB846', '#B6CC5C', '#D0E07C'),
    dirt: P('#9A7444', '#BC9258', '#D6AE70', '#EECA8E'),
    leaf: P('#3E6A22', '#52842C', '#689E38', '#84B848', '#A4D062'),
    fruit: P('#D89A1E', '#F2C23B', '#FFE88A'),
    bush: P('#D89A1E', '#F2C23B', '#FADC6C', '#FFF0B0'),
    roof: P('#9A4A1E', '#C2642A', '#E08A3E', '#F4AE66'),
    deco: 'sunflower',
    flowers: P('#F2C23B', '#F6F2EA', '#F08A3C'),
  },
  // 바람 언덕: 연한 초록 언덕, 하얀 꽃, 풍차
  {
    grass: P('#4E8A5E', '#62A070', '#7AB684', '#96CA9C', '#B8E0BA'),
    dirt: P('#8E7E66', '#AE9C80', '#C8B89A', '#E0D2B6'),
    leaf: P('#2E6A48', '#3E8058', '#52966A', '#6CAE80', '#8CC69A'),
    fruit: P('#E070A4', '#F59AC2', '#FFD0E4'),
    bush: P('#B8C8D8', '#D4E0EA', '#EEF4F8', '#FFFFFF'),
    roof: P('#7E2820', '#B13E30', '#D85A48', '#F08A76'),
    deco: 'breeze',
    flowers: P('#F6F2EA', '#E98AB0', '#9C8AE0'),
  },
  // 무지개 호수: 물가 풀, 연잎, 무지개 다리
  {
    grass: P('#2E7A5A', '#3C9068', '#50A67A', '#6ABC8E', '#8CD2A6'),
    dirt: P('#8A7A62', '#AA987C', '#C6B496', '#DED0B4'),
    leaf: P('#1E5A44', '#2A7054', '#388866', '#4CA07A', '#6CBA92'),
    fruit: P('#E070A4', '#F59AC2', '#FFD0E4'),
    bush: P('#4F8AD0', '#6CA6E4', '#94C2F0', '#C4DEFA'),
    roof: P('#2E5A8A', '#3E74A8', '#5690C4', '#7CAEDC'),
    deco: 'lily',
    flowers: P('#9C8AE0', '#F6F2EA', '#E98AB0'),
  },
  // 사과 과수원: 따뜻한 풀, 빨간 사과 나무, 헛간
  {
    grass: P('#4A7A2E', '#5E9038', '#74A646', '#8CBA56', '#A8CE70'),
    dirt: P('#8A6644', '#AC845C', '#C8A276', '#E0BE94'),
    leaf: P('#2E5A26', '#3C7230', '#4E8A3C', '#66A44C', '#86BE64'),
    fruit: P('#8E2018', '#D8382A', '#FF8A76'),
    bush: P('#C2508A', '#E070A4', '#F59AC2', '#FFC8E0'),
    roof: P('#7E2820', '#B13E30', '#D85A48', '#F08A76'),
    deco: 'apple',
    flowers: P('#E5484D', '#F6F2EA', '#F2CF5B'),
  },
];

// ===== 계단식 언덕 (2.5D) =====
// 마을마다 한 단씩 높은 언덕 위에 있다: 아래 마을과 위 마을 사이에 돌 벼랑, 길이 지나는 곳은 돌계단.
// 출발 광장도 첫 마을보다 한 단 낮다. 벼랑은 아래 마을 맨 윗줄 둘레에 그린다 (걷는 칸은 그대로).
// 자로 그은 줄처럼 보이지 않게 (2026-12-30): 계단 둘레만 칸 줄에 맞추고, 길에서 멀어질수록 언덕처럼 굽이치고
// 벼랑 높이도 낮은 풀 턱(12점)에서 높은 바위(30점)까지 오르내린다.
interface Cliff {
  y: number; // 길이 지나는 곳의 벼랑 윗선 (점)
  upper: number; // 벼랑 위 마을 (땅 색)
  lower: number; // 벼랑 아래 마을
  col: number; // 길이 지나는 칸 (돌계단)
  top: Int16Array; // x 마다 벼랑 윗선 (점)
  h: Int16Array; // x 마다 벼랑 높이 (점)
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));
const STAIR_HW = 13; // 돌계단 너비의 절반
let cliffList: Cliff[] | null = null;
function cliffs(map: WorldMap): Cliff[] {
  if (cliffList) return cliffList;
  const make = (y: number, upper: number, lower: number, col: number, from: number, to: number, k: number): Cliff => {
    const top = new Int16Array(WIDTH);
    const h = new Int16Array(WIDTH);
    const mid = col * TILE + 16;
    for (let x = 0; x < WIDTH; x++) {
      const xe = x & ~1;
      const away = ease((Math.abs(xe - mid) - 20) / 44); // 0 = 계단 옆, 1 = 길에서 먼 곳
      // 위 마을의 가로길이 바로 위에 있는 곳에서는 위로 올라가지 않는다
      const free = ease(Math.max(from * TILE - 6 - xe, xe - (to + 1) * TILE - 6) / 40);
      const wave = (smooth(xe, k * 31, 58, 310 + k) - 0.5) * 2 + (smooth(xe, k * 31, 15, 330 + k) - 0.5) * 0.5;
      const off = away * (wave < 0 ? wave * 20 * free : wave * 7) - free * 7;
      top[x] = y + 2 * Math.round(off / 2);
      const tall = 13 + smooth(xe, k * 53, 46, 350 + k) * 17 + (smooth(xe, k * 53, 12, 360 + k) - 0.5) * 4;
      h[x] = 2 * Math.round((24 * (1 - away) + tall * away) / 2);
    }
    return { y, upper, lower, col, top, h };
  };
  const list: Cliff[] = [];
  const last = REGIONS.length - 1;
  for (let i = 0; i < last; i++) {
    const a = map.roadCol(i);
    const b = map.roadCol(i + 1);
    list.push(make(map.bandTop(i) * TILE, i + 1, i, a, Math.min(a, b), Math.max(a, b), i));
  }
  const c0 = map.roadCol(0);
  list.push(make((map.bandTop(0) + BAND) * TILE, 0, 0, c0, c0, c0, last));
  cliffList = list;
  return list;
}

// 이 점이 벼랑 면(과 그 바로 아래 그늘 2점) 안인지: 풀잎·꽃을 벼랑 위에 그리지 않게
function inCliff(map: WorldMap, x: number, y: number): boolean {
  const xx = Math.max(0, Math.min(WIDTH - 1, Math.round(x)));
  return cliffs(map).some((c) => y >= c.top[xx] - 1 && y < c.top[xx] + c.h[xx] + 3);
}

// 줄(점 단위) → 마을 index. 마을은 벼랑에서 나뉜다 (벼랑 면은 위 마을의 땅)
function biomeIndexAt(map: WorldMap, x: number, y: number): number {
  const xx = Math.max(0, Math.min(WIDTH - 1, x | 0));
  const cl = cliffs(map);
  for (let i = 0; i < REGIONS.length - 1; i++) if (y >= cl[i].top[xx] + cl[i].h[xx]) return i;
  return REGIONS.length - 1;
}

const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];

// 땅 색 한 벌: 풀 5단계, 흙 5단계. 이웃 단계 차이를 줄여 잔잔하게 (예전 색은 얼룩이 또렷해 지글거려 보였다)
interface Ground {
  grass: RGB[];
  dirt: RGB[];
}
const groundOf = (g: RGB[], d: RGB[]): Ground => ({
  grass: [g[0], mix(g[1], g[2], 0.35), g[2], mix(g[2], g[3], 0.55), g[4]],
  dirt: [d[0], d[1], mix(d[1], d[2], 0.55), d[2], mix(d[2], d[3], 0.5)],
});
// 마을 i 의 땅이 이웃 마을 j 쪽으로 물드는 정도 (0~MIX_STEPS): 경계에서 색이 뚝 끊기지 않게
const MIX_STEPS = 6;
const grounds = new Map<number, Ground>();
function groundMix(i: number, j: number, step: number): Ground {
  const key = i * 1000 + j * 10 + step;
  let g = grounds.get(key);
  if (!g) {
    const t = (step / MIX_STEPS) * 0.55;
    const a = BIOMES[i];
    const b = BIOMES[j];
    g = groundOf(a.grass.map((c, k) => mix(c, b.grass[k], t)), a.dirt.map((c, k) => mix(c, b.dirt[k], t)));
    grounds.set(key, g);
  }
  return g;
}
const MIX_REACH = 84; // 벼랑에서 이만큼(점) 떨어진 곳까지 물든다
function groundAt(map: WorldMap, x: number, y: number, i: number): Ground {
  const cl = cliffs(map);
  const spread = (d: number) => Math.floor(clamp01(1 - d / MIX_REACH) * MIX_STEPS + smooth(x, y, 9, 61) * 1.6 - 0.8);
  if (i < REGIONS.length - 1) {
    const d = y - (cl[i].top[x] + cl[i].h[x]);
    if (d < MIX_REACH) return groundMix(i, i + 1, Math.max(0, Math.min(MIX_STEPS, spread(d))));
  }
  if (i > 0) {
    const d = cl[i - 1].top[x] - y;
    if (d >= 0 && d < MIX_REACH) return groundMix(i, i - 1, Math.max(0, Math.min(MIX_STEPS, spread(d))));
  }
  return groundMix(i, i, 0);
}

const B2 = [0, 0.5, 0.75, 0.25]; // 2×2 점 섞기 (두 색 사이를 부드럽게)
const bayer = (x: number, y: number) => B2[((y & 1) << 1) | (x & 1)];

// 그림자 색: 그냥 검게 하지 않고 푸르스름하게 (해는 왼쪽 위)
function darken(cv: Canvas, x: number, y: number, f: number) {
  if (x < 0 || y < 0 || x >= cv.w || y >= cv.h) return;
  const i = (y * cv.w + x) * 4;
  const d = cv.data;
  d[i] = d[i] * (1 - f * 0.62) + 10 * f;
  d[i + 1] = d[i + 1] * (1 - f * 0.56) + 14 * f;
  d[i + 2] = d[i + 2] * (1 - f * 0.4) + 30 * f;
}

// ===== 그림자 판 =====
// 나무·집·울타리가 드리우는 그림자를 한 장에 모아 땅에 한 번 칠한다. 해는 왼쪽 위 → 그림자는 오른쪽 아래.
// 값 0~1: 1 은 짙은 그림자, 가장자리는 점을 섞어 부드럽게.
class ShadowBoard {
  m = new Float32Array(WIDTH * HEIGHT);
  put(x: number, y: number, v: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return;
    const i = y * WIDTH + x;
    if (v > this.m[i]) this.m[i] = v;
  }
  // 타원 그림자 (가운데 진하고 끝은 옅게)
  oval(cx: number, cy: number, rx: number, ry: number, v = 1) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
        if (d <= 1) this.put(x, y, v * Math.min(1, (1 - d) / 0.35));
      }
  }
  // 서 있는 물건(벽 xa~xb, 땅에 닿는 줄 base, 높이 h)의 그림자: 밑동을 따라 짙게 + 오른쪽으로 비스듬히 눕는다
  cast(xa: number, xb: number, base: number, h: number, v = 1) {
    this.oval((xa + xb) / 2 + 3, base + 1, (xb - xa) / 2 + 3, 3.5, v);
    const reach = h * 0.3;
    const topY = base - h * 0.55;
    for (let y = Math.floor(topY); y <= base + 3; y++) {
      const t = Math.max(0, (base - y) / (base - topY)); // 0 = 밑동, 1 = 꼭대기
      const w = reach * Math.sqrt(Math.max(0, 1 - t * t)); // 위쪽은 둥글게
      for (let x = Math.floor(xb - 2); x <= xb + w; x++) {
        const edge = Math.min(1, (xb + w - x) / 3, (y - topY) / 3 + 0.2);
        this.put(x, y, v * 0.85 * edge);
      }
    }
  }
  // 땅에 칠하기
  apply(cv: Canvas) {
    for (let y = 0; y < HEIGHT; y++)
      for (let x = 0; x < WIDTH; x++) {
        const v = this.m[y * WIDTH + x];
        if (v <= 0.08) continue;
        const b = bayer(x, y);
        const f = v > 0.62 ? 0.5 : v > 0.36 ? (b < 0.5 ? 0.5 : 0.3) : b < 0.25 ? 0.3 : 0;
        if (f) darken(cv, x, y, f);
      }
  }
}

// 벼랑 한 점: 위 마을 풀 턱(아래로 늘어진 풀) → 층이 진 바위 면 (위는 밝고 아래는 어둡게)
function cliffPixel(cv: Canvas, x: number, y: number, yy: number, H: number, pal: Biome, k: number) {
  const xe = x >> 1;
  let lip = 2 + (hash(xe, k, 41) % 3 === 0 ? 1 : 0);
  if (rnd(x >> 2, k, 42) > 0.84) lip += 2 + (hash(x >> 2, k, 43) % 3); // 늘어진 풀
  if (yy < lip) {
    cv.set(x, y, yy === lip - 1 ? pal.grass[0] : yy === 0 ? pal.grass[4] : pal.grass[2 + ((x + yy) & 1)]);
    return;
  }
  const rock: RGB[] = [shade(pal.dirt[0], 0.4), shade(pal.dirt[0], 0.6), shade(pal.dirt[0], 0.8), pal.dirt[0], pal.dirt[1], pal.dirt[2]];
  // 바위 덩이를 줄지어 쌓은 면: 줄마다 덩이 자리를 엇갈리게, 덩이마다 밝기가 조금씩 다르다
  const rowH = 7;
  const yy2 = yy - lip + (hash(x >> 3, k, 47) % 2);
  const row = Math.floor(yy2 / rowH);
  const ly = yy2 - row * rowH;
  const off = hash(row, k, 50) % 13;
  const bw = 13;
  const bi = Math.floor((x + off) / bw);
  const lx = (x + off) % bw;
  let i = 3 + (hash(bi, row, 52 + k) % 3 === 0 ? 1 : 0) - (hash(bi, row, 53 + k) % 4 === 0 ? 1 : 0);
  const gap = lx === 0 || ly === rowH - 1 || (ly === 0 && (lx === 1 || lx === bw - 1)) || (ly === rowH - 2 && (lx === 1 || lx === bw - 1));
  if (gap) i = 0;
  else if (ly === 0 || lx === 1) i += 1; // 덩이 왼쪽 위: 빛
  else if (lx === bw - 1 || ly === rowH - 2) i -= 1; // 오른쪽 아래: 그늘
  if (!gap) {
    if (yy < lip + 2) i -= 1; // 풀 턱 그늘
    if (yy >= H - 5) i -= 1; // 아래는 어둡게 (땅에 묻힘)
    if (rnd(x, y, 45) < 0.05) i -= 1;
  }
  if (yy === H - 1) i = 0;
  cv.set(x, y, rock[Math.max(0, Math.min(5, i))]);
}

// 돌계단 한 점 (길이 벼랑을 지나는 곳): 디딤판은 밝게, 챌판은 어둡게, 양옆은 돌 테두리
function stairPixel(cv: Canvas, x: number, y: number, yy: number, H: number, sideL: number, sideR: number) {
  if (sideL < 1 || sideR < 1) {
    cv.set(x, y, C.ink);
    return;
  }
  if (sideL < 3 || sideR < 3) {
    cv.set(x, y, yy % 4 === 0 ? C.stone[0] : sideL < 3 ? C.stone[3] : C.stone[1]);
    return;
  }
  const steps = H / 4;
  const local = yy % steps;
  const tread = steps * 0.55;
  let c = local < 1 ? C.stone[4] : local < tread ? C.stone[3] : local < steps - 1 ? C.stone[1] : C.stone[0];
  if (local >= 1 && local < tread && rnd(x, y, 46) < 0.08) c = C.stone[2];
  if (local >= 1 && local < tread && (x + Math.floor(yy / steps) * 7) % 13 === 0) c = C.stone[2]; // 돌 이음
  cv.set(x, y, c);
}

// ===== 길 =====
// 걷는 칸의 가운데를 이은 선을 굵게 긋고 번지게 해서, 모퉁이와 갈림길이 둥글고 살짝 굽은 흙길로 (2026-12-30).
// 예전에는 칸을 그대로 칠해서 네모난 관처럼 보이고, 집·천막 앞에서 길이 뚝 끊겼다.
// 걷는 칸은 그대로이고, 대문 안 오솔길(집·큰 건물·천막 문까지)은 그림일 뿐 걷지는 않는다.
const ROAD_HW = 13;
const LANE_HW = 8;
type Pt = readonly [number, number];
const midOf = (c: number, r: number): Pt => [c * TILE + 16, r * TILE + 16];

// 마을 i 의 큰 건물 문 앞, 작은 집 문 앞 (점)
function yardOf(p: Extract<WorldPlace, { kind: 'village' }>) {
  const y0 = p.rect.r * TILE;
  return {
    landmark: [(p.side === 'left' ? 0 : COLS - 3) * TILE + 48, y0 + 118] as Pt,
    cottage: [p.side === 'left' ? 5 * TILE - 16 : 6 * TILE + 16, y0 + 96] as Pt,
  };
}

function roadField(map: WorldMap): Float32Array {
  const m = new Float32Array(WIDTH * HEIGHT);
  const stroke = ([ax, ay]: Pt, [bx, by]: Pt, hw: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - hw)); y <= Math.min(HEIGHT - 1, Math.max(ay, by) + hw); y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - hw)); x <= Math.min(WIDTH - 1, Math.max(ax, bx) + hw); x++) {
        const t = clamp01(((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / len2);
        const ex = x + 0.5 - ax - dx * t;
        const ey = y + 0.5 - ay - dy * t;
        if (ex * ex + ey * ey <= hw * hw) m[y * WIDTH + x] = 1;
      }
  };
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (!map.road[r][c]) continue;
      if (c + 1 < COLS && map.road[r][c + 1]) stroke(midOf(c, r), midOf(c + 1, r), ROAD_HW);
      if (r + 1 < ROWS && map.road[r + 1][c]) stroke(midOf(c, r), midOf(c, r + 1), ROAD_HW);
    }
  for (const p of map.places) {
    const d = midOf(p.door.c, p.door.r);
    if (p.kind === 'village') {
      // 대문 앞은 상대 친구가 서는 자리까지 넓은 마당, 대문 안은 두 집 문 앞까지 오솔길
      stroke(d, midOf(p.door.c + (p.side === 'left' ? -1 : 1), p.door.r), ROAD_HW);
      const { landmark, cottage } = yardOf(p);
      const bend: Pt = [d[0], p.rect.r * TILE + 116];
      stroke(d, bend, LANE_HW + 2);
      stroke(bend, landmark, LANE_HW);
      stroke(bend, [cottage[0], bend[1] - 4], LANE_HW);
      stroke([cottage[0], bend[1] - 4], cottage, LANE_HW);
    } else if (p.kind === 'shop') {
      stroke(d, [p.rect.c * TILE + 32, d[1] - 14], ROAD_HW - 1);
    } else if (p.kind === 'festival') {
      stroke(d, [d[0], p.rect.r * TILE + 92], ROAD_HW + 2);
    } else {
      stroke(d, [d[0], p.rect.r * TILE + 64], LANE_HW + 1);
    }
  }
  // 번지게 (상자 흐림 두 번): 모퉁이가 둥글어진다
  const R = 4;
  const n = R * 2 + 1;
  const tmp = new Float32Array(m.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < HEIGHT; y++) {
      let sum = 0;
      const o = y * WIDTH;
      for (let x = -R; x <= R; x++) sum += m[o + Math.max(0, x)];
      for (let x = 0; x < WIDTH; x++) {
        tmp[o + x] = sum / n;
        sum += m[o + Math.min(WIDTH - 1, x + R + 1)] - m[o + Math.max(0, x - R)];
      }
    }
    for (let x = 0; x < WIDTH; x++) {
      let sum = 0;
      for (let y = -R; y <= R; y++) sum += tmp[Math.max(0, y) * WIDTH + x];
      for (let y = 0; y < HEIGHT; y++) {
        m[y * WIDTH + x] = sum / n;
        sum += tmp[Math.min(HEIGHT - 1, y + R + 1) * WIDTH + x] - tmp[Math.max(0, y - R) * WIDTH + x];
      }
    }
  }
  return m;
}

// ===== 땅 =====
function paintGround(cv: Canvas, map: WorldMap) {
  const cl = cliffs(map);
  const field = roadField(map);
  const at = (x: number, y: number) => field[Math.max(0, Math.min(HEIGHT - 1, y | 0)) * WIDTH + Math.max(0, Math.min(WIDTH - 1, x | 0))];
  // 계단 둘레에서는 길이 굽지 않게 (계단과 길이 어긋나지 않도록)
  const calm = new Float32Array(HEIGHT).fill(1);
  for (const c of cl) for (let y = Math.max(0, c.y - 40); y < Math.min(HEIGHT, c.y + 72); y++) calm[y] = Math.min(calm[y], ease(Math.max(c.y - 4 - y, y - (c.y + 30)) / 36));

  // 흙인지: 2점 덩어리로, 가장자리를 무늬만큼 흔들어 들쭉날쭉하게
  const isDirt = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y += 2)
    for (let x = 0; x < WIDTH; x += 2) {
      const k = calm[y];
      const wx = k ? (smooth(x, y, 46, 21) - 0.5) * 17 * k : 0;
      const wy = k ? (smooth(x, y, 46, 22) - 0.5) * 15 * k : 0;
      const v = at(x + wx, y + wy);
      if (v <= 0.25) continue;
      if (v > 0.47 + (smooth(x, y, 7, 17) - 0.5) * 0.34) for (const o of [0, 1, WIDTH, WIDTH + 1]) isDirt[y * WIDTH + x + o] = 1;
    }
  const dirt = (x: number, y: number): boolean => isDirt[Math.min(HEIGHT - 1, Math.max(0, y)) * WIDTH + Math.min(WIDTH - 1, Math.max(0, x))] === 1;

  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const k = cl.findIndex((c) => y >= c.top[x] && y < c.top[x] + c.h[x]);
      if (k >= 0) {
        const yy = y - cl[k].top[x];
        const H = cl[k].h[x];
        const side = STAIR_HW - Math.abs(x + 0.5 - (cl[k].col * TILE + 16));
        if (side > 0) {
          const left = x < cl[k].col * TILE + 16;
          stairPixel(cv, x, y, yy, H, left ? side - 0.5 : 9, left ? 9 : side - 0.5);
        } else cliffPixel(cv, x, y, yy, H, BIOMES[cl[k].upper], k);
        continue;
      }
      const pal = groundAt(map, x, y, biomeIndexAt(map, x, y));
      if (dirt(x, y)) {
        // 흙: 밟혀 밝은 길 가운데 + 큰 얼룩 + 드문 알갱이, 풀 턱 아래는 그늘
        const patch = smooth(x, y, 26, 5) * 0.65 + smooth(x, y, 9, 6) * 0.35;
        let i = patch > 0.62 ? 4 : patch > 0.36 ? 3 : 2;
        const r = rnd(x >> 1, y >> 1, 3);
        if (r < 0.025) i = 1;
        else if (r > 0.98) i = 4;
        if (!dirt(x, y - 1) || !dirt(x, y - 2)) i = 0;
        else if (!dirt(x, y - 4) || !dirt(x - 2, y) || !dirt(x + 2, y)) i = Math.min(i, 1);
        else if (!dirt(x - 4, y) || !dirt(x + 4, y) || !dirt(x, y + 2)) i = Math.min(i, 2);
        cv.set(x, y, pal.dirt[i]);
      } else {
        // 풀: 완만한 언덕 빛(큰 무늬)과 얼룩. 2점 덩어리로만 나눠 점무늬가 지글거리지 않게
        const bx = x & ~1;
        const by = y & ~1;
        const v = smooth(bx, by, 64, 77) * 0.5 + smooth(bx, by, 22, 7) * 0.36 + smooth(bx, by, 7, 9) * 0.14;
        let i = v > 0.63 ? 3 : v > 0.38 ? 2 : 1;
        if (dirt(x, y + 1)) i = 3;
        else if (dirt(x, y + 2)) i = 4;
        else if (dirt(x, y - 1)) i = 0;
        else if (dirt(x + 1, y) || dirt(x - 1, y)) i = 0;
        cv.set(x, y, pal.grass[i]);
      }
    }

  // 풀잎 결: 드문드문 무리 지어 (흙 위에는 안 그림)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      for (let k = 0; k < 14; k++) {
        const x = c * TILE + (hash(c, r, 500 + k) % TILE);
        const y = r * TILE + (hash(c, r, 600 + k) % TILE);
        if (smooth(x, y, 30, 88) < 0.5) continue;
        if (dirt(x, y) || dirt(x, y + 2) || dirt(x + 1, y - 3) || inCliff(map, x, y - 3)) continue;
        const pal = groundAt(map, x, y, biomeIndexAt(map, x, y));
        for (const [dx, h] of [
          [0, 3],
          [2, 2],
        ])
          for (let j = 0; j < h; j++) cv.set(x + dx, y - j, j === h - 1 ? pal.grass[3] : pal.grass[1]);
      }
      if (map.road[r][c] && hash(c, r, 31) % 4 === 0) {
        const px = c * TILE + 10 + (hash(c, r, 32) % 12);
        const py = r * TILE + 10 + (hash(c, r, 33) % 12);
        if (dirt(px - 4, py) && dirt(px + 4, py) && !inCliff(map, px, py)) pebbles(cv, px, py, hash(c, r, 34));
      }
    }

  // 벼랑 아래 그늘 (위 언덕이 가리는 빛): 벼랑 바로 밑이 가장 어둡고 점점 옅게. 높은 벼랑일수록 길게
  cl.forEach((c) => {
    for (let x = 0; x < WIDTH; x++) {
      const y0 = c.top[x] + c.h[x];
      const reach = Math.max(4, Math.round(c.h[x] / 3));
      for (let d = 0; d < reach; d++) darken(cv, x, y0 + d, 0.5 * (1 - d / reach));
      // 벼랑 위 가장자리: 해가 드는 언덕 끝은 한 점 밝게
      const top = c.top[x] - 1;
      if (Math.abs(x + 0.5 - (c.col * TILE + 16)) > STAIR_HW) cv.set(x, top, BIOMES[c.upper].grass[3]);
    }
  });
  return dirt;
}

// ===== 나무 (마을마다 모양·열매) =====
function tree(cv: Canvas, x0: number, y0: number, pal: Biome, seed: number) {
  const cx = x0 + 16;
  cv.ellipse(cx + 5, y0 + 29, 17, 5, C.shadow, 0.3);
  if (isPine(pal, seed)) {
    // 바늘잎 나무: 층층이 쌓인 삼각 잎
    cv.rect(cx - 2, y0 + 20, cx + 1, y0 + 29, C.wood[2]);
    cv.rect(cx - 3, y0 + 20, cx - 3, y0 + 29, C.ink);
    cv.rect(cx + 2, y0 + 20, cx + 2, y0 + 29, C.ink);
    for (let tier = 0; tier < 3; tier++) {
      const top = y0 - 10 + tier * 9;
      for (let y = top; y <= top + 13; y++) {
        const hw = Math.round((y - top) * 0.95) + 1;
        for (let x = cx - hw; x <= cx + hw; x++) {
          const edgePx = x === cx - hw || x === cx + hw || y === top + 13;
          const l = (cx - x) / hw;
          const i = edgePx ? -1 : l > 0.4 ? 4 : l > -0.1 ? 3 : l > -0.6 ? 2 : 1;
          cv.set(x, y, i < 0 ? C.ink : pal.leaf[rnd(x, y, seed) > 0.9 ? Math.max(0, i - 1) : i]);
        }
      }
    }
    return;
  }
  // 둥근 잎 나무 + 열매
  for (let y = y0 + 15; y <= y0 + 29; y++) {
    const w = y > y0 + 26 ? 4 : 3;
    for (let x = cx - w; x <= cx + w - 1; x++) cv.set(x, y, rnd(x, y, 9) > 0.8 ? C.wood[1] : C.wood[x === cx - w ? 3 : x >= cx + w - 2 ? 1 : 2]);
    cv.set(cx - w - 1, y, C.ink);
    cv.set(cx + w, y, C.ink);
  }
  cv.rect(cx - 6, y0 + 29, cx + 5, y0 + 29, C.ink);
  canopy(cv, clumpsAround(cx, y0 + 8, 17, seed), pal.leaf, seed);
  const fruits = pal.deco === 'apple' ? 10 : pal.deco === 'acorn' ? 6 : pal.deco === 'firefly' ? 7 : seed % 2 ? 5 : 0;
  for (let k = 0; k < fruits; k++) {
    const a = rnd(seed, k, 11) * Math.PI * 2;
    const d = 3 + rnd(seed, k, 12) * 11;
    const fx = Math.round(cx + Math.cos(a) * d);
    const fy = Math.round(y0 + 8 + Math.sin(a) * d * 0.8);
    if (pal.deco === 'acorn') {
      // 도토리: 몸통 + 모자
      cv.ball(fx, fy + 1, 1.8, 2.2, [pal.fruit[0], pal.fruit[1], pal.fruit[1], pal.fruit[2]], C.ink);
      cv.rect(fx - 2, fy - 1, fx + 1, fy - 1, C.wood[0]);
    } else if (pal.deco === 'firefly') {
      // 빛나는 열매: 둘레에 옅은 빛
      cv.ellipse(fx, fy, 4, 4, pal.fruit[1], 0.25);
      cv.ball(fx, fy, 1.6, 1.6, [pal.fruit[0], pal.fruit[1], pal.fruit[1], pal.fruit[2]], null);
    } else {
      cv.ball(fx, fy, 2.2, 2.2, [pal.fruit[0], pal.fruit[1], pal.fruit[1], pal.fruit[2]], C.ink);
      cv.set(fx - 1, fy - 1, C.cream);
    }
  }
}

// 풀밭 꾸밈 (마을마다)
function sprinkle(cv: Canvas, x: number, y: number, pal: Biome, h: number) {
  switch (pal.deco) {
    case 'firefly':
      if (h % 3 === 0) mushroom(cv, x, y);
      // 반딧불
      for (let k = 0; k < 2; k++) {
        const fx = x + (hash(h, k, 1) % 14) - 7;
        const fy = y - 6 - (hash(h, k, 2) % 10);
        cv.ellipse(fx, fy, 3, 3, rgb('#FFF2A8'), 0.25);
        cv.set(fx, fy, rgb('#FFF8D0'));
      }
      return;
    case 'crystal':
      if (h % 2 === 0) rock(cv, x, y);
      else crystal(cv, x, y + 2, 1);
      return;
    case 'sunflower':
      if (h % 2 === 0) sunflower(cv, x, y);
      else flowerClump(cv, x, y, pal.flowers[h % pal.flowers.length], pal);
      return;
    default:
      if (h % 3 === 0) tuft(cv, x, y, pal);
      else flowerClump(cv, x, y, pal.flowers[h % pal.flowers.length], pal);
  }
}

function sunflower(cv: Canvas, x: number, y: number) {
  for (let k = 0; k < 9; k++) cv.set(x, y + k - 2, rgb('#3E6A22'));
  cv.rect(x + 1, y + 3, x + 2, y + 3, rgb('#52842C'));
  for (const [dx, dy] of [
    [0, -3],
    [-3, 0],
    [3, 0],
    [0, 3],
    [-2, -2],
    [2, -2],
    [-2, 2],
    [2, 2],
  ])
    cv.rect(x + dx - (dx < 0 ? 1 : 0), y - 4 + dy, x + dx + (dx > 0 ? 1 : 0), y - 4 + dy, rgb('#F2C23B'));
  cv.ball(x, y - 4, 1.8, 1.8, P('#4E3218', '#6E4A26', '#94683A'), null);
}

function crystal(cv: Canvas, x: number, y: number, scale: number) {
  const cols = [P('#3E6AA8', '#6C98D8', '#A8CCF4', '#E4F4FF'), P('#6A4AA8', '#9474D0', '#C2A8EC', '#F0E4FF')];
  for (let k = 0; k < 3; k++) {
    const col = cols[(x + k) % 2];
    const h = Math.round((8 + ((x * 7 + k * 5) % 5)) * scale);
    const w = Math.max(2, Math.round(2.5 * scale));
    const bx = x + (k - 1) * Math.round(4 * scale);
    for (let yy = 0; yy < h; yy++) {
      const hw = yy < 3 ? Math.ceil((yy / 3) * w) : w;
      for (let xx = -hw; xx <= hw; xx++) {
        const edgePx = xx === -hw || xx === hw || yy === 0;
        cv.set(bx + xx, y - h + yy, edgePx ? col[0] : xx < 0 ? col[3] : xx === 0 ? col[2] : col[1]);
      }
    }
  }
}

// ===== 집과 큰 건물 =====
// 작은 집 (2×2칸): 비스듬히 위에서 본 집 (2.5D). 앞 벽은 낮고, 위에서 내려다본 지붕이 크다.
// 지붕 뒤쪽(해를 받아 밝음) → 용마루 → 앞쪽 비탈(기와 줄) → 처마 그늘이 벽에 드리운다. 돌 받침, 나무 기둥.
function cottage(cv: Canvas, x0: number, y0: number, roof: RGB[], lit: boolean) {
  const wall = C.plaster;
  // 돌 받침
  cv.rect(x0 + 7, y0 + 56, x0 + 56, y0 + 60, C.stone[2]);
  cv.rect(x0 + 7, y0 + 56, x0 + 56, y0 + 56, C.stone[3]);
  for (let x = x0 + 9; x < x0 + 56; x += 7) cv.rect(x, y0 + 57, x, y0 + 59, C.stone[1]);
  cv.rect(x0 + 6, y0 + 56, x0 + 6, y0 + 60, C.ink);
  cv.rect(x0 + 57, y0 + 56, x0 + 57, y0 + 60, C.ink);
  cv.rect(x0 + 6, y0 + 61, x0 + 57, y0 + 61, C.ink);
  // 앞 벽 (회벽 + 나무 기둥·들보)
  cv.rect(x0 + 8, y0 + 32, x0 + 55, y0 + 55, wall[2]);
  for (let y = y0 + 32; y <= y0 + 55; y++) {
    if ((y - y0) % 5 === 0) cv.rect(x0 + 12, y, x0 + 51, y, wall[1]);
    cv.set(x0 + 12, y, wall[3]);
  }
  for (const px of [x0 + 8, x0 + 52]) {
    cv.rect(px, y0 + 32, px + 3, y0 + 55, C.wood[2]);
    cv.rect(px, y0 + 32, px, y0 + 55, C.wood[3]);
    cv.rect(px + 3, y0 + 32, px + 3, y0 + 55, C.wood[1]);
  }
  cv.rect(x0 + 8, y0 + 54, x0 + 55, y0 + 55, C.wood[1]);
  cv.rect(x0 + 7, y0 + 32, x0 + 7, y0 + 55, C.ink);
  cv.rect(x0 + 56, y0 + 32, x0 + 56, y0 + 55, C.ink);
  // 문 (둥근 위) + 문 앞 돌판
  cv.rect(x0 + 27, y0 + 42, x0 + 36, y0 + 55, C.wood[1]);
  cv.rect(x0 + 28, y0 + 40, x0 + 35, y0 + 41, C.wood[1]);
  for (let y = y0 + 43; y <= y0 + 55; y += 4) cv.rect(x0 + 28, y, x0 + 35, y, C.wood[0]);
  cv.rect(x0 + 28, y0 + 42, x0 + 28, y0 + 55, C.wood[3]);
  cv.set(x0 + 34, y0 + 49, C.gold);
  cv.rect(x0 + 26, y0 + 40, x0 + 26, y0 + 55, C.ink);
  cv.rect(x0 + 37, y0 + 40, x0 + 37, y0 + 55, C.ink);
  cv.rect(x0 + 27, y0 + 39, x0 + 36, y0 + 39, C.ink);
  cv.rect(x0 + 24, y0 + 61, x0 + 39, y0 + 63, C.stone[3]);
  cv.rect(x0 + 24, y0 + 63, x0 + 39, y0 + 63, C.stone[1]);
  // 창 (밤 마을은 불빛: 창 둘레와 앞 땅까지 따뜻한 빛이 번진다)
  if (lit)
    for (const wx of [x0 + 14, x0 + 41]) {
      cv.ellipse(wx + 4, y0 + 43, 11, 9, rgb('#FFE08A'), 0.14);
      cv.ellipse(wx + 4, y0 + 66, 12, 4, rgb('#FFE08A'), 0.16);
    }
  for (const wx of [x0 + 14, x0 + 41]) {
    cv.rect(wx - 1, y0 + 38, wx + 8, y0 + 47, C.ink);
    cv.rect(wx, y0 + 39, wx + 7, y0 + 46, lit ? rgb('#FFD670') : rgb('#7FB8D8'));
    cv.rect(wx, y0 + 39, wx + 2, y0 + 42, lit ? rgb('#FFF4C8') : rgb('#D8F0FA'));
    cv.rect(wx + 4, y0 + 39, wx + 4, y0 + 46, C.wood[2]);
    cv.rect(wx, y0 + 42, wx + 7, y0 + 42, C.wood[2]);
    cv.rect(wx - 2, y0 + 48, wx + 9, y0 + 49, C.wood[3]); // 창턱 + 꽃
    cv.rect(wx - 2, y0 + 49, wx + 9, y0 + 49, C.wood[1]);
    for (let k = 0; k < 5; k++) cv.set(wx - 1 + k * 2, y0 + 47, k % 2 ? rgb('#F2CF5B') : rgb('#E98AB0'));
  }
  // 처마 그늘 (지붕이 벽 위쪽을 가린다)
  for (let y = y0 + 32; y <= y0 + 35; y++)
    for (let x = x0 + 8; x <= x0 + 55; x++) darken(cv, x, y, y < y0 + 34 ? 0.55 : (x + y) & 1 ? 0.35 : 0);
  // 굴뚝 (지붕 뒤쪽에서 솟음)
  cv.rect(x0 + 42, y0 + 0, x0 + 49, y0 + 13, C.stone[2]);
  cv.rect(x0 + 42, y0 + 0, x0 + 43, y0 + 13, C.stone[3]);
  cv.rect(x0 + 48, y0 + 0, x0 + 49, y0 + 13, C.stone[1]);
  cv.rect(x0 + 41, y0 - 2, x0 + 50, y0 + 0, C.stone[1]);
  cv.rect(x0 + 41, y0 - 2, x0 + 50, y0 - 2, C.stone[3]);
  cv.rect(x0 + 40, y0 - 3, x0 + 51, y0 - 3, C.ink);
  cv.rect(x0 + 40, y0 - 2, x0 + 40, y0 + 13, C.ink);
  cv.rect(x0 + 51, y0 - 2, x0 + 51, y0 + 13, C.ink);
  // 지붕: 뒤 비탈(밝음) y0+4~11, 용마루 y0+12~13, 앞 비탈(기와 줄) y0+14~33. 양옆으로 3점 튀어나온 처마
  const L = x0 + 3;
  const R = x0 + 60;
  for (let y = y0 + 4; y <= y0 + 34; y++) {
    const inset = y < y0 + 12 ? Math.round((y0 + 12 - y) * 0.5) : 0; // 뒤 비탈은 멀어서 조금 좁게
    for (let x = L + inset; x <= R - inset; x++) {
      if (x === L + inset || x === R - inset || y === y0 + 4 || y === y0 + 34) {
        cv.set(x, y, C.ink);
        continue;
      }
      let c: RGB;
      if (y < y0 + 12) c = (x + y) % 5 === 0 ? roof[2] : roof[3];
      else if (y < y0 + 14) c = y === y0 + 12 ? shade(roof[3], 1.12) : roof[1];
      else {
        const row = Math.floor((y - y0 - 14) / 4);
        const ly = (y - y0 - 14) % 4;
        const seam = (x - L + (row % 2) * 3) % 6 === 0;
        c = ly === 3 ? roof[0] : seam ? roof[1] : ly === 0 ? roof[3] : roof[2];
        if (x < L + 4 && ly < 3) c = shade(c, 1.08); // 왼쪽 끝 빛
        if (x > R - 4 && ly < 3) c = shade(c, 0.86); // 오른쪽 끝 그늘
      }
      cv.set(x, y, c);
    }
  }
  // 처마 끝 두께
  cv.rect(L + 1, y0 + 33, R - 1, y0 + 33, roof[0]);
}

// ===== 큰 건물을 비스듬히(앞 + 위가 조금 보이게) 그리는 도구 =====
const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

// 모양 하나를 칠한다: 안쪽이면 color, 바깥과 맞닿은 가장자리면 짙은 테두리
function shape(cv: Canvas, xa: number, ya: number, xb: number, yb: number, inside: (x: number, y: number) => boolean, color: (x: number, y: number) => RGB | null, outline: RGB | null = C.ink) {
  for (let y = Math.floor(ya); y <= Math.ceil(yb); y++)
    for (let x = Math.floor(xa); x <= Math.ceil(xb); x++) {
      if (!inside(x, y)) continue;
      if (outline && (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1))) {
        cv.set(x, y, outline);
        continue;
      }
      const c = color(x, y);
      if (c) cv.set(x, y, c);
    }
}

// 밝기(0~n-1, 소수)를 색으로. 경계는 점을 살짝 섞어 부드럽게
const tone = (shades: RGB[], b: number, x: number, y: number, mix = 0.7) => shades[Math.max(0, Math.min(shades.length - 1, Math.floor(b + (bayer(x, y) - 0.375) * mix)))];

// 원기둥 빛: u 는 왼쪽 끝 -1 ~ 오른쪽 끝 1. 해가 왼쪽 위라 왼쪽 1/3 이 가장 밝고, 오른쪽 끝이 가장 어둡다.
// 맨 왼쪽 가장자리는 둥글게 돌아가서 한 단계 어둡다.
function cylLight(u: number, n: number) {
  const b = (n - 0.2) - (u + 0.45) * (n - 1) * 0.72;
  return u < -0.82 ? Math.min(b, n - 1.6) : b;
}

// 도토리 집 (3×3칸): 둥근 몸통 위에 비늘 무늬 모자. 모자 밑 그늘, 오목한 문, 창틀과 창턱
function acornHouse(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const body = P('#4A2E1A', '#6A4428', '#8E5E38', '#B07A4C', '#CC9866');
  const capC = P('#2E1C10', '#4A2E1A', '#6A4426', '#8C6036', '#B0804C', '#CCA068');
  // 몸통: 공 빛 + 둥글기를 따라 휘는 세로 결
  const bcy = y0 + 64;
  const brx = 34;
  const bry = 26.5;
  const inBody = (x: number, y: number) => {
    const dx = (x + 0.5 - cx) / brx;
    const dy = (y + 0.5 - bcy) / bry;
    return dx * dx + dy * dy <= 1 && y <= y0 + 90;
  };
  shape(cv, cx - brx - 1, bcy - bry - 1, cx + brx + 1, y0 + 91, inBody, (x, y) => {
    const dx = (x + 0.5 - cx) / brx;
    const dy = (y + 0.5 - bcy) / bry;
    const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    let b = 1.3 + (-dx * 0.55 - dy * 0.5 + nz * 0.55) * 2.4;
    const g = (Math.asin(clamp1(dx / Math.sqrt(Math.max(0.05, 1 - dy * dy)))) * 10) / Math.PI;
    if (Math.abs(g - Math.round(g)) < 0.07) b -= 0.9;
    if (dy > 0.82) b -= 0.6; // 땅에 닿는 쪽
    return tone(body, b, x, y);
  });
  // 모자 밑 그늘(몸통 위쪽에 고리 모양)
  const capBot = (x: number) => y0 + 45 + 8 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 44) ** 2));
  for (let x = cx - brx; x <= cx + brx; x++)
    for (let k = 0; k < 7; k++) {
      const y = Math.round(capBot(x)) + k;
      if (inBody(x, y) && inBody(x + 1, y) && inBody(x - 1, y)) darken(cv, x, y, 0.5 * (1 - k / 7));
    }
  // 모자: 위는 둥근 지붕, 아래는 납작한 테(위에서 보여 타원). 테 두께는 짙은 띠
  const inDome = (x: number, y: number) => {
    const dx = (x + 0.5 - cx) / 44;
    const dy = (y + 0.5 - (y0 + 42)) / (y < y0 + 42 ? 27 : 8);
    return dx * dx + dy * dy <= 1;
  };
  const inLip = (x: number, y: number) => {
    const dx = (x + 0.5 - cx) / 44;
    const dy = (y + 0.5 - (y0 + 45)) / 8;
    return dx * dx + dy * dy <= 1;
  };
  shape(cv, cx - 45, y0 + 14, cx + 45, y0 + 54, (x, y) => inDome(x, y) || inLip(x, y), (x, y) => {
    const dx = (x + 0.5 - cx) / 44;
    if (!inDome(x, y)) return tone(capC, 1.3 - dx * 1.1, x, y, 0); // 테 두께
    const dy = y < y0 + 42 ? (y + 0.5 - (y0 + 42)) / 27 : 0;
    const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    let b = 1.6 + (-dx * 0.7 - dy * 0.6 + nz * 0.35) * 2.4;
    if (!inDome(x, y + 1) || !inDome(x, y + 2)) return tone(capC, b + 0.6, x, y, 0); // 테 윗가장자리가 빛을 받음
    // 비늘: 비스듬한 마름모 격자(9점). 칸마다 아래 오른쪽 선은 어둡고, 왼쪽 위는 반짝
    const a = ((x - cx) * 0.85 + (y - y0) * 1.5 + 900) % 9;
    const c = ((cx - x) * 0.85 + (y - y0) * 1.5 + 900) % 9;
    if (a < 1.2 || c < 1.2) b -= 1.1;
    else if (a < 2.6 && c < 3.2) b += 0.8;
    return tone(capC, b, x, y, 0);
  });
  // 꼭지: 짧은 원기둥, 윗면이 보임
  const stemX = (y: number) => cx + 1 + (y0 + 20 - y) * 0.18;
  shape(cv, cx - 4, y0 + 3, cx + 6, y0 + 21, (x, y) => y >= y0 + 4 && y <= y0 + 20 && Math.abs(x + 0.5 - stemX(y)) <= 3, (x, y) => (y <= y0 + 5 ? C.wood[4] : tone(C.wood, cylLight((x + 0.5 - stemX(y)) / 3, 5), x, y)));
  // 문: 밝은 문틀 → 오목하게 들어간 문(틀 그늘이 왼쪽 위에 진다) → 돌 디딤판
  const inArch = (hw: number, top: number) => (x: number, y: number) => {
    if (y > y0 + 89 || Math.abs(x + 0.5 - cx) > hw) return false;
    const r = top + hw;
    return y >= r || (x + 0.5 - cx) ** 2 + (y + 0.5 - r) ** 2 <= hw * hw;
  };
  shape(cv, cx - 12, y0 + 64, cx + 12, y0 + 89, inArch(11.5, y0 + 64), (x, y) => tone(C.wood, x < cx - 4 ? 4 : x < cx + 6 ? 3.3 : 2.4, x, y));
  const door = inArch(8, y0 + 68);
  shape(cv, cx - 9, y0 + 67, cx + 9, y0 + 89, door, (x, y) => {
    let c = (x - cx + 9) % 4 === 0 ? C.wood[0] : x < cx ? C.wood[2] : C.wood[1];
    if (!door(x - 2, y) || !door(x, y - 2)) c = shade(c, 0.62);
    return c;
  });
  cv.rect(cx + 4, y0 + 80, cx + 5, y0 + 81, C.gold);
  shape(cv, cx - 14, y0 + 86, cx + 14, y0 + 92, (x, y) => ((x + 0.5 - cx) / 14) ** 2 + ((y + 0.5 - (y0 + 89)) / 3) ** 2 <= 1, (x, y) => (y >= y0 + 90 ? C.stone[1] : x < cx - 4 ? C.stone[4] : C.stone[3]));
  // 둥근 창: 둥근 몸통이라 양옆은 살짝 좁게. 창 안쪽 왼쪽 위에 틀 그늘, 아래에 창턱과 꽃
  for (const s of [-1, 1]) {
    const wx = cx + s * 22;
    const wy = y0 + 62;
    const rx = 5;
    shape(cv, wx - rx - 3, wy - 9, wx + rx + 3, wy + 9, (x, y) => ((x + 0.5 - wx) / (rx + 2.2)) ** 2 + ((y + 0.5 - wy) / 8.2) ** 2 <= 1, (x) => (x < wx ? C.wood[4] : C.wood[3]));
    const glass = (x: number, y: number) => ((x + 0.5 - wx) / rx) ** 2 + ((y + 0.5 - wy) / 6) ** 2 <= 1;
    shape(cv, wx - rx, wy - 6, wx + rx, wy + 6, glass, (x, y) => {
      if (x === wx || y === wy) return C.wood[1];
      if (!glass(x - 1, y - 1) || !glass(x - 2, y)) return rgb('#C89A3A');
      return y < wy && x < wx ? rgb('#FFF4C8') : rgb('#FFE08A');
    }, C.wood[0]);
    cv.rect(wx - 7, wy + 9, wx + 7, wy + 9, C.wood[4]);
    cv.rect(wx - 7, wy + 10, wx + 7, wy + 10, C.wood[2]);
    cv.rect(wx - 7, wy + 11, wx + 7, wy + 11, C.ink);
    for (const [fx, fc] of [
      [-4, C.flowers[0]],
      [0, C.flowers[1]],
      [4, C.flowers[3]],
    ] as [number, RGB][]) {
      cv.set(wx + fx, wy + 8, fc);
      cv.set(wx + fx + 1, wy + 7, shade(fc, 1.15));
    }
  }
}

// 수정 동굴 입구 (3×3칸): 이끼 덮인 바위 언덕(윗면이 보임), 나무 틀 갱도. 굴 안은 벽·천장·바닥이 안쪽으로 좁아진다
function caveMouth(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const stone = P('#34343C', '#4A4A54', '#66666F', '#86868E', '#A8A8AE', '#C8C8CC');
  const moss = P('#24482A', '#2E5E32', '#3E7A3C', '#58984A', '#7CB45E');
  const mcy = y0 + 56;
  const wob = (x: number) => (smooth(x, 0, 7, 41) - 0.5) * 0.14;
  const inMound = (x: number, y: number) => {
    if (y > y0 + 90) return false;
    const dx = (x + 0.5 - cx) / 46;
    const dy = (y + 0.5 - mcy) / 37;
    return dx * dx + dy * dy <= 1 + wob(x);
  };
  const mossEdge = (x: number) => mcy - 37 * (0.48 - (smooth(x, 3, 6, 9) - 0.5) * 0.3);
  shape(cv, cx - 48, y0 + 16, cx + 48, y0 + 90, inMound, (x, y) => {
    const dx = (x + 0.5 - cx) / 46;
    const dy = (y + 0.5 - mcy) / 37;
    const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    const l = -dx * 0.55 - dy * 0.55 + nz * 0.45;
    const me = mossEdge(x);
    const drip = rnd(x, 1, 77) > 0.8 ? 2 + (hash(x, 2, 77) % 4) : 0;
    if (y < me + drip && (y < me || x % 2 === 0 || drip > 3)) {
      // 이끼 윗면 (해를 많이 받음)
      let b = 2.2 + l * 1.8;
      if (y >= me - 1) b = 0.6; // 이끼 끝 그늘
      if (rnd(x, y, 13) > 0.9) b += 1;
      return tone(moss, b, x, y);
    }
    let b = 1.6 + l * 2.6;
    // 바위 켜: 앞으로 볼록하게 휘는 줄
    const ys = y - y0 - 4 * Math.sqrt(Math.max(0, 1 - dx * dx));
    if (ys % 7 < 1 && rnd(Math.floor(x / 5), Math.floor(ys / 7), 31) > 0.2) b -= 1.3;
    else if (ys % 7 < 2) b += 0.5;
    if (y >= me && y < me + 3) b -= 1 - (y - me) * 0.3; // 이끼 밑 그늘
    if (y > y0 + 86) b -= 0.7;
    return tone(stone, b, x, y);
  });
  // 언덕 밑 돌덩이
  cv.ball(cx - 41, y0 + 86, 7, 5, stone.slice(1, 5));
  cv.ball(cx + 42, y0 + 85, 6, 6, stone.slice(1, 5));
  cv.ball(cx + 34, y0 + 89, 4, 3, stone.slice(1, 5));
  // 갱도: 바깥 틀 L~R, T~B, 안쪽(먼) 구멍 L2~R2, T2~B2
  const L = cx - 15;
  const R = cx + 15;
  const T = y0 + 57;
  const B = y0 + 90;
  const L2 = cx - 5;
  const R2 = cx + 7;
  const T2 = y0 + 64;
  const B2 = y0 + 78;
  const wallC = { l: P('#1E1824', '#2A2232', '#362C40'), r: P('#2E2838', '#463E56', '#5E5470'), t: P('#141018', '#1C1622', '#241C2C'), b: P('#241E22', '#3A322E', '#544638') };
  for (let y = T; y <= B; y++)
    for (let x = L; x <= R; x++) {
      if (x >= L2 && x <= R2 && y >= T2 && y <= B2) {
        cv.set(x, y, rgb('#0C0812'));
        continue;
      }
      const tL = x < L2 ? (x - L) / (L2 - L) : 9;
      const tR = x > R2 ? (R - x) / (R - R2) : 9;
      const tT = y < T2 ? (y - T) / (T2 - T) : 9;
      const tB = y > B2 ? (B - y) / (B - B2) : 9;
      const t = Math.min(tL, tR, tT, tB);
      const face = t === tL ? wallC.l : t === tR ? wallC.r : t === tT ? wallC.t : wallC.b;
      let c = tone(face, 2.4 - t * 2.6, x, y);
      // 안쪽 버팀목 한 겹 (t ≈ 0.45 에서 고리)
      if (Math.abs(t - 0.45) < 0.06 && face !== wallC.b) c = C.wood[1];
      cv.set(x, y, c);
    }
  // 굴 안 수정 빛과 레일
  cv.ellipse(cx + 1, y0 + 73, 6, 4, rgb('#7AC0E8'), 0.22);
  crystal(cv, cx + 1, y0 + 78, 0.6);
  for (let y = B2 + 1; y <= B; y++) {
    const t = (B - y) / (B - B2);
    const half = 8 - t * 5;
    const mid = cx + t * 1;
    if (Math.round((1 - t) ** 2 * 12) % 3 === 0) cv.rect(mid - half - 1, y, mid + half + 1, y, C.wood[1]);
    cv.set(mid - half, y, C.stone[3]);
    cv.set(mid + half, y, C.stone[3]);
  }
  // 나무 틀: 기둥(앞면 + 왼쪽 빛), 들보(앞면 + 위에서 보이는 윗면)
  for (const px of [L - 4, R + 1]) {
    shape(cv, px - 1, T - 1, px + 4, B, (x, y) => x >= px - 1 && x <= px + 4 && y >= T - 1 && y <= B, (x, y) => (x === px ? C.wood[4] : (y + x * 3) % 9 === 0 ? C.wood[1] : C.wood[2]));
  }
  shape(cv, L - 8, T - 10, R + 8, T, (x, y) => x >= L - 8 && x <= R + 8 && y >= T - 10 && y <= T, (x, y) => {
    if (y <= T - 7) return x < cx ? C.wood[4] : C.wood[3]; // 윗면
    if (y === T - 6) return C.wood[4];
    return (x * 5 + y) % 11 === 0 ? C.wood[1] : C.wood[2];
  });
  cv.rect(L - 7, T - 6, R + 7, T - 6, C.wood[1]);
  for (const nx of [L - 2, R + 2]) cv.set(nx, T - 3, C.stone[4]);
  // 들보 밑 그늘(굴 위쪽)
  for (let x = L; x <= R; x++) for (let k = 0; k < 3; k++) darken(cv, x, T + k, 0.4 - k * 0.12);
  // 등불
  cv.rect(L - 1, T + 1, L - 1, T + 3, C.ink);
  cv.ellipse(L - 1, T + 7, 6, 6, rgb('#FFE08A'), 0.28);
  cv.ball(L - 1, T + 7, 2.5, 3, P('#C8A040', '#FFE08A', '#FFE08A', '#FFF8D8'));
  // 수정 무리
  crystal(cv, cx - 33, y0 + 89, 1.2);
  crystal(cv, cx + 32, y0 + 87, 1.1);
  crystal(cv, cx + 12, y0 + 30, 1.1);
}

// 큰 벌집 (3×3칸): 짚을 감아 올린 층층 벌집. 위층마다 아래층에 그늘, 착륙판이 있는 문
function beehive(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const gold = P('#6E4A0E', '#9A6A14', '#C08A20', '#E0AE34', '#F4CE5E', '#FCE69A');
  const tiers: [number, number, number][] = [
    [79, 33, 11],
    [62, 30, 10],
    [46, 25, 9.5],
    [32, 19.5, 8.5],
    [20, 13.5, 7],
    [11, 7.5, 5],
  ];
  tiers.forEach(([ty, rx, ry], k) => {
    const cy = y0 + ty;
    // 이 층이 놓이며 아래층에 지는 그늘
    if (k > 0)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const bot = cy + ry * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / rx) ** 2));
        for (let j = 0; j < 4; j++) darken(cv, x + 1, Math.round(bot) + j, 0.5 - j * 0.12);
      }
    const inT = (x: number, y: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
    shape(cv, cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, inT, (x, y) => {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
      let b = 2.1 + (-dx * 0.95 - dy * 0.7 + nz * 0.2) * 2.5;
      // 짚 감은 줄: 앞쪽이 아래로 처지는 곡선 두 줄
      const yc = (y + 0.5 - cy) - ry * 0.25 * Math.sqrt(Math.max(0, 1 - dx * dx));
      if (Math.abs(yc + ry * 0.25) < 0.6 || Math.abs(yc - ry * 0.45) < 0.6) b -= 1.3;
      if (Math.abs(yc - ry * 0.1) < 0.6 && (x + Math.round(cy)) % 5 === 0) b -= 1; // 묶은 끈
      return tone(gold, b, x, y, 0.4);
    });
  });
  // 꼭지 손잡이
  cv.rect(cx - 1, y0 + 2, cx + 1, y0 + 6, C.wood[2]);
  cv.rect(cx - 1, y0 + 2, cx - 1, y0 + 6, C.wood[4]);
  // 문: 어두운 구멍(안쪽 오른벽이 빛을 받음) + 착륙판(윗면이 보임)
  const doorIn = (x: number, y: number) => {
    if (y > y0 + 87 || Math.abs(x + 0.5 - cx) > 7) return false;
    return y >= y0 + 82 || (x + 0.5 - cx) ** 2 + (y + 0.5 - (y0 + 82)) ** 2 <= 49;
  };
  shape(cv, cx - 8, y0 + 74, cx + 8, y0 + 88, doorIn, (x, y) => (doorIn(x + 3, y) ? (doorIn(x, y - 3) ? rgb('#1E1208') : rgb('#140C06')) : rgb('#4A3214')), C.wood[0]);
  shape(cv, cx - 12, y0 + 87, cx + 12, y0 + 91, (x, y) => Math.abs(x + 0.5 - cx) <= 12 && y >= y0 + 87 && y <= y0 + 91, (x, y) => (y <= y0 + 88 ? (x < cx ? C.wood[4] : C.wood[3]) : C.wood[2]));
  // 벌: 몸 아래 땅(벌집 위)에 작은 그림자
  for (const [bx, by] of [
    [cx + 30, y0 + 18],
    [cx - 35, y0 + 38],
    [cx + 14, y0 + 84],
  ]) {
    darken(cv, bx + 2, by + 7, 0.4);
    darken(cv, bx + 3, by + 7, 0.4);
    cv.ellipse(bx - 2, by - 2, 2, 1.5, rgb('#EAF6FD'));
    cv.ellipse(bx + 2, by - 2, 2, 1.5, rgb('#EAF6FD'));
    cv.ball(bx, by, 2.6, 2, P('#4E3A22', '#F2C030', '#F2C030', '#FFF0A4'));
  }
  for (const sx of [x0 + 6, x0 + 88]) sunflower(cv, sx, y0 + 86);
}

// 풍차 (3×3칸): 둥근 탑(왼쪽 밝고 오른쪽 어두운 원기둥), 돌 받침, 고깔 지붕, 탑 위로 그림자를 드리우는 날개
function windmill(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const wall = P('#9C8E7A', '#B9AA94', '#D8CCB8', '#EDE4D4', '#FAF5EA');
  const roofC = P('#5E1C16', '#7E2820', '#B13E30', '#D85A48', '#F08A76');
  const stone = [C.stone[0], C.stone[1], C.stone[2], C.stone[3], C.stone[4]];
  const hwAt = (y: number) => 12 + (y - (y0 + 34)) * 0.13;
  const towerBot = (x: number) => y0 + 84 + 2.5 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 18.5) ** 2));
  const inTower = (x: number, y: number) => y >= y0 + 30 && Math.abs(x + 0.5 - cx) <= hwAt(y) && y <= towerBot(x);
  // 돌 받침: 윗면(타원) + 옆면 띠
  const inPlTop = (x: number, y: number) => ((x + 0.5 - cx) / 22) ** 2 + ((y + 0.5 - (y0 + 84)) / 4) ** 2 <= 1;
  const inPl = (x: number, y: number) => inPlTop(x, y) || (Math.abs(x + 0.5 - cx) <= 22 && y >= y0 + 84 && y <= Math.min(y0 + 90, y0 + 87 + 4 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 22) ** 2))));
  shape(cv, cx - 23, y0 + 79, cx + 23, y0 + 91, inPl, (x, y) => {
    const u = (x + 0.5 - cx) / 22;
    if (inPlTop(x, y)) return tone(stone, 3.6 - u * 1.2, x, y);
    const row = Math.floor((y - y0) / 3);
    if ((y - y0) % 3 === 0 || (x + row * 4) % 8 === 0) return stone[0];
    return tone(stone, 2.6 - (u + 0.4) * 1.4, x, y);
  });
  // 탑
  shape(cv, cx - 20, y0 + 30, cx + 20, y0 + 88, inTower, (x, y) => {
    const u = (x + 0.5 - cx) / hwAt(y);
    let b = cylLight(u, 5);
    const yc = y - y0 - 2.5 * Math.sqrt(Math.max(0, 1 - u * u));
    if (Math.floor(yc) % 9 === 0 && x % 2 === 0) b -= 0.8; // 회벽 줄
    if (rnd(x, y, 19) > 0.93) b -= 0.7;
    return tone(wall, b, x, y);
  });
  // 처마 밑 그늘
  for (let x = cx - 18; x <= cx + 18; x++) {
    const eave = y0 + 34 + 5 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 18) ** 2));
    for (let k = 1; k <= 6; k++) if (inTower(x, Math.round(eave) + k)) darken(cv, x, Math.round(eave) + k, 0.55 - k * 0.08);
  }
  // 문(아치, 오목) + 디딤돌
  const door = (x: number, y: number) => Math.abs(x + 0.5 - cx) <= 6 && y <= towerBot(x) - 1 && (y >= y0 + 75 || (x + 0.5 - cx) ** 2 + (y + 0.5 - (y0 + 75)) ** 2 <= 36);
  const frame = (x: number, y: number) => Math.abs(x + 0.5 - cx) <= 8 && y <= towerBot(x) - 1 && (y >= y0 + 75 || (x + 0.5 - cx) ** 2 + (y + 0.5 - (y0 + 75)) ** 2 <= 64);
  shape(cv, cx - 9, y0 + 66, cx + 9, y0 + 87, frame, (x) => (x < cx ? C.wood[3] : C.wood[2]));
  shape(cv, cx - 7, y0 + 68, cx + 7, y0 + 87, door, (x, y) => {
    let c = (x - cx + 7) % 4 === 0 ? C.wood[0] : C.wood[1];
    if (!door(x - 2, y) || !door(x, y - 2)) c = shade(c, 0.62);
    return c;
  });
  cv.set(cx + 3, y0 + 80, C.gold);
  shape(cv, cx - 10, y0 + 86, cx + 10, y0 + 91, (x, y) => ((x + 0.5 - cx) / 10) ** 2 + ((y + 0.5 - (y0 + 88.5)) / 2.6) ** 2 <= 1, (_x, y) => (y >= y0 + 90 ? C.stone[1] : C.stone[4]));
  // 창: 아치 창 + 창턱(윗면)
  const win = (x: number, y: number) => Math.abs(x + 0.5 - (cx - 3)) <= 3.5 && y <= y0 + 62 && (y >= y0 + 55 || (x + 0.5 - (cx - 3)) ** 2 + (y + 0.5 - (y0 + 55)) ** 2 <= 12.25);
  shape(cv, cx - 8, y0 + 50, cx + 2, y0 + 63, win, (x, y) => (!win(x - 1, y) || !win(x, y - 1) ? rgb('#4E7890') : (x + y) % 5 === 0 ? rgb('#E8F6FF') : rgb('#9ED0E8')));
  cv.rect(cx - 8, y0 + 63, cx + 2, y0 + 63, C.wood[4]);
  cv.rect(cx - 8, y0 + 64, cx + 2, y0 + 64, C.wood[1]);
  // 고깔 지붕: 위 끝(apex)에서 처마 타원까지. 처마 두께는 짙은 띠
  const ax = cx + 1;
  const ay = y0 + 6;
  const ey = y0 + 33;
  const inCone = (x: number, y: number) => {
    const dx = x + 0.5 - cx;
    if (y >= ay && y <= ey && Math.abs(x + 0.5 - (ax + (cx - ax) * ((y - ay) / (ey - ay)))) <= 19 * ((y - ay) / (ey - ay))) return true;
    return (dx / 19) ** 2 + ((y + 0.5 - ey) / 5) ** 2 <= 1;
  };
  const inRim = (x: number, y: number) => ((x + 0.5 - cx) / 19) ** 2 + ((y + 0.5 - (ey + 2)) / 5) ** 2 <= 1;
  shape(cv, cx - 20, ay - 1, cx + 20, ey + 8, (x, y) => inCone(x, y) || inRim(x, y), (x, y) => {
    if (!inCone(x, y)) return tone(roofC, 1.2 - (x + 0.5 - cx) / 19, x, y);
    const hw = y <= ey ? Math.max(1, 19 * ((y - ay) / (ey - ay))) : 19;
    const u = clamp1((x + 0.5 - cx) / hw);
    let b = cylLight(u, 5);
    const yy = y - ay + 5 * Math.sqrt(Math.max(0, 1 - u * u)) * Math.min(1, (y - ay) / (ey - ay));
    if (Math.floor(yy) % 4 === 0) b -= 1; // 기와 줄
    return tone(roofC, b, x, y);
  });
  cv.ball(ax, ay - 1, 2.5, 2.5, [C.goldDark, C.goldDark, C.gold, rgb('#FFF4C8')]);
  // 날개: 탑과 지붕 위로 그림자를 먼저 드리우고, 그 위에 날개
  const hub = { x: cx, y: y0 + 42 };
  const blade: [number, number, RGB][] = [];
  for (let q = 0; q < 4; q++) {
    const ang = ((30 + q * 90) * Math.PI) / 180;
    const d = [Math.cos(ang), Math.sin(ang)];
    const n = [-d[1], d[0]];
    for (let k = 4; k <= 40; k += 0.5) {
      const sx = hub.x + d[0] * k;
      const sy = hub.y + d[1] * k;
      blade.push([sx, sy, C.wood[1]]);
      if (k >= 11)
        for (let s = 1; s <= 7; s += 0.5) {
          const edge = s >= 6.5 || k >= 39.5 || Math.abs(k - 11) < 0.5;
          const lat = Math.abs((k % 5) - 2.5) < 0.4 || Math.abs(s - 3.5) < 0.3;
          blade.push([sx + n[0] * s, sy + n[1] * s, edge ? C.wood[1] : lat ? C.wood[3] : s < 3.5 ? C.plaster[3] : C.plaster[2]]);
        }
    }
  }
  const seen = new Set<number>();
  for (const [x, y] of blade) {
    const sx = Math.round(x) + 3;
    const sy = Math.round(y) + 4;
    const key = sy * 4096 + sx;
    if (seen.has(key)) continue;
    seen.add(key);
    if (inTower(sx, sy) || inCone(sx, sy)) darken(cv, sx, sy, 0.5);
  }
  for (const [x, y, c] of blade) cv.set(x, y, c);
  // 날개 축 상자 (앞으로 튀어나옴: 윗면 밝음)
  cv.rect(hub.x - 3, hub.y - 4, hub.x + 3, hub.y + 3, C.wood[2]);
  cv.rect(hub.x - 3, hub.y - 4, hub.x + 3, hub.y - 3, C.wood[4]);
  cv.rect(hub.x - 4, hub.y - 5, hub.x + 4, hub.y - 5, C.ink);
  cv.rect(hub.x - 4, hub.y + 4, hub.x + 4, hub.y + 4, C.ink);
  cv.rect(hub.x - 4, hub.y - 4, hub.x - 4, hub.y + 3, C.ink);
  cv.rect(hub.x + 4, hub.y - 4, hub.x + 4, hub.y + 3, C.ink);
  cv.ball(hub.x, hub.y, 2.2, 2.2, [C.goldDark, C.goldDark, C.gold, rgb('#FFF4C8')]);
}

// 빨간 헛간 (3×3칸): 꺾인 지붕(감브렐)의 앞 박공 + 뒤로 이어지는 지붕 윗면. 왼쪽 비탈은 밝고 오른쪽은 어둡다
function barn(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const D = 22; // 지붕이 뒤로 이어지는 깊이 (화면에서는 위로)
  const slate = P('#3A3A44', '#52525C', '#6E6E78', '#8E8E96', '#B0B0B6', '#D0D0D4');
  // 앞 박공 지붕선: 용마루 y0+30, 꺾임 (±26, y0+38), 처마 (±37, y0+54)
  const front = (x: number) => {
    const a = Math.abs(x + 0.5 - cx);
    return a <= 26 ? y0 + 30 + (8 * a) / 26 : y0 + 38 + (16 * (a - 26)) / 11;
  };
  const inRoof = (x: number, y: number) => Math.abs(x + 0.5 - cx) <= 37 && y <= front(x) + 2 && y >= front(x) - D;
  shape(cv, cx - 38, y0 + 6, cx + 38, y0 + 57, inRoof, (x, y) => {
    const dx = x + 0.5 - cx;
    const a = Math.abs(dx);
    if (y >= front(x)) return C.cream; // 앞 박공 흰 테
    // 면마다 밝기: 왼쪽 가파른 면 > 왼쪽 완만한 면 > 오른쪽 완만한 면 > 오른쪽 가파른 면
    let b = dx < 0 ? (a > 26 ? 3.3 : 3.9) : a > 26 ? 1.2 : 2.5;
    if (a < 1) b = 4.6; // 용마루
    if (Math.abs(a - 26) < 0.8) b = dx < 0 ? 4.4 : 1.4; // 꺾인 곳
    // 너와: 용마루와 나란한 세로 줄 + 엇갈린 끊김
    const col = Math.floor(a / 4);
    if (a % 4 < 1 && a > 2) b -= 0.9;
    else if ((y + col * 3) % 6 === 0) b -= 0.6;
    // 뒤쪽 끝은 살짝 어둡게 (멀리)
    if (y < front(x) - D + 2) b -= 0.6;
    return tone(slate, b, x, y, 0);
  });
  // 벽 (앞 박공 포함): 붉은 세로 널, 왼쪽 밝게
  const inWall = (x: number, y: number) => Math.abs(x + 0.5 - cx) <= 34 && y > front(x) + 2 && y <= y0 + 90;
  shape(cv, cx - 35, y0 + 30, cx + 35, y0 + 90, inWall, (x, y) => {
    const u = (x + 0.5 - cx) / 34;
    if (y >= y0 + 87) return (x + Math.floor((y - y0) / 2) * 3) % 6 === 0 ? C.stone[0] : C.stone[2]; // 돌 밑단
    if ((x - cx + 34) % 5 === 0) return C.red[0];
    return u < -0.55 ? C.red[3] : u < 0.45 ? C.red[2] : C.red[1];
  });
  // 처마 밑 그늘
  for (let x = cx - 34; x <= cx + 34; x++) for (let k = 0; k < 3; k++) if (inWall(x, Math.round(front(x)) + 3 + k)) darken(cv, x, Math.round(front(x)) + 3 + k, 0.45 - k * 0.13);
  // 건초 올리는 들보 (앞으로 튀어나옴) + 줄
  cv.rect(cx - 2, y0 + 33, cx + 2, y0 + 37, C.wood[2]);
  cv.rect(cx - 2, y0 + 33, cx + 2, y0 + 33, C.wood[4]);
  cv.rect(cx - 3, y0 + 32, cx + 3, y0 + 32, C.ink);
  cv.rect(cx - 3, y0 + 38, cx + 3, y0 + 38, C.ink);
  // 다락 문: 흰 틀, 오목한 안(왼쪽 위 그늘), 건초
  cv.rect(cx - 8, y0 + 40, cx + 8, y0 + 53, C.cream);
  cv.rect(cx - 9, y0 + 39, cx + 9, y0 + 39, C.ink);
  cv.rect(cx - 9, y0 + 54, cx + 9, y0 + 54, C.ink);
  cv.rect(cx - 9, y0 + 40, cx - 9, y0 + 53, C.ink);
  cv.rect(cx + 9, y0 + 40, cx + 9, y0 + 53, C.ink);
  cv.rect(cx - 6, y0 + 42, cx + 6, y0 + 51, C.straw[3]);
  cv.rect(cx - 6, y0 + 42, cx + 6, y0 + 43, C.straw[1]);
  cv.rect(cx - 6, y0 + 42, cx - 5, y0 + 51, C.straw[1]);
  for (let k = 0; k < 13; k++) {
    cv.set(cx - 6 + k, y0 + 51 - (k % 3), C.straw[5]);
    cv.set(cx - 6 + k, y0 + 47 - ((k * 2) % 3), C.straw[4]);
  }
  cv.rect(cx, y0 + 38, cx, y0 + 41, C.wood[0]);
  // 큰 문 두 짝 (X 무늬), 문 안쪽 위·왼쪽 그늘, 밑으로 삐져나온 건초
  cv.rect(cx - 17, y0 + 60, cx + 17, y0 + 89, C.cream);
  cv.rect(cx - 18, y0 + 59, cx + 18, y0 + 59, C.ink);
  cv.rect(cx - 18, y0 + 60, cx - 18, y0 + 89, C.ink);
  cv.rect(cx + 18, y0 + 60, cx + 18, y0 + 89, C.ink);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? cx - 15 : cx + 2;
    const xb = s < 0 ? cx - 2 : cx + 15;
    for (let y = y0 + 62; y <= y0 + 88; y++)
      for (let x = xa; x <= xb; x++) {
        const fx = (x - xa) / (xb - xa);
        const fy = (y - y0 - 62) / 26;
        const onX = Math.abs(fx - fy) < 0.06 || Math.abs(fx - (1 - fy)) < 0.06;
        let c = onX ? C.cream : (x - xa) % 4 === 0 ? C.red[0] : s < 0 ? C.red[2] : C.red[1];
        if (y < y0 + 64 || (s < 0 && x < xa + 2)) c = shade(c, 0.66);
        cv.set(x, y, c);
      }
  }
  cv.rect(cx - 1, y0 + 60, cx + 1, y0 + 89, C.cream);
  cv.set(cx - 3, y0 + 76, C.stone[1]);
  cv.set(cx + 3, y0 + 76, C.stone[1]);
  for (let k = 0; k < 16; k++) if (k % 3 !== 1) cv.set(cx - 12 + k * 1.6, y0 + 89 - (k % 2), C.straw[4]);
  // 사과 바구니: 위에서 보이는 둥근 테 안에 사과, 옆면은 엮은 짚
  for (const bx of [cx - 42, cx + 41]) {
    shape(cv, bx - 7, y0 + 80, bx + 7, y0 + 91, (x, y) => Math.abs(x + 0.5 - bx) <= 6.5 && y >= y0 + 83 && y <= y0 + 90 + (Math.abs(x + 0.5 - bx) < 5 ? 1 : 0), (x, y) => ((x + y) % 3 === 0 ? C.straw[1] : x < bx ? C.straw[3] : C.straw[2]));
    cv.ellipse(bx, y0 + 83, 6.5, 2.5, C.straw[4]);
    cv.ellipse(bx, y0 + 83, 5, 1.6, C.wood[0]);
    for (const [ax, ay] of [
      [-3, 81.5],
      [1, 81],
      [4, 82],
      [-1, 79.5],
    ]) cv.ball(bx + ax, y0 + ay, 2.2, 2.2, [C.red[0], C.red[1], C.red[2], C.red[3]], C.ink);
  }
}

// 빛나는 버섯 집 (3×3칸): 원기둥 기둥, 위에서 보이는 둥근 갓(빛나는 점은 둥글기를 따라 좁아짐), 갓 테와 갓 밑 그늘
function mushroomHouse(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const glow = rgb('#B8F0FF');
  cv.ellipse(cx, y0 + 50, 52, 46, glow, 0.1);
  const wall = P('#9C8E7A', '#B9AA94', '#D8CCB8', '#EDE4D4', '#FAF5EA');
  const capC = P('#221C46', '#2E2A5A', '#3E3474', '#4E3E8A', '#6A56B0', '#8C7AD0', '#A898E4');
  // 기둥: 아래로 조금 넓어지는 원기둥, 바닥은 앞으로 볼록
  const hwAt = (y: number) => 15 + (y - (y0 + 44)) * 0.09;
  const bot = (x: number) => y0 + 87 + 3 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 19) ** 2));
  const inStem = (x: number, y: number) => y >= y0 + 40 && Math.abs(x + 0.5 - cx) <= hwAt(y) && y <= bot(x);
  shape(cv, cx - 20, y0 + 40, cx + 20, y0 + 91, inStem, (x, y) => {
    const u = (x + 0.5 - cx) / hwAt(y);
    let b = cylLight(u, 5);
    if (rnd(x, y, 23) > 0.94) b -= 0.7;
    if (y > bot(x) - 2) b -= 0.8;
    return tone(wall, b, x, y);
  });
  // 갓 밑 그늘 (기둥 위쪽)
  for (let x = cx - 19; x <= cx + 19; x++) {
    const rim = y0 + 49 + 9 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 47) ** 2));
    for (let k = 0; k < 8; k++) if (inStem(x, Math.round(rim) + k)) darken(cv, x, Math.round(rim) + k, 0.6 - k * 0.07);
  }
  // 문: 오목한 아치 + 돌 디딤판
  const door = (x: number, y: number) => Math.abs(x + 0.5 - cx) <= 6.5 && y <= bot(x) - 1 && (y >= y0 + 77 || (x + 0.5 - cx) ** 2 + (y + 0.5 - (y0 + 77)) ** 2 <= 42);
  const frame = (x: number, y: number) => Math.abs(x + 0.5 - cx) <= 9 && y <= bot(x) - 1 && (y >= y0 + 77 || (x + 0.5 - cx) ** 2 + (y + 0.5 - (y0 + 77)) ** 2 <= 81);
  shape(cv, cx - 10, y0 + 67, cx + 10, y0 + 90, frame, (x) => (x < cx ? C.wood[3] : C.wood[2]));
  shape(cv, cx - 7, y0 + 70, cx + 7, y0 + 90, door, (x, y) => {
    let c = (x - cx + 7) % 4 === 0 ? C.wood[0] : C.wood[1];
    if (!door(x - 2, y) || !door(x, y - 2)) c = shade(c, 0.62);
    return c;
  });
  cv.set(cx + 3, y0 + 82, C.gold);
  shape(cv, cx - 12, y0 + 87, cx + 12, y0 + 92, (x, y) => ((x + 0.5 - cx) / 12) ** 2 + ((y + 0.5 - (y0 + 89.5)) / 2.6) ** 2 <= 1, (_x, y) => (y >= y0 + 91 ? C.stone[1] : C.stone[3]));
  // 등불 창 (둥근 틀, 창턱)
  const wx = cx - 9;
  const wy = y0 + 60;
  cv.ellipse(wx, wy, 8, 7, rgb('#FFE08A'), 0.22);
  shape(cv, wx - 6, wy - 6, wx + 6, wy + 6, (x, y) => (x + 0.5 - wx) ** 2 + (y + 0.5 - wy) ** 2 <= 25, (x) => (x < wx ? C.wood[4] : C.wood[3]));
  const glass = (x: number, y: number) => (x + 0.5 - wx) ** 2 + (y + 0.5 - wy) ** 2 <= 9;
  shape(cv, wx - 3, wy - 3, wx + 3, wy + 3, glass, (x, y) => (!glass(x - 1, y - 1) ? rgb('#C89A3A') : x === wx || y === wy ? C.wood[1] : rgb('#FFF0B0')), C.wood[0]);
  cv.rect(wx - 5, wy + 6, wx + 5, wy + 6, C.wood[4]);
  cv.rect(wx - 5, wy + 7, wx + 5, wy + 7, C.wood[1]);
  // 갓: 위는 둥근 지붕, 아래는 위에서 보이는 납작한 타원. 그 밑에 두꺼운 테
  const inDome = (x: number, y: number) => {
    const dx = (x + 0.5 - cx) / 47;
    const dy = (y + 0.5 - (y0 + 40)) / (y < y0 + 40 ? 30 : 9);
    return dx * dx + dy * dy <= 1;
  };
  const inLip = (x: number, y: number) => ((x + 0.5 - cx) / 47) ** 2 + ((y + 0.5 - (y0 + 43)) / 9) ** 2 <= 1;
  shape(cv, cx - 48, y0 + 9, cx + 48, y0 + 53, (x, y) => inDome(x, y) || inLip(x, y), (x, y) => {
    const dx = (x + 0.5 - cx) / 47;
    if (!inDome(x, y)) return (x + y) % 5 === 0 ? rgb('#7AC8E8') : tone(capC, 1.4 - dx * 1.1, x, y, 0); // 테 두께, 빛이 새는 주름
    const dy = y < y0 + 40 ? (y + 0.5 - (y0 + 40)) / 30 : 0;
    const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    let b = 2.2 + (-dx * 0.75 - dy * 0.6 + nz * 0.35) * 2.6;
    if (!inDome(x, y + 1) || !inDome(x, y + 2)) b += 0.8; // 테 윗가장자리 빛
    return tone(capC, b, x, y, 0.3);
  });
  // 빛나는 점: 갓 둥글기를 따라 가장자리로 갈수록 좁아짐
  for (const [dx, dy, r] of [
    [-22, -14, 6.5],
    [9, -22, 6.5],
    [27, -8, 5],
    [-3, -2, 4.5],
    [-35, 0, 3.5],
    [37, 4, 3],
  ]) {
    const sx = cx + dx;
    const sy = y0 + 40 + dy;
    const k = Math.sqrt(Math.max(0.35, 1 - (dx / 47) ** 2));
    cv.ellipse(sx, sy, r * k + 3, r * 0.8 + 2, glow, 0.28);
    cv.ball(sx, sy, Math.max(1.5, r * k), r * 0.75, P('#7AC8E8', '#B8F0FF', '#D8F8FF', '#FFFFFF'), null);
  }
}

// 연못과 무지개 다리 (3×3칸): 돌 테두리, 먼 쪽 안벽이 보이는 오목한 물, 위가 보이는 나무 다리 바닥 + 무지개 옆면 + 난간
function pond(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const cy = y0 + 58;
  const water = P('#1E5288', '#2E6AA8', '#3E86C4', '#5AA2DA', '#86C2EC', '#C4E4F8');
  const earth = P('#4A3A2A', '#6A5440', '#8A7458');
  // 둑 윗면(모래)
  const inBank = (x: number, y: number) => ((x + 0.5 - cx) / 47) ** 2 + ((y + 0.5 - cy) / 29) ** 2 <= 1;
  shape(cv, cx - 48, cy - 30, cx + 48, cy + 30, inBank, (x, y) => tone(P('#B8A47E', '#CDBB94', '#DED0AE'), 1.4 - (x + 0.5 - cx) / 60 - (y + 0.5 - cy) / 60 + (rnd(x, y, 41) > 0.85 ? -0.8 : 0), x, y), null);
  // 오목한 곳: 물(아래로 4점 내려간 타원)과 그 위로 보이는 먼 쪽 안벽
  const inHole = (x: number, y: number) => ((x + 0.5 - cx) / 42) ** 2 + ((y + 0.5 - cy) / 24) ** 2 <= 1;
  const inWater = (x: number, y: number) => inHole(x, y) && ((x + 0.5 - cx) / 42) ** 2 + ((y + 0.5 - (cy + 4)) / 23) ** 2 <= 1;
  const waterTop = (x: number) => cy + 4 - 23 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / 42) ** 2));
  shape(cv, cx - 43, cy - 25, cx + 43, cy + 25, inHole, (x, y) => {
    if (!inWater(x, y)) return tone(earth, (y - (waterTop(x) - 4)) < 1.5 ? 2 : 1 - (x + 0.5 - cx) / 80, x, y); // 안벽: 위 끝은 밝은 흙 턱
    const d = y - waterTop(x);
    let b = 3.2 + (y + 0.5 - cy) / 16 - Math.abs(x + 0.5 - cx) / 50;
    if (d < 3) b -= 1.6 - d * 0.4; // 안벽 그늘
    if ((y + Math.round(Math.sin(x / 5) * 1.5)) % 6 === 0 && rnd(x, y, 3) > 0.45 && d > 3) b += 1.4; // 잔물결
    return tone(water, b, x, y);
  }, C.ink);
  // 둑 둘레 돌 (윗면 밝게)
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + 0.1;
    if (Math.abs(Math.cos(a)) > 0.93) continue; // 다리 끝자리
    const sx = cx + Math.cos(a) * 45;
    const sy = cy + Math.sin(a) * 27.5;
    const r = 2.6 + (hash(k, 5, 7) % 3) * 0.6;
    cv.ball(sx, sy, r + 0.6, r, C.stone.slice(1, 5));
  }
  // 연잎: 물 위 그림자 먼저
  for (const [lx, ly] of [
    [cx - 26, cy + 12],
    [cx + 22, cy + 15],
    [cx + 30, cy - 2],
  ]) {
    for (let x = lx - 4; x <= lx + 6; x++) darken(cv, x, ly + 3, 0.35);
    cv.ball(lx, ly, 5, 3.2, P('#2E6A2A', '#3E8A38', '#58A64C', '#7CC064'));
    cv.set(lx + 2, ly, shade(rgb('#3E8A38'), 0.7));
    cv.set(lx + 3, ly, shade(rgb('#3E8A38'), 0.7));
    cv.set(lx + 1, ly - 3, rgb('#F59AC2'));
    cv.set(lx, ly - 3, rgb('#FFD0E4'));
  }
  // 무지개 다리: 옆면 맨 위 줄 = topY(x). 바닥은 그 위로 DK 점 (뒤쪽). 물에 비친 모습과 그림자 먼저
  const cols = ['#E0584B', '#F08A3C', '#F2C23B', '#5FB36A', '#4F8AD0', '#B577C9'].map(rgb);
  const DK = 7;
  const topY = (x: number) => {
    const t = (x + 0.5 - cx) / 40;
    return Math.round(cy - 14 - (1 - t * t) * 16);
  };
  for (let x = cx - 38; x <= cx + 38; x++) {
    const t = (x - cx) / 40;
    const refl = cy + 6 + Math.round((1 - t * t) * 9);
    cols.forEach((c, k) => {
      if (k % 2 === 0 && inWater(x, refl + (k >> 1))) cv.set(x, refl + (k >> 1), c, 0.22);
    });
    for (let k = 0; k < 3; k++) if (inWater(x + 4, topY(x) + 12 + k)) darken(cv, x + 4, topY(x) + 12 + k, 0.3);
  }
  // 다리 받침 기둥
  for (let x = cx - 30; x <= cx + 30; x += 10) {
    const yb = topY(x) + cols.length + 1;
    cv.rect(x, yb, x + 1, Math.min(yb + 7, cy + 8), C.wood[2]);
    cv.set(x, yb, C.wood[3]);
  }
  // 뒤 난간
  for (let x = cx - 40; x <= cx + 40; x++) {
    const ty = topY(x) - DK;
    if ((x - cx + 40) % 8 === 0) cv.rect(x, ty - 5, x, ty - 1, C.cream);
    cv.set(x, ty - 5, C.plaster[1]);
  }
  // 바닥: 위에서 보이는 널빤지 (오르막 왼쪽은 밝고, 내리막 오른쪽은 어둡게)
  for (let x = cx - 40; x <= cx + 40; x++) {
    const ty = topY(x);
    const up = x < cx;
    for (let y = ty - DK; y < ty; y++) {
      const seam = (x - cx + 40) % 4 === 0;
      const c = y === ty - DK ? C.ink : seam ? (up ? C.wood[3] : C.wood[2]) : up ? C.wood[4] : C.wood[3];
      cv.set(x, y, c);
    }
  }
  // 옆면 무지개 + 앞 난간
  for (let x = cx - 40; x <= cx + 40; x++) {
    const ty = topY(x);
    cols.forEach((c, k) => cv.set(x, ty + k, k === 0 ? shade(c, 1.12) : c));
    cv.set(x, ty + cols.length, C.ink);
    if ((x - cx + 40) % 10 === 0) cv.rect(x, ty - 3, x, ty - 1, C.cream);
    cv.set(x, ty - 4, C.cream);
    cv.set(x, ty - 5, C.ink);
  }
  for (const ex of [cx - 41, cx + 41]) cv.rect(ex, topY(ex) - DK, ex, topY(ex) + cols.length, C.ink);
}


const LANDMARKS = [acornHouse, mushroomHouse, caveMouth, beehive, windmill, pond, barn];
// 큰 건물 그림자: 가운데에서 왼쪽 끝, 오른쪽 끝, 높이 (연못은 땅에 붙어 그림자 없음)
const LANDMARK_SHADOW: ([number, number, number] | null)[] = [[-36, 36, 76], [-44, 44, 62], [-46, 46, 66], [-33, 33, 84], [-20, 20, 80], null, [-37, 37, 80]];
const isPine = (pal: Biome, seed: number) => pal.deco === 'crystal' || (pal.deco === 'breeze' && seed % 3 === 0);

// 간식 가판대 (2×2칸): 줄무늬 차양, 간식 진열대, 간판
function stall(cv: Canvas, x0: number, y0: number, color: RGB) {
  cv.rect(x0 + 6, y0 + 58, x0 + 60, y0 + 62, C.shadow, 0.3);
  // 기둥
  for (const px of [x0 + 8, x0 + 54]) cv.rect(px, y0 + 22, px + 2, y0 + 58, C.wood[2]);
  // 진열대
  cv.rect(x0 + 6, y0 + 42, x0 + 58, y0 + 58, C.wood[2]);
  cv.rect(x0 + 6, y0 + 42, x0 + 58, y0 + 44, C.wood[4]);
  for (let x = x0 + 10; x < x0 + 58; x += 8) cv.rect(x, y0 + 46, x, y0 + 57, C.wood[1]);
  cv.rect(x0 + 5, y0 + 42, x0 + 5, y0 + 58, C.ink);
  cv.rect(x0 + 59, y0 + 42, x0 + 59, y0 + 58, C.ink);
  cv.rect(x0 + 5, y0 + 58, x0 + 59, y0 + 58, C.ink);
  // 간식: 쿠키·사과·꿀단지·파이
  cv.ball(x0 + 16, y0 + 38, 4, 3, P('#8A5A2A', '#B88040', '#D8A860', '#F0C88A'));
  cv.set(x0 + 15, y0 + 37, C.wood[0]);
  cv.set(x0 + 18, y0 + 38, C.wood[0]);
  cv.ball(x0 + 27, y0 + 38, 3, 3, [C.red[0], C.red[1], C.red[2], C.red[3]]);
  cv.rect(x0 + 34, y0 + 33, x0 + 41, y0 + 41, rgb('#E8B436'));
  cv.rect(x0 + 34, y0 + 32, x0 + 41, y0 + 33, C.wood[1]);
  cv.ball(x0 + 50, y0 + 39, 5, 3, P('#9A6A2A', '#C89048', '#E8B468', '#F8D898'));
  // 차양
  for (let y = y0 + 14; y <= y0 + 26; y++)
    for (let x = x0 + 2; x <= x0 + 62; x++) {
      const stripe = Math.floor((x - x0 - 2) / 6) % 2;
      const wave = y >= y0 + 24 && (x - x0) % 6 >= 4;
      if (wave) continue;
      const edgePx = y === y0 + 14 || x === x0 + 2 || x === x0 + 62;
      cv.set(x, y, edgePx ? C.ink : stripe ? C.cream : y < y0 + 18 ? shade(color, 1.12) : color);
    }
  // 간판
  cv.rect(x0 + 20, y0 + 4, x0 + 44, y0 + 13, C.ink);
  cv.rect(x0 + 21, y0 + 5, x0 + 43, y0 + 12, C.paper[1]);
  cv.ball(x0 + 32, y0 + 8.5, 2.5, 2.5, P('#8A5A2A', '#B88040', '#D8A860', '#F0C88A'), null);
}

// 천하제일 수학대회 큰 천막 (4×3칸): 줄무늬 원뿔 지붕, 깃발, 별 장식
function bigTent(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 64;
  cv.ellipse(cx + 6, y0 + 92, 56, 6, C.shadow, 0.32);
  const colors = [C.red[2], STAGE_COLORS[2], STAGE_COLORS[1], STAGE_COLORS[4]];
  // 벽
  for (let y = y0 + 50; y <= y0 + 90; y++)
    for (let x = cx - 52; x <= cx + 52; x++) {
      const k = Math.floor((x - cx + 52) / 9);
      let c = k % 2 ? C.plaster[3] : colors[k % 4 === 0 ? 0 : 2];
      if (x > cx + 30) c = shade(c, 0.86);
      cv.set(x, y, x === cx - 52 || x === cx + 52 || y === y0 + 90 ? C.ink : c);
    }
  // 입구
  for (let y = y0 + 60; y <= y0 + 89; y++) {
    const hw = 6 + Math.round((y - y0 - 60) * 0.4);
    for (let x = cx - hw; x <= cx + hw; x++) cv.set(x, y, rgb('#3A2830'));
  }
  // 지붕
  for (let y = y0 + 6; y <= y0 + 54; y++) {
    const t = (y - y0 - 6) / 48;
    const hw = Math.round(2 + t * 58);
    for (let x = cx - hw; x <= cx + hw; x++) {
      if (y >= y0 + 51 && (x - cx + 100) % 10 < 3) continue;
      const k = Math.floor(((x - cx) / Math.max(1, hw)) * 4 + 4);
      let c = k % 2 ? C.cream : C.red[2];
      if (x < cx - hw / 2) c = k % 2 ? C.cream : C.red[3];
      if (x > cx + hw / 2) c = k % 2 ? C.plaster[1] : C.red[1];
      cv.set(x, y, x === cx - hw || x === cx + hw || y === y0 + 6 ? C.ink : c);
    }
  }
  // 깃발과 별
  cv.rect(cx, y0 - 8, cx + 1, y0 + 6, C.wood[1]);
  for (let k = 0; k < 8; k++) cv.rect(cx + 2, y0 - 8 + Math.floor(k / 2), cx + 2 + 9 - k, y0 - 8 + Math.floor(k / 2), C.gold);
  for (const [sx, sy] of [
    [cx - 30, y0 + 36],
    [cx + 28, y0 + 34],
    [cx, y0 + 24],
  ]) {
    cv.set(sx, sy - 2, C.gold);
    cv.rect(sx - 2, sy - 1, sx + 2, sy - 1, C.gold);
    cv.rect(sx - 1, sy, sx + 1, sy, C.gold);
    cv.set(sx - 1, sy + 1, C.gold);
    cv.set(sx + 1, sy + 1, C.gold);
  }
  // 메달 간판
  cv.ball(cx, y0 + 66, 6, 6, [C.goldDark, rgb('#E0B032'), C.gold, rgb('#FFF0A8')], C.ink);
  cv.rect(cx - 3, y0 + 57, cx - 1, y0 + 61, C.red[2]);
  cv.rect(cx + 1, y0 + 57, cx + 3, y0 + 61, STAGE_COLORS[1]);
}

// ===== 마을 앞마당 =====
// 일곱 마을이 다 같은 틀(집 둘 + 대문 + 빈 풀밭)로 보이지 않게, 길로 둘러싸인 빈 풀밭에 그 마을에서 하는 일을 하나씩 (2026-12-30).
// (cx, by) = 가운데와 땅에 닿는 줄. 너비 110점, 높이 50점 안에 그린다. 누르는 곳이 아니라 풍경이다.
const APPLES = [C.red[0], C.red[1], C.red[2], C.red[3]];

function crate(cv: Canvas, x: number, y: number, w: number, fill: RGB[]) {
  // 앞이 보이는 나무 상자, 위에 담긴 것이 봉긋하게
  for (let k = 0; k < Math.floor((w - 4) / 6); k++) cv.ball(x + 5 + k * 6, y - 13 - (k % 2), 3.6, 3.4, fill);
  cv.rect(x, y - 12, x + w, y, C.ink);
  for (const ty of [y - 11, y - 7, y - 3]) {
    cv.rect(x + 1, ty, x + w - 1, ty + 2, C.wood[3]);
    cv.rect(x + 1, ty, x + w - 1, ty, C.wood[4]);
    cv.rect(x + 1, ty + 3, x + w - 1, ty + 3, C.wood[1]);
  }
  cv.rect(x + 1, y - 11, x + 3, y - 1, C.wood[2]);
  cv.rect(x + w - 3, y - 11, x + w - 1, y - 1, C.wood[2]);
}

// 도토리 마을: 통나무 더미, 도토리 상자, 큰 도토리 두 알
function acornYard(cv: Canvas, cx: number, by: number) {
  for (const [dx, dy] of [
    [-48, 0],
    [-34, 0],
    [-20, 0],
    [-41, -12],
    [-27, -12],
    [-34, -24],
  ]) {
    cv.ball(cx + dx, by - 7 + dy, 7.4, 7.4, [C.wood[1], C.wood[2], C.wood[2], C.wood[3]]);
    cv.ball(cx + dx, by - 7 + dy, 5, 5, [C.straw[2], C.straw[4], C.straw[4], C.straw[5]], C.wood[1]);
    cv.ellipse(cx + dx, by - 7 + dy, 2, 2, C.straw[2]);
  }
  const nut = [C.wood[1], C.wood[2], C.wood[3], C.wood[4]];
  crate(cv, cx - 2, by, 28, nut);
  for (const [x, y] of [
    [cx + 40, by - 6],
    [cx + 52, by - 2],
  ]) {
    cv.ball(x, y, 5.5, 6.5, nut);
    cv.ball(x, y - 5, 6.5, 3.2, [C.wood[0], C.wood[1], C.wood[1], C.wood[2]]);
    cv.rect(x - 1, y - 10, x, y - 8, C.ink);
  }
}

// 달빛 숲: 달이 비치는 작은 연못과 등불 둘
function moonYard(cv: Canvas, cx: number, by: number) {
  const w = P('#16264A', '#1E3462', '#2A4A80', '#3E669E');
  cv.ellipse(cx, by - 16, 37, 17, rgb('#20304A'));
  cv.ball(cx, by - 16, 35, 15.5, [w[0], w[1], w[1], w[2]], rgb('#101A34'));
  cv.ellipse(cx - 4, by - 17, 8, 6.5, rgb('#F6EFC4'));
  cv.ellipse(cx - 1, by - 18, 6, 5, rgb('#FFF9DC'));
  for (const [x, y, n] of [
    [cx - 22, by - 12, 9],
    [cx + 9, by - 11, 13],
    [cx - 12, by - 6, 12],
    [cx + 13, by - 22, 9],
  ])
    cv.rect(x, y, x + n, y, w[3]);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    cv.ball(cx + Math.cos(a) * 37, by - 16 + Math.sin(a) * 17, 3.2, 2.6, P('#3A3E5C', '#525878', '#6E7498', '#9098B8'), rgb('#1A1C30'));
  }
  for (const x of [cx - 50, cx + 50]) {
    cv.ellipse(x + 1, by - 27, 13, 13, rgb('#FFE08A'), 0.16);
    cv.ellipse(x + 1, by, 11, 4, rgb('#FFE08A'), 0.2);
    cv.rect(x - 1, by - 24, x + 3, by, C.ink);
    cv.rect(x, by - 24, x + 2, by - 1, C.wood[2]);
    cv.rect(x - 4, by - 33, x + 6, by - 22, C.ink);
    cv.rect(x - 3, by - 31, x + 5, by - 23, rgb('#FFD670'));
    cv.rect(x - 1, by - 30, x + 2, by - 26, rgb('#FFF8D8'));
    cv.rect(x - 5, by - 34, x + 7, by - 33, C.ink);
    cv.rect(x - 2, by - 36, x + 4, by - 35, C.ink);
  }
}

// 수정 동굴: 수정을 실은 광차와 철길, 큰 수정 무리
function mineYard(cv: Canvas, cx: number, by: number) {
  for (let x = cx - 52; x <= cx + 14; x += 9) cv.rect(x, by - 4, x + 4, by, C.wood[1]);
  cv.rect(cx - 54, by - 4, cx + 20, by - 3, C.stone[3]);
  cv.rect(cx - 54, by - 1, cx + 20, by, C.stone[2]);
  crystal(cv, cx - 28, by - 21, 1.1);
  crystal(cv, cx - 13, by - 21, 1.3);
  shape(cv, cx - 40, by - 24, cx - 2, by - 7, (x, y) => y >= by - 24 && y <= by - 7 && Math.abs(x + 0.5 - (cx - 21)) <= 18 - (y - by + 24) * 0.25, (x, y) => (y < by - 21 ? C.stone[3] : (x - cx) % 12 === 0 ? C.stone[0] : x < cx - 26 ? C.stone[2] : C.stone[1]));
  for (const x of [cx - 30, cx - 12]) cv.ball(x, by - 5, 4.5, 4.5, [C.stone[0], C.stone[1], C.stone[2], C.stone[3]]);
  crystal(cv, cx + 34, by, 2.2);
  crystal(cv, cx + 48, by + 2, 1.4);
  cv.ball(cx + 24, by - 2, 5, 4, C.stone.slice(1, 5));
}

// 햇살 들판: 줄 맞춰 심은 키 큰 해바라기 밭
function sunflowerYard(cv: Canvas, cx: number, by: number) {
  for (let row = 0; row < 2; row++) {
    const y = by - 20 + row * 20;
    for (let dy = -4; dy <= 2; dy++) for (let x = cx - 52; x <= cx + 52; x++) if (dy > -4 || x % 3) cv.set(x, y + dy, dy < -2 ? C.straw[3] : dy < 1 ? C.straw[2] : C.straw[1]);
    for (let k = 0; k < 7; k++) {
      const x = cx - 45 + k * 15;
      const top = y - 19 - ((k + row) % 2) * 2;
      cv.rect(x, top, x + 1, y - 1, rgb('#3E6A22'));
      for (const [lx, ly] of [
        [-4, -7],
        [3, -10],
      ])
        cv.ball(x + 1 + lx, y + ly, 3.6, 2, P('#3E6A22', '#52842C', '#689E38'), null);
      cv.ball(x + 1, top, 6, 6, P('#D89A1E', '#F2C23B', '#F2C23B', '#FFE88A'), rgb('#9A6A14'));
      cv.ball(x + 1, top, 3, 3, P('#4E3218', '#6E4A26', '#6E4A26', '#94683A'), null);
    }
  }
}

// 바람 언덕: 바람에 부푼 빨래와 바람개비
function laundryYard(cv: Canvas, cx: number, by: number) {
  for (const x of [cx - 50, cx + 26]) {
    cv.rect(x - 1, by - 40, x + 3, by, C.ink);
    cv.rect(x, by - 40, x + 2, by - 1, C.wood[3]);
    cv.rect(x - 5, by - 38, x + 7, by - 36, C.wood[1]);
  }
  const lineY = (x: number) => by - 36 + Math.round(4 * (1 - ((x - cx + 11) / 37) ** 2));
  for (let x = cx - 47; x <= cx + 26; x++) cv.set(x, lineY(x), C.cream);
  const cloth: [number, number, number, RGB[]][] = [
    [cx - 43, 20, 23, P('#B8C8D8', '#EEF4F8', '#FFFFFF')],
    [cx - 19, 15, 17, P('#B05878', '#E98AB0', '#F8B8D0')],
    [cx, 20, 21, P('#4E7AA0', '#8CB8D8', '#C4DEF0')],
  ];
  for (const [x0, w, h, c] of cloth)
    for (let x = x0; x <= x0 + w; x++) {
      const bow = Math.round(Math.sin(((x - x0) / w) * Math.PI) * 3);
      const y0 = lineY(x) + 1;
      for (let y = y0; y <= y0 + h + bow; y++) {
        const edge = x === x0 || x === x0 + w || y === y0 + h + bow;
        const fold = (x - x0 + Math.floor((y - y0) / 5)) % 8;
        cv.set(x, y, edge ? C.ink : fold < 2 ? c[0] : fold < 5 ? c[1] : c[2]);
      }
    }
  for (const [x, top, c] of [
    [cx + 42, by - 27, C.red],
    [cx + 53, by - 19, P('#8A6A10', '#C08A20', '#F2C23B', '#FFE88A')],
  ] as [number, number, RGB[]][]) {
    cv.rect(x, top, x + 1, by, C.wood[1]);
    for (const [dx, dy, k] of [
      [-3, -3, 3],
      [3, -3, 2],
      [3, 3, 1],
      [-3, 3, 2],
    ])
      cv.ball(x + 1 + dx, top + dy, 3.4, 3.4, [c[k], c[k], c[k], c[3]], C.ink);
    cv.rect(x, top - 1, x + 1, top, C.gold);
  }
}

// 무지개 호수: 매어 둔 나룻배와 부들이 자라는 물가
function boatYard(cv: Canvas, cx: number, by: number) {
  const water = P('#2E6AA8', '#3E86C4', '#5AA2DA', '#86C2EC');
  const inPool = (x: number, y: number) => ((x + 0.5 - cx) / (52 + (smooth(x, y, 12, 71) - 0.5) * 8)) ** 2 + ((y + 0.5 - (by - 18)) / (19 + (smooth(x, y, 10, 72) - 0.5) * 5)) ** 2 <= 1;
  shape(cv, cx - 58, by - 42, cx + 58, by + 6, inPool, (x, y) => (inPool(x, y - 4) ? (y % 7 === 0 && smooth(x, y, 9, 73) > 0.55 ? water[3] : y > by - 12 ? water[2] : water[1]) : water[0]), rgb('#C6B48A'));
  // 배: 위에서 비스듬히 본 나무 배
  const bx = cx - 8;
  const y0 = by - 17;
  for (let x = bx - 20; x <= bx + 24; x++) darken(cv, x, y0 + 8, 0.35);
  const hull = (x: number, y: number) => ((x + 0.5 - bx) / 23) ** 2 + ((y + 0.5 - y0) / 8) ** 2 <= 1;
  shape(cv, bx - 24, y0 - 9, bx + 24, y0 + 9, hull, (_x, y) => (y > y0 + 3 ? C.wood[2] : C.wood[4]));
  shape(cv, bx - 19, y0 - 7, bx + 19, y0 + 4, (x, y) => ((x + 0.5 - bx) / 18) ** 2 + ((y + 0.5 - (y0 - 1.5)) / 5) ** 2 <= 1, () => C.wood[1]);
  for (const x of [bx - 8, bx + 5]) cv.rect(x, y0 - 5, x + 3, y0 + 2, C.wood[3]);
  for (let k = 0; k < 20; k++) cv.rect(bx + 4 + k, y0 + 2 - k, bx + 5 + k, y0 + 2 - k, C.straw[4]);
  // 연잎과 부들
  for (const [x, y] of [
    [cx + 30, by - 11],
    [cx + 39, by - 21],
    [cx - 38, by - 25],
  ]) {
    cv.ball(x, y, 5.4, 3.4, P('#2E6A2A', '#3E8A38', '#58A64C', '#7CC064'));
    cv.ball(x + 1, y - 2, 2, 1.8, P('#E070A4', '#F59AC2', '#FFD0E4'), null);
  }
  for (const [x, h] of [
    [cx - 50, 19],
    [cx - 46, 24],
    [cx - 42, 17],
    [cx + 47, 22],
    [cx + 51, 17],
  ]) {
    cv.rect(x, by - 8 - h, x, by - 6, rgb('#2A7054'));
    cv.rect(x + 2, by - 4 - h, x + 2, by - 6, rgb('#4CA07A'));
    cv.rect(x - 1, by - 13 - h, x + 1, by - 7 - h, C.wood[1]);
    cv.set(x - 1, by - 12 - h, C.wood[3]);
  }
}

// 사과 과수원: 사과 상자 셋과 손수레
function appleYard(cv: Canvas, cx: number, by: number) {
  crate(cv, cx - 52, by, 28, APPLES);
  crate(cv, cx - 22, by, 28, APPLES);
  crate(cv, cx - 37, by - 13, 28, APPLES);
  // 손수레
  for (let k = 0; k < 5; k++) cv.ball(cx + 22 + k * 6, by - 22 - (k % 2) * 2, 3.8, 3.6, k % 2 ? P('#5A7A1E', '#84A838', '#A8CC54', '#D4EC90') : APPLES);
  shape(cv, cx + 14, by - 21, cx + 52, by - 7, (x, y) => y >= by - 20 && y <= by - 8 && x >= cx + 16 + (y - by + 20) * 0.4 && x <= cx + 50 - (y - by + 20) * 0.4, (_x, y) => (y < by - 17 ? C.wood[4] : (y - by) % 4 === 0 ? C.wood[1] : C.wood[2]));
  for (let k = 0; k < 9; k++) cv.rect(cx + 7 + k, by - 25 + Math.round(k * 0.7), cx + 8 + k, by - 24 + Math.round(k * 0.7), C.wood[1]);
  cv.ball(cx + 37, by - 5, 6, 6, [C.wood[1], C.wood[2], C.wood[2], C.wood[3]]);
  cv.ball(cx + 37, by - 5, 2, 2, [C.wood[0], C.stone[2], C.stone[2], C.stone[3]], null);
  cv.rect(cx + 20, by - 8, cx + 21, by, C.ink);
}

const YARDS = [acornYard, moonYard, mineYard, sunflowerYard, laundryYard, boatYard, appleYard];
// 마당 가운데 (점): 샛길과 아래 가로길 사이의 빈 풀밭. 첫 마을은 아래 가로길이 없어 조금 더 가운데로
const yardCenter = (map: WorldMap, i: number): Pt => [i === 0 ? 4.5 * TILE : 6 * TILE, (map.bandTop(i) + 8) * TILE - 8];

// 길 끝(사과 과수원 위)의 큰 사과나무: 길이 그냥 끊기지 않고 나무 밑에서 끝난다
function grandTree(cv: Canvas, cx: number, by: number, pal: Biome) {
  for (let y = by - 34; y <= by; y++) {
    const w = 6 + (y > by - 6 ? y - by + 6 : 0);
    for (let x = cx - w; x <= cx + w; x++) {
      const edge = Math.abs(x - cx) === w || y === by;
      cv.set(x, y, edge ? C.ink : rnd(x, y >> 2, 9) > 0.75 ? C.wood[1] : C.wood[x < cx - 2 ? 3 : x > cx + 2 ? 1 : 2]);
    }
  }
  canopy(cv, clumpsAround(cx, by - 52, 40, 7), pal.leaf, 7);
  for (let k = 0; k < 17; k++) {
    const a = k * 2.4;
    const d = 6 + (k / 17) * 25;
    cv.ball(cx + Math.cos(a) * d, by - 52 + Math.sin(a) * d * 0.85, 3.6, 3.6, APPLES);
  }
}

// 이정표: 나무 말뚝과 '위로' 화살표 판 (계단 바로 아래 길가. 글자는 화면이 얹는다)
function signpost(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 16;
  cv.rect(cx - 2, y0 + 10, cx + 2, y0 + 30, C.ink);
  cv.rect(cx - 1, y0 + 10, cx + 1, y0 + 29, C.wood[2]);
  cv.rect(cx - 9, y0 + 4, cx + 9, y0 + 18, C.ink);
  cv.rect(cx - 8, y0 + 5, cx + 8, y0 + 17, C.wood[3]);
  cv.rect(cx - 8, y0 + 5, cx + 8, y0 + 6, C.wood[4]);
  for (let k = 0; k < 5; k++) cv.rect(cx - k, y0 + 7 + k, cx + k, y0 + 7 + k, C.cream);
  cv.rect(cx - 1, y0 + 11, cx + 1, y0 + 15, C.cream);
}

// 대문 옆 낮은 울타리
function villageFence(cv: Canvas, map: WorldMap, p: Extract<WorldPlace, { kind: 'village' }>) {
  const r = p.gate.r;
  for (let c = p.rect.c; c < p.rect.c + p.rect.w; c++) {
    if (Math.abs(c - p.gate.c) <= 1 || map.road[r][c]) continue;
    fence(cv, c * TILE, r * TILE);
  }
  // 대문 기둥까지 이어지는 짧은 울타리 (대문만 풀밭에 떠 있지 않게)
  const gx = p.gate.c * TILE - 16;
  fence(cv, gx - 16, r * TILE, 22);
  fence(cv, gx + 58, r * TILE, 22);
}

let cache: { data: Uint8ClampedArray; dirt: (x: number, y: number) => boolean } | null = null;

// 그림에서 흙길인 점인지 (길이 문 앞에서 끊기지 않는지 테스트로 지킨다)
export function isRoadDrawn(x: number, y: number): boolean {
  if (!cache) paintWorld();
  return cache!.dirt(x, y);
}
// 길이 닿아야 하는 문 앞 자리들 (점): 마을마다 큰 건물과 작은 집, 천막, 루루네 집, 간식가게
export function doorsteps(): { id: string; x: number; y: number }[] {
  return worldMap().places.flatMap((p) => {
    if (p.kind === 'village') {
      const { landmark, cottage } = yardOf(p);
      return [
        { id: `${p.id} 큰 건물`, x: landmark[0], y: landmark[1] },
        { id: `${p.id} 작은 집`, x: cottage[0], y: cottage[1] + 6 },
      ];
    }
    if (p.kind === 'shop') return [{ id: p.id, x: p.rect.c * TILE + 32, y: p.rect.r * TILE + 66 }];
    const x = p.door.c * TILE + 16;
    return [{ id: p.id, x, y: p.rect.r * TILE + (p.kind === 'festival' ? 96 : 68) }];
  });
}

// 큰 지도 전체 (가로 WIDTH × 세로 HEIGHT, RGBA)
export function paintWorld(): Uint8ClampedArray {
  if (cache) return cache.data;
  const map = worldMap();
  const cv = new Canvas(WIDTH, HEIGHT);
  const dirt = paintGround(cv, map);

  // 칸마다: 길에서 떨어진 풀밭에 나무, 나머지 풀밭에 꾸밈
  const taken = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));
  const take = (c: number, r: number, w: number, h: number) => {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (y >= 0 && y < ROWS && x >= 0 && x < COLS) taken[y][x] = true;
  };
  for (const p of map.places) {
    take(p.rect.c, p.rect.r, p.rect.w, p.rect.h);
    take(p.door.c - 1, p.door.r - 1, 3, 2);
    if (p.kind === 'village') take(p.door.c - 3, p.door.r, 2, 1); // 상대 친구가 서는 자리
  }
  for (const s of map.signs) take(s.tile.c, s.tile.r, 1, 1);
  REGIONS.forEach((_, i) => {
    const [mx, my] = yardCenter(map, i);
    take(Math.floor((mx - 56) / TILE), Math.floor(my / TILE) - 1, 5, 2);
  });
  const end = { c: map.roadCol(REGIONS.length - 1), r: map.bandTop(REGIONS.length - 1) + 4 }; // 길 끝 칸
  take(end.c - 1, end.r - 3, 3, 3);
  const nearRoad = (c: number, r: number) => {
    for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y >= 0 && y < ROWS && x >= 0 && x < COLS && map.road[y][x]) return true;
    return false;
  };

  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  const sb = new ShadowBoard();
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (map.road[r][c] || taken[r][c]) continue;
      const h = hash(c, r, 200);
      // 마을 경계 두 줄 안에서는 이웃 마을 나무도 섞여 자란다 (숲이 줄 하나로 갈리지 않게)
      const mine = biomeIndexAt(map, c * TILE + 16, r * TILE + 16);
      const near = hash(c, r, 201) % 10 < 4 ? biomeIndexAt(map, c * TILE + 16, (r + (hash(c, r, 202) % 2 ? 2 : -2)) * TILE + 16) : mine;
      const pal = BIOMES[near];
      const edge = c === 0 || c === COLS - 1 || r < 2;
      const x0 = c * TILE;
      const y0 = r * TILE;
      if (!nearRoad(c, r) && (edge ? h % 10 < 8 : h % 10 < 4)) {
        if (h % 7 === 3) {
          sb.oval(x0 + 20, y0 + 28, 15, 5, 0.85);
          items.push({ y: y0 + 28, draw: () => bush(cv, x0, y0, pal, h) });
        } else {
          const cx = x0 + 16;
          sb.oval(cx + 1, y0 + 29.5, 6, 2.5, 1);
          if (isPine(pal, h)) sb.oval(cx + 8, y0 + 28, 10, 5, 0.75);
          else sb.oval(cx + 9, y0 + 28, 15, 6, 0.8);
          items.push({ y: y0 + 29, draw: () => tree(cv, x0, y0, pal, h) });
        }
      } else {
        for (let k = 0; k < 2; k++) {
          const fx = x0 + 6 + (hash(c, r, 91 + k * 10) % 20);
          const fy = y0 + 10 + (hash(c, r, 92 + k * 10) % 16);
          if (dirt(fx, fy) || dirt(fx, fy + 3) || inCliff(map, fx, fy - 8)) continue;
          if (hash(c, r, 95 + k) % 3 !== 0) sprinkle(cv, fx, fy, pal, hash(c, r, 93 + k * 10));
        }
      }
    }

  for (const p of map.places) {
    const x0 = p.rect.c * TILE;
    const y0 = p.rect.r * TILE;
    if (p.kind === 'village') {
      const pal = BIOMES[p.index];
      // 큰 건물: 길에서 먼 쪽, 작은 집: 대문 위
      const lx = p.side === 'left' ? 0 : (COLS - 3) * TILE;
      const ly = y0 + TILE * 1 - 4;
      const ls = LANDMARK_SHADOW[p.index];
      if (ls) sb.cast(lx + 48 + ls[0], lx + 48 + ls[1], ly + 91, ls[2]);
      items.push({ y: y0 + TILE * 4 - 2, draw: () => LANDMARKS[p.index](cv, lx, ly) });
      const hx = p.side === 'left' ? 5 * TILE - 16 : 6 * TILE + 16;
      sb.cast(hx - 32 + 6, hx - 32 + 57, y0 + TILE + 61, 60);
      items.push({ y: y0 + TILE * 3, draw: () => cottage(cv, hx - 32, y0 + TILE, pal.roof, p.index === 1) });
      for (let c = p.rect.c; c < p.rect.c + p.rect.w; c++) if (Math.abs(c - p.gate.c) > 1 && !map.road[p.gate.r][c]) sb.cast(c * TILE, c * TILE + 31, p.gate.r * TILE + 28, 18, 0.6);
      items.push({ y: (p.gate.r + 1) * TILE - 2, draw: () => villageFence(cv, map, p) });
      const gx = p.gate.c * TILE + 16 - 32;
      const gy = p.gate.r * TILE + 2;
      for (const px of [gx + 5, gx + 54]) sb.cast(px - 2, px + 6, gy + 30, 30, 0.8);
      items.push({ y: (p.gate.r + 1) * TILE, draw: () => gate(cv, gx, gy, false) });
    } else if (p.kind === 'shop') {
      const color = [STAGE_COLORS[0], STAGE_COLORS[2], STAGE_COLORS[6]][['acornSnacks', 'honeyTea', 'pieStall'].indexOf(p.shopId)] ?? STAGE_COLORS[0];
      sb.cast(x0 + 5, x0 + 59, y0 + 58, 46);
      items.push({ y: y0 + TILE * 2, draw: () => stall(cv, x0, y0, color) });
    } else if (p.kind === 'festival') {
      const tx = p.door.c * TILE + 16;
      sb.cast(tx - 52, tx + 52, y0 + 91, 92);
      items.push({ y: y0 + TILE * 3, draw: () => bigTent(cv, tx - 64, y0) });
    } else {
      const hx = p.door.c * TILE + 16 - 32;
      sb.cast(hx + 6, hx + 57, y0 + 61, 60);
      items.push({ y: y0 + TILE * 2, draw: () => cottage(cv, hx, y0, P('#2E5A26', '#3E7A38', '#58A04C', '#7CC064'), false) });
    }
  }
  REGIONS.forEach((_, i) => {
    const [mx, my] = yardCenter(map, i);
    // 납작한 물가(달빛 연못, 나루)는 그림자가 없다
    if (i !== 1 && i !== 5) sb.oval(mx + 4, my + 1, 56, 6, 0.7);
    items.push({ y: my, draw: () => YARDS[i](cv, mx, my) });
  });
  {
    const tx = end.c * TILE + 16;
    const ty = end.r * TILE + 2;
    sb.oval(tx + 14, ty, 44, 11, 0.9);
    items.push({ y: ty, draw: () => grandTree(cv, tx, ty, BIOMES[REGIONS.length - 1]) });
  }
  map.signs.forEach((s) => {
    sb.cast(s.tile.c * TILE + 14, s.tile.c * TILE + 18, s.tile.r * TILE + 30, 22, 0.8);
    items.push({ y: s.tile.r * TILE + 30, draw: () => signpost(cv, s.tile.c * TILE, s.tile.r * TILE) });
  });
  // 그림자를 땅에 먼저 칠하고, 물건은 제 그림자 없이 그린다
  sb.apply(cv);
  cv.skipShadow = true;
  items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
  cv.skipShadow = false;
  cache = { data: cv.data, dirt };
  return cv.data;
}

// 잠긴 길을 막는 울타리 (3칸 너비 그림 한 장): 가운데 잠긴 문, 양옆 울타리
export const BARRIER_W = 3 * TILE;
export const BARRIER_H = TILE + 8;
export function paintBarrier(): Uint8ClampedArray {
  const cv = new Canvas(BARRIER_W, BARRIER_H);
  fence(cv, 0, 8);
  fence(cv, 2 * TILE, 8);
  gate(cv, BARRIER_W / 2 - 32, 4, true);
  return cv.data;
}
