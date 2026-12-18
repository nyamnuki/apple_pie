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

// 줄(점 단위) → 마을 index. 경계는 부드러운 무늬로 흔들어 섞는다 (2점 덩어리로 미리 계산)
let biomeGrid: Uint8Array | null = null;
function biomeIndexAt(map: WorldMap, x: number, y: number): number {
  const gw = WIDTH >> 1;
  if (!biomeGrid) {
    biomeGrid = new Uint8Array(gw * (HEIGHT >> 1));
    for (let gy = 0; gy < HEIGHT >> 1; gy++) for (let gx = 0; gx < gw; gx++) biomeGrid[gy * gw + gx] = biomeIndexSlow(map, gx * 2, gy * 2);
  }
  const gx = Math.min(gw - 1, Math.max(0, x >> 1));
  const gy = Math.min((HEIGHT >> 1) - 1, Math.max(0, y >> 1));
  return biomeGrid[gy * gw + gx];
}
function biomeIndexSlow(map: WorldMap, x: number, y: number): number {
  // 마을과 마을 사이는 언덕 벼랑에서 나뉜다 (벼랑 면은 위 마을의 땅)
  for (let i = 0; i < REGIONS.length; i++) {
    const top = map.bandTop(i) * TILE;
    const edge = i < REGIONS.length - 1 ? top + cliffHeight(x, i) : top;
    if (y >= edge) return i;
  }
  return REGIONS.length - 1; // 맨 위 숲
}

// ===== 계단식 언덕 (2.5D) =====
// 마을마다 한 단씩 높은 언덕 위에 있다: 아래 마을과 위 마을 사이에 돌 벼랑, 길이 지나는 곳은 돌계단.
// 출발 광장도 첫 마을보다 한 단 낮다. 벼랑은 아래 마을 맨 윗줄의 위쪽 몇 점에 그린다 (걷는 칸은 그대로).
interface Cliff {
  y: number; // 벼랑 윗선 (점)
  upper: number; // 벼랑 위 마을 (땅 색)
  col: number; // 길이 지나는 칸 (돌계단)
}
let cliffList: Cliff[] | null = null;
function cliffs(map: WorldMap): Cliff[] {
  if (cliffList) return cliffList;
  const list: Cliff[] = [];
  for (let i = 0; i < REGIONS.length - 1; i++) list.push({ y: map.bandTop(i) * TILE, upper: i + 1, col: map.roadCol(i) });
  list.push({ y: (map.bandTop(0) + BAND) * TILE, upper: 0, col: map.roadCol(0) });
  cliffList = list;
  return list;
}
// 벼랑 높이 (점, 짝수): 20~26, 옆으로 천천히 오르내린다
function cliffHeight(x: number, k: number): number {
  const xe = x & ~1;
  return 20 + 2 * Math.round(smooth(xe, k * 97, 26, 300 + k) * 3);
}

// 이 점이 벼랑 면(과 그 바로 아래 그늘 2점) 안인지: 풀잎·꽃을 벼랑 위에 그리지 않게
function inCliff(map: WorldMap, x: number, y: number): boolean {
  const r = Math.floor(y / TILE);
  return cliffs(map).some((c, k) => c.y / TILE === r && y - c.y < cliffHeight(x, k) + 2);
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

// ===== 땅 =====
function paintGround(cv: Canvas, map: WorldMap) {
  const isRoadTile = (c: number, r: number) => map.road[Math.min(ROWS - 1, Math.max(0, r))][Math.min(COLS - 1, Math.max(0, c))];
  // 흙인지: 2점 덩어리로, 가장자리를 무늬만큼 흔들어 들쭉날쭉하게 (길 폭은 한 칸보다 조금 좁게)
  const isDirt = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const bx = x & ~1;
      const by = y & ~1;
      const c = Math.floor(bx / TILE);
      const r = Math.floor(by / TILE);
      if (!isRoadTile(c, r)) {
        isDirt[y * WIDTH + x] = 0;
        continue;
      }
      // 길 칸 안: 가장자리가 들쭉날쭉 안쪽으로 (옆에 길이 없는 쪽만)
      const lx = bx - c * TILE;
      const ly = by - r * TILE;
      const bite = 3 + (smooth(bx, by, 7, 17) - 0.5) * 6 + (rnd(bx >> 2, by >> 2, 18) > 0.8 ? 2 : 0);
      const out = (lx < bite && !isRoadTile(c - 1, r)) || (lx > TILE - 1 - bite && !isRoadTile(c + 1, r)) || (ly < bite && !isRoadTile(c, r - 1)) || (ly > TILE - 1 - bite && !isRoadTile(c, r + 1));
      isDirt[y * WIDTH + x] = out ? 0 : 1;
    }
  const dirt = (x: number, y: number): boolean => isDirt[Math.min(HEIGHT - 1, Math.max(0, y)) * WIDTH + Math.min(WIDTH - 1, Math.max(0, x))] === 1;

  // 벼랑이 있는 칸 줄 (줄 번호 → 벼랑 번호)
  const cl = cliffs(map);
  const cliffAtRow = new Int8Array(ROWS).fill(-1);
  cl.forEach((c, k) => (cliffAtRow[c.y / TILE] = k));

  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const k = cliffAtRow[(y / TILE) | 0];
      if (k >= 0) {
        const yy = y - cl[k].y;
        const H = cliffHeight(x, k);
        if (yy < H) {
          if (dirt(x, y)) {
            let l = 0;
            while (l < 4 && dirt(x - l - 1, y)) l++;
            let r = 0;
            while (r < 4 && dirt(x + r + 1, y)) r++;
            stairPixel(cv, x, y, yy, H, l, r);
          } else cliffPixel(cv, x, y, yy, H, BIOMES[cl[k].upper], k);
          continue;
        }
      }
      const pal = BIOMES[biomeIndexAt(map, x, y)];
      if (dirt(x, y)) {
        // 흙: 밟혀 밝은 가운데 + 얼룩 + 잔 알갱이, 풀 턱 아래는 그늘
        const patch = smooth(x, y, 12, 5) * 0.7 + smooth(x, y, 4, 6) * 0.3;
        let i = patch > 0.6 ? 2 : 1;
        if (patch > 0.74 && dirt(x - 4, y) && dirt(x + 4, y) && dirt(x, y - 4) && dirt(x, y + 4)) i = 3;
        const r = rnd(x, y, 3);
        if (r < 0.06) i = Math.max(0, i - 1);
        else if (r > 0.95) i = Math.min(3, i + 1);
        if (!dirt(x, y - 1) || !dirt(x, y - 2)) i = 0;
        else if (!dirt(x, y - 3) || !dirt(x - 1, y) || !dirt(x + 1, y)) i = Math.min(i, 1);
        cv.set(x, y, pal.dirt[i]);
      } else {
        // 풀: 완만한 언덕 빛(아주 큰 무늬) + 얼룩, 색과 색 사이는 점을 섞어 부드럽게. 흙 위로 튀어나온 풀 턱
        const v = smooth(x, y, 72, 77) * 0.36 + smooth(x, y, 16, 7) * 0.4 + smooth(x, y, 6, 9) * 0.24;
        let i = Math.max(1, Math.min(4, Math.floor(v * 4.6 - 0.25 + bayer(x >> 1, y >> 1))));
        if (rnd(x, y, 4) < 0.015) i = Math.max(1, i - 1);
        if (dirt(x, y + 1)) i = 3;
        else if (dirt(x, y + 2)) i = 4;
        else if (dirt(x + 1, y) || dirt(x - 1, y) || dirt(x, y - 1)) i = 0;
        cv.set(x, y, pal.grass[i]);
      }
    }

  // 풀잎 결 (흙 위에는 안 그림)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      for (let k = 0; k < 30; k++) {
        const x = c * TILE + (hash(c, r, 500 + k) % TILE);
        const y = r * TILE + (hash(c, r, 600 + k) % TILE);
        if (dirt(x, y) || dirt(x, y + 2) || dirt(x, y - 3) || inCliff(map, x, y - 3)) continue;
        const pal = BIOMES[biomeIndexAt(map, x, y)];
        cv.set(x, y, pal.grass[1]);
        cv.set(x, y - 1, pal.grass[1]);
        cv.set(x, y - 2, pal.grass[hash(c, r, 700 + k) % 2 ? 3 : 4]);
      }
      if (map.road[r][c] && cliffAtRow[r] < 0 && hash(c, r, 31) % 3 === 0) pebbles(cv, c * TILE + 8 + (hash(c, r, 32) % 16), r * TILE + 8 + (hash(c, r, 33) % 16), hash(c, r, 34));
    }

  // 벼랑 아래 그늘 (위 언덕이 가리는 빛): 벼랑 바로 밑이 가장 어둡고 점점 옅게
  cl.forEach((c, k) => {
    for (let x = 0; x < WIDTH; x++) {
      const y0 = c.y + cliffHeight(x, k);
      for (let d = 0; d < 8; d++) {
        const f = d < 2 ? 0.5 : d < 4 ? 0.32 : d < 6 ? 0.18 : bayer(x, d) >= 0.5 ? 0.12 : 0;
        if (f) darken(cv, x, y0 + d, f);
      }
      // 벼랑 위 가장자리: 해가 드는 언덕 끝은 한 점 밝게
      const top = c.y - 1;
      if (!dirt(x, top)) cv.set(x, top, BIOMES[c.upper].grass[4]);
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

// 도토리 집 (3×3칸)
function acornHouse(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  cv.ellipse(cx + 6, y0 + 92, 38, 6, C.shadow, 0.32);
  cv.ball(cx, y0 + 60, 36, 32, P('#5A3A22', '#7A5232', '#9C6E44', '#C49060'));
  // 모자
  cv.ball(cx, y0 + 34, 42, 22, P('#3E2716', '#5A3A22', '#7A5232', '#9C6E44'));
  for (let y = y0 + 16; y <= y0 + 52; y++)
    for (let x = cx - 40; x <= cx + 40; x++) {
      const dx = (x + 0.5 - cx) / 42;
      const dy = (y + 0.5 - (y0 + 34)) / 22;
      if (dx * dx + dy * dy > 0.86) continue;
      if ((x + y) % 7 === 0 || (x - y + 700) % 7 === 0) cv.set(x, y, C.wood[0]);
    }
  cv.rect(cx - 2, y0 + 4, cx + 2, y0 + 13, C.wood[1]);
  cv.rect(cx - 3, y0 + 4, cx - 3, y0 + 13, C.ink);
  cv.rect(cx + 3, y0 + 4, cx + 3, y0 + 13, C.ink);
  // 둥근 문과 창
  cv.ball(cx, y0 + 74, 10, 11, P('#2E1E12', '#3E2716', '#5A3A22', '#7A5232'));
  cv.rect(cx - 10, y0 + 74, cx + 10, y0 + 88, C.wood[1]);
  cv.rect(cx - 10, y0 + 74, cx - 10, y0 + 88, C.ink);
  cv.rect(cx + 10, y0 + 74, cx + 10, y0 + 88, C.ink);
  cv.set(cx + 6, y0 + 80, C.gold);
  for (const wx of [cx - 24, cx + 24]) {
    cv.ball(wx, y0 + 66, 6, 6, P('#C8A040', '#FFE08A', '#FFE08A', '#FFF4C8'));
    cv.rect(wx - 5, y0 + 66, wx + 5, y0 + 66, C.wood[1]);
    cv.rect(wx, y0 + 61, wx, y0 + 71, C.wood[1]);
  }
}

// 빛나는 버섯 집 (3×3칸)
function mushroomHouse(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  cv.ellipse(cx, y0 + 50, 52, 46, rgb('#B8F0FF'), 0.12);
  cv.ellipse(cx + 6, y0 + 92, 30, 5, C.shadow, 0.35);
  // 기둥
  for (let y = y0 + 44; y <= y0 + 90; y++) {
    const hw = 16 + Math.round((y - y0 - 44) * 0.12);
    for (let x = cx - hw; x <= cx + hw; x++) cv.set(x, y, x === cx - hw || x === cx + hw ? C.ink : x < cx - hw / 2 ? C.plaster[3] : x > cx + hw / 2 ? C.plaster[1] : C.plaster[2]);
  }
  cv.rect(cx - 17, y0 + 90, cx + 17, y0 + 90, C.ink);
  // 갓
  cv.ball(cx, y0 + 34, 46, 26, P('#2E2A5A', '#4E3E8A', '#6A56B0', '#8C7AD0'));
  cv.rect(cx - 44, y0 + 44, cx + 44, y0 + 50, C.ink);
  cv.rect(cx - 43, y0 + 44, cx + 43, y0 + 48, rgb('#3A3270'));
  // 빛나는 점
  for (const [dx, dy, r] of [
    [-24, -6, 6],
    [8, -14, 7],
    [26, 0, 5],
    [-6, 6, 4],
    [-34, 6, 3],
  ]) {
    cv.ellipse(cx + dx, y0 + 34 + dy, r + 3, r + 2, rgb('#B8F0FF'), 0.3);
    cv.ball(cx + dx, y0 + 34 + dy, r, r * 0.8, P('#7AC8E8', '#B8F0FF', '#D8F8FF', '#FFFFFF'), null);
  }
  // 문, 등불 창
  cv.ball(cx, y0 + 76, 7, 8, P('#2E2418', '#3E2716', '#5A3A22', '#7A5232'));
  cv.rect(cx - 7, y0 + 76, cx + 7, y0 + 89, C.wood[1]);
  cv.rect(cx - 7, y0 + 76, cx - 7, y0 + 89, C.ink);
  cv.rect(cx + 7, y0 + 76, cx + 7, y0 + 89, C.ink);
  cv.ellipse(cx - 1, y0 + 62, 8, 6, rgb('#FFE08A'), 0.3);
  cv.ball(cx, y0 + 62, 4, 4, P('#C8A040', '#FFE08A', '#FFE08A', '#FFF8D8'));
}

// 수정 동굴 입구 (3×3칸): 바위 언덕, 검은 굴, 수정 무리
function caveMouth(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  cv.ellipse(cx + 4, y0 + 92, 46, 6, C.shadow, 0.35);
  const hills: [number, number, number, number][] = [
    [cx - 18, y0 + 56, 30, 34],
    [cx + 18, y0 + 52, 32, 38],
    [cx, y0 + 40, 30, 30],
  ];
  // 테두리는 바깥에만: 먼저 테두리 있는 공, 그 위에 한 점 작은 테두리 없는 공
  for (const [x, y, rx, ry] of hills) cv.ball(x, y, rx, ry, C.stone.slice(1));
  for (const [x, y, rx, ry] of hills) cv.ball(x, y, rx - 1, ry - 1, C.stone.slice(1), null);
  // 바위 결
  for (let k = 0; k < 40; k++) {
    const x = x0 + 14 + (hash(k, 3, 5) % 70);
    const y = y0 + 16 + (hash(k, 4, 5) % 70);
    cv.rect(x, y, x + 3, y, C.stone[1]);
  }
  // 굴
  for (let y = y0 + 52; y <= y0 + 90; y++) {
    const t = (y - y0 - 52) / 38;
    const hw = Math.round(16 * Math.sqrt(Math.min(1, t * 2.4)) + 4);
    for (let x = cx - hw; x <= cx + hw; x++) cv.set(x, y, x === cx - hw || x === cx + hw ? C.ink : rgb(t < 0.3 ? '#1E1A28' : '#140E1A'));
  }
  // 굴 안 수정 빛
  cv.ellipse(cx, y0 + 82, 10, 5, rgb('#9AD8F0'), 0.35);
  crystal(cv, cx - 30, y0 + 90, 1.6);
  crystal(cv, cx + 32, y0 + 88, 1.4);
  crystal(cv, cx + 10, y0 + 30, 1.2);
  // 나무 기둥 받침
  cv.rect(cx - 22, y0 + 52, cx - 19, y0 + 90, C.wood[2]);
  cv.rect(cx + 19, y0 + 52, cx + 22, y0 + 90, C.wood[2]);
  cv.rect(cx - 22, y0 + 50, cx + 22, y0 + 53, C.wood[3]);
  cv.rect(cx - 22, y0 + 50, cx + 22, y0 + 50, C.ink);
  // 등불
  cv.ellipse(cx - 20, y0 + 58, 6, 6, rgb('#FFE08A'), 0.3);
  cv.ball(cx - 20, y0 + 58, 2.5, 3, P('#C8A040', '#FFE08A', '#FFE08A', '#FFF8D8'));
}

// 큰 벌집 (3×3칸): 층층이 쌓인 둥근 집, 해바라기
function beehive(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  cv.ellipse(cx + 6, y0 + 92, 34, 5, C.shadow, 0.32);
  const gold = P('#9A6A12', '#C8901E', '#E8B436', '#F8D468');
  const tiers = [
    [76, 32, 15],
    [56, 30, 13],
    [37, 25, 12],
    [20, 17, 10],
  ];
  for (const [y, rx, ry] of tiers) cv.ball(cx, y0 + y, rx, ry, gold);
  cv.rect(cx - 2, y0 + 4, cx + 1, y0 + 10, C.wood[1]);
  // 문과 작은 벌
  cv.ball(cx, y0 + 80, 8, 9, P('#2E1E12', '#3E2716', '#5A3A22', '#5A3A22'));
  cv.rect(cx - 8, y0 + 80, cx + 8, y0 + 90, rgb('#3E2716'));
  for (const [bx, by] of [
    [cx + 30, y0 + 20],
    [cx - 34, y0 + 36],
  ]) {
    cv.ellipse(bx - 2, by - 2, 2, 1.5, rgb('#EAF6FD'));
    cv.ellipse(bx + 2, by - 2, 2, 1.5, rgb('#EAF6FD'));
    cv.ball(bx, by, 2.6, 2, P('#4E3A22', '#F2C030', '#F2C030', '#FFF0A4'));
  }
  for (const sx of [x0 + 6, x0 + 88]) sunflower(cv, sx, y0 + 86);
}

// 풍차 (3×3칸)
function windmill(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  cv.ellipse(cx + 6, y0 + 92, 26, 5, C.shadow, 0.32);
  for (let y = y0 + 30; y <= y0 + 90; y++) {
    const hw = 12 + Math.round((y - y0 - 30) * 0.13);
    for (let x = cx - hw; x <= cx + hw; x++) {
      const edgePx = x === cx - hw || x === cx + hw;
      cv.set(x, y, edgePx ? C.ink : x < cx - hw / 3 ? C.plaster[3] : x > cx + hw / 3 ? C.plaster[1] : C.plaster[2]);
    }
  }
  cv.rect(cx - 20, y0 + 90, cx + 20, y0 + 90, C.ink);
  // 지붕
  for (let y = y0 + 16; y <= y0 + 31; y++) {
    const hw = Math.round((y - y0 - 16) * 0.95) + 2;
    for (let x = cx - hw; x <= cx + hw; x++) cv.set(x, y, x === cx - hw || x === cx + hw || y === y0 + 31 ? C.ink : x < cx ? C.red[2] : C.red[1]);
  }
  // 문, 창
  cv.rect(cx - 5, y0 + 74, cx + 5, y0 + 89, C.wood[1]);
  cv.rect(cx - 6, y0 + 74, cx - 6, y0 + 89, C.ink);
  cv.rect(cx + 6, y0 + 74, cx + 6, y0 + 89, C.ink);
  cv.rect(cx - 4, y0 + 48, cx + 3, y0 + 56, C.ink);
  cv.rect(cx - 3, y0 + 49, cx + 2, y0 + 55, rgb('#9ED0E8'));
  // 날개 (X 모양 네 장)
  const hub = { x: cx, y: y0 + 34 };
  for (const [dx, dy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    for (let k = 4; k < 42; k++) {
      const x = hub.x + dx * k * 0.72;
      const y = hub.y + dy * k * 0.72;
      cv.set(x, y, C.wood[1]);
      cv.set(x + 1, y, C.wood[1]);
      if (k > 10) {
        // 돛천
        for (let s = 1; s <= 6; s++) cv.set(x - dy * s * 0.7, y + dx * s * 0.7, s === 6 || k === 41 ? C.wood[1] : (k + s) % 4 === 0 ? C.paper[0] : C.plaster[3]);
      }
    }
  }
  cv.ball(hub.x, hub.y, 3, 3, C.wood.slice(1, 5));
}

// 연못과 무지개 다리 (3×3칸)
function pond(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  const cy = y0 + 58;
  const water = P('#2E6AA8', '#3E86C4', '#5AA2DA', '#86C2EC');
  for (let y = cy - 30; y <= cy + 30; y++)
    for (let x = cx - 48; x <= cx + 48; x++) {
      const dx = (x - cx) / 47;
      const dy = (y - cy) / 29;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      // 비스듬히 내려다본 연못: 먼 쪽(위) 둑은 흙 벽이 보여 어둡고, 가까운 쪽(아래) 둑은 밝다. 물도 위쪽은 둑 그늘
      let c = d > 0.86 ? C.ink : d > 0.74 ? (dy < -0.1 ? rgb('#8A7458') : rgb('#D8C8A8')) : dy < 0 && d > 0.5 ? water[0] : water[d > 0.55 ? 1 : 2];
      if (d <= 0.74 && !(dy < 0 && d > 0.5) && (y + Math.round(Math.sin(x / 5) * 1.5)) % 7 === 0 && rnd(x, y, 3) > 0.4) c = water[3];
      cv.set(x, y, c);
    }
  // 연잎
  for (const [lx, ly] of [
    [cx - 26, cy + 10],
    [cx + 22, cy + 14],
    [cx + 30, cy - 8],
  ]) {
    cv.ball(lx, ly, 5, 3.5, P('#2E6A2A', '#3E8A38', '#58A64C', '#7CC064'));
    cv.set(lx + 1, ly - 3, rgb('#F59AC2'));
    cv.set(lx, ly - 3, rgb('#FFD0E4'));
  }
  // 무지개 다리 (물에 비친 그림자와 옅은 반사 먼저)
  const cols = ['#E0584B', '#F08A3C', '#F2C23B', '#5FB36A', '#4F8AD0', '#B577C9'].map(rgb);
  for (let x = cx - 38; x <= cx + 38; x += 1) {
    const t = (x - cx) / 40;
    const top = Math.round(cy - 18 - (1 - t * t) * 16);
    const refl = cy + 2 + Math.round((1 - t * t) * 10);
    cols.forEach((c, k) => {
      if (k % 2 === 0) cv.set(x, refl + (k >> 1), c, 0.22);
    });
    for (let k = 0; k < 3; k++) darken(cv, x + 4, top + 9 + k, 0.25);
  }
  for (let x = cx - 40; x <= cx + 40; x++) {
    const t = (x - cx) / 40;
    const top = Math.round(cy - 18 - (1 - t * t) * 16);
    cols.forEach((c, k) => cv.set(x, top + k, c));
    cv.set(x, top - 1, C.ink);
    cv.set(x, top + cols.length, C.ink);
    if ((x - cx + 40) % 10 === 0) cv.rect(x, top + cols.length, x, top + cols.length + 5, C.wood[2]);
  }
}

// 빨간 헛간 (3×3칸)
function barn(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 48;
  cv.ellipse(cx + 6, y0 + 92, 40, 5, C.shadow, 0.32);
  for (let y = y0 + 36; y <= y0 + 90; y++)
    for (let x = cx - 36; x <= cx + 36; x++) {
      const edgePx = x === cx - 36 || x === cx + 36 || y === y0 + 90;
      cv.set(x, y, edgePx ? C.ink : (x - cx + 36) % 6 === 0 ? C.red[0] : x < cx - 20 ? C.red[2] : C.red[1]);
    }
  // 지붕 (꺾인 지붕)
  for (let y = y0 + 8; y <= y0 + 37; y++) {
    const t = (y - y0 - 8) / 29;
    const hw = Math.round(t < 0.5 ? 14 + t * 2 * 22 : 36 + (t - 0.5) * 2 * 4);
    for (let x = cx - hw; x <= cx + hw; x++) cv.set(x, y, x === cx - hw || x === cx + hw || y === y0 + 8 ? C.ink : (y - y0) % 4 === 0 ? C.stone[1] : x < cx ? C.stone[3] : C.stone[2]);
  }
  // 큰 문 (X 무늬)
  cv.rect(cx - 16, y0 + 58, cx + 16, y0 + 89, C.cream);
  cv.rect(cx - 13, y0 + 61, cx + 13, y0 + 86, C.red[1]);
  for (let k = 0; k <= 25; k++) {
    cv.rect(cx - 13 + k, y0 + 61 + k, cx - 12 + k, y0 + 61 + k, C.cream);
    cv.rect(cx + 12 - k, y0 + 61 + k, cx + 13 - k, y0 + 61 + k, C.cream);
  }
  cv.rect(cx - 1, y0 + 58, cx, y0 + 89, C.cream);
  // 다락 창과 건초
  cv.rect(cx - 7, y0 + 40, cx + 6, y0 + 50, C.ink);
  cv.rect(cx - 6, y0 + 41, cx + 5, y0 + 49, C.straw[4]);
  for (let k = 0; k < 10; k++) cv.set(cx - 6 + k, y0 + 49 - (k % 3), C.straw[5]);
  // 사과 바구니
  for (const bx of [cx - 42, cx + 42]) {
    cv.rect(bx - 6, y0 + 84, bx + 6, y0 + 90, C.wood[3]);
    cv.rect(bx - 6, y0 + 84, bx + 6, y0 + 84, C.ink);
    for (let k = -1; k <= 1; k++) cv.ball(bx + k * 4, y0 + 82, 2.2, 2.2, [C.red[0], C.red[1], C.red[2], C.red[3]], C.ink);
  }
}

const LANDMARKS = [acornHouse, mushroomHouse, caveMouth, beehive, windmill, pond, barn];
// 큰 건물 그림자: 가운데에서 왼쪽 끝, 오른쪽 끝, 높이 (연못은 땅에 붙어 그림자 없음)
const LANDMARK_SHADOW: ([number, number, number] | null)[] = [[-36, 36, 72], [-44, 44, 62], [-46, 48, 62], [-32, 32, 82], [-20, 20, 74], null, [-36, 36, 84]];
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

// 이정표: 나무 말뚝과 화살표 판 (글자는 화면이 얹는다)
function signpost(cv: Canvas, x0: number, y0: number, right: boolean) {
  const cx = x0 + 16;
  cv.ellipse(cx + 3, y0 + 30, 7, 2, C.shadow, 0.3);
  cv.rect(cx - 1, y0 + 10, cx + 1, y0 + 30, C.wood[2]);
  cv.rect(cx - 2, y0 + 10, cx - 2, y0 + 30, C.ink);
  cv.rect(cx + 2, y0 + 10, cx + 2, y0 + 30, C.ink);
  const dir = right ? 1 : -1;
  for (let y = y0 + 6; y <= y0 + 15; y++) {
    const tip = 4 - Math.abs(y - (y0 + 10.5));
    for (let x = cx - 11; x <= cx + 11; x++) {
      const lx = (x - cx) * dir;
      if (lx > 7 + tip) continue;
      const edgePx = y === y0 + 6 || y === y0 + 15 || lx === -11 || lx >= 7 + tip - 0.5;
      cv.set(x, y, edgePx ? C.ink : y < y0 + 9 ? C.wood[4] : C.wood[3]);
    }
  }
}

// 대문 옆 낮은 울타리
function villageFence(cv: Canvas, map: WorldMap, p: Extract<WorldPlace, { kind: 'village' }>) {
  const r = p.gate.r;
  for (let c = p.rect.c; c < p.rect.c + p.rect.w; c++) {
    if (Math.abs(c - p.gate.c) <= 1 || map.road[r][c]) continue;
    fence(cv, c * TILE, r * TILE);
  }
}

let cache: { data: Uint8ClampedArray; dirt: (x: number, y: number) => boolean } | null = null;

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
      const pal = BIOMES[biomeIndexAt(map, c * TILE + 16, r * TILE + 16)];
      const h = hash(c, r, 200);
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
  map.signs.forEach((s) => {
    const right = map.roadCol(REGIONS.findIndex((r) => r.id === s.to)) > s.tile.c;
    sb.cast(s.tile.c * TILE + 14, s.tile.c * TILE + 18, s.tile.r * TILE + 30, 22, 0.8);
    items.push({ y: s.tile.r * TILE + 30, draw: () => signpost(cv, s.tile.c * TILE, s.tile.r * TILE, right) });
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
