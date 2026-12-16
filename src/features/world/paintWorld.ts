import { C, Canvas, TILE, bush, canopy, clumpsAround, fence, flowerClump, gate, hash, mushroom, pebbles, rgb, rnd, rock, shade, smooth, tuft, type Palette, type RGB, STAGE_COLORS } from './pixel';
import { COLS, ROWS, worldMap, type WorldMap, type WorldPlace } from './worldLayout';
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
  const wobble = (smooth(x, y, 18, 41) - 0.5) * 40 + (smooth(x, y, 5, 42) - 0.5) * 10;
  const yy = y + wobble;
  for (let i = 0; i < REGIONS.length; i++) {
    const top = map.bandTop(i) * TILE;
    if (yy >= top) return i;
  }
  return REGIONS.length - 1; // 맨 위 숲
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

  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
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
        // 풀: 큰 얼룩 + 중간 얼룩, 흙 위로 튀어나온 풀 턱
        const v = smooth(x, y, 16, 7) * 0.6 + smooth(x, y, 6, 9) * 0.4;
        let i = v < 0.3 ? 1 : v < 0.5 ? 2 : v < 0.7 ? 3 : 4;
        if (rnd(x, y, 4) < 0.04) i = Math.max(1, i - 1);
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
        if (dirt(x, y) || dirt(x, y + 2) || dirt(x, y - 3)) continue;
        const pal = BIOMES[biomeIndexAt(map, x, y)];
        cv.set(x, y, pal.grass[1]);
        cv.set(x, y - 1, pal.grass[1]);
        cv.set(x, y - 2, pal.grass[hash(c, r, 700 + k) % 2 ? 3 : 4]);
      }
      if (map.road[r][c] && hash(c, r, 31) % 3 === 0) pebbles(cv, c * TILE + 8 + (hash(c, r, 32) % 16), r * TILE + 8 + (hash(c, r, 33) % 16), hash(c, r, 34));
    }
  return dirt;
}

// ===== 나무 (마을마다 모양·열매) =====
function tree(cv: Canvas, x0: number, y0: number, pal: Biome, seed: number) {
  const cx = x0 + 16;
  cv.ellipse(cx + 5, y0 + 29, 17, 5, C.shadow, 0.3);
  if (pal.deco === 'crystal' || (pal.deco === 'breeze' && seed % 3 === 0)) {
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
// 작은 집 (2×2칸): 박공 지붕, 문, 창 두 개, 굴뚝
function cottage(cv: Canvas, x0: number, y0: number, roof: RGB[], lit: boolean) {
  const wall = C.plaster;
  cv.rect(x0 + 6, y0 + 60, x0 + 61, y0 + 63, C.shadow, 0.3);
  // 벽
  cv.rect(x0 + 8, y0 + 30, x0 + 55, y0 + 59, wall[2]);
  for (let y = y0 + 30; y <= y0 + 59; y++) {
    cv.set(x0 + 8, y, wall[3]);
    cv.set(x0 + 55, y, wall[0]);
    if ((y - y0) % 6 === 0) cv.rect(x0 + 9, y, x0 + 54, y, wall[1]);
  }
  cv.rect(x0 + 7, y0 + 30, x0 + 7, y0 + 59, C.ink);
  cv.rect(x0 + 56, y0 + 30, x0 + 56, y0 + 59, C.ink);
  cv.rect(x0 + 7, y0 + 59, x0 + 56, y0 + 59, C.ink);
  // 문 (둥근 위)
  cv.rect(x0 + 27, y0 + 44, x0 + 36, y0 + 58, C.wood[1]);
  cv.rect(x0 + 28, y0 + 42, x0 + 35, y0 + 43, C.wood[1]);
  cv.rect(x0 + 28, y0 + 45, x0 + 28, y0 + 58, C.wood[3]);
  cv.set(x0 + 34, y0 + 51, C.gold);
  cv.rect(x0 + 26, y0 + 42, x0 + 26, y0 + 58, C.ink);
  cv.rect(x0 + 37, y0 + 42, x0 + 37, y0 + 58, C.ink);
  cv.rect(x0 + 27, y0 + 41, x0 + 36, y0 + 41, C.ink);
  // 창
  for (const wx of [x0 + 13, x0 + 42]) {
    cv.rect(wx - 1, y0 + 37, wx + 9, y0 + 46, C.ink);
    cv.rect(wx, y0 + 38, wx + 8, y0 + 45, lit ? rgb('#FFE08A') : rgb('#9ED0E8'));
    cv.rect(wx, y0 + 38, wx + 3, y0 + 41, lit ? rgb('#FFF4C8') : rgb('#D8F0FA'));
    cv.rect(wx + 4, y0 + 38, wx + 4, y0 + 45, C.wood[2]);
    cv.rect(wx, y0 + 41, wx + 8, y0 + 41, C.wood[2]);
    cv.rect(wx - 1, y0 + 47, wx + 9, y0 + 48, C.wood[3]); // 창턱
    cv.set(wx + 1, y0 + 46, rgb('#E98AB0'));
    cv.set(wx + 6, y0 + 46, rgb('#F2CF5B'));
  }
  // 굴뚝
  cv.rect(x0 + 41, y0 + 4, x0 + 47, y0 + 18, C.stone[2]);
  cv.rect(x0 + 41, y0 + 4, x0 + 41, y0 + 18, C.stone[3]);
  cv.rect(x0 + 40, y0 + 2, x0 + 48, y0 + 4, C.stone[1]);
  // 지붕 (박공)
  for (let y = y0 + 6; y <= y0 + 32; y++) {
    const hw = Math.round((y - y0 - 6) * 1.18) + 2;
    for (let x = x0 + 32 - hw; x <= x0 + 31 + hw; x++) {
      const edgePx = x === x0 + 32 - hw || x === x0 + 31 + hw || y === y0 + 32;
      if (edgePx) {
        cv.set(x, y, C.ink);
        continue;
      }
      const left = x < x0 + 32;
      const band = (y - y0) % 5 === 0;
      let i = left ? 3 : 1;
      if (band) i -= 1;
      if ((x + (Math.floor((y - y0) / 5) % 2) * 3) % 6 === 0) i = Math.max(0, i - 1);
      cv.set(x, y, roof[Math.max(0, i)]);
    }
  }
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
      let c = d > 0.86 ? C.ink : d > 0.74 ? rgb('#C8B496') : water[d > 0.55 ? 1 : 2];
      if (d <= 0.74 && (y + Math.round(Math.sin(x / 5) * 1.5)) % 7 === 0 && rnd(x, y, 3) > 0.4) c = water[3];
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
  // 무지개 다리
  const cols = ['#E0584B', '#F08A3C', '#F2C23B', '#5FB36A', '#4F8AD0', '#B577C9'].map(rgb);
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
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (map.road[r][c] || taken[r][c]) continue;
      const pal = BIOMES[biomeIndexAt(map, c * TILE + 16, r * TILE + 16)];
      const h = hash(c, r, 200);
      const edge = c === 0 || c === COLS - 1 || r < 2;
      const x0 = c * TILE;
      const y0 = r * TILE;
      if (!nearRoad(c, r) && (edge ? h % 10 < 8 : h % 10 < 4)) {
        if (h % 7 === 3) items.push({ y: y0 + 28, draw: () => bush(cv, x0, y0, pal, h) });
        else items.push({ y: y0 + 29, draw: () => tree(cv, x0, y0, pal, h) });
      } else {
        for (let k = 0; k < 2; k++) {
          const fx = x0 + 6 + (hash(c, r, 91 + k * 10) % 20);
          const fy = y0 + 10 + (hash(c, r, 92 + k * 10) % 16);
          if (dirt(fx, fy) || dirt(fx, fy + 3)) continue;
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
      items.push({ y: y0 + TILE * 4 - 2, draw: () => LANDMARKS[p.index](cv, lx, y0 + TILE * 1 - 4) });
      const hx = p.side === 'left' ? 5 * TILE - 16 : 6 * TILE + 16;
      items.push({ y: y0 + TILE * 3, draw: () => cottage(cv, hx - 32, y0 + TILE, pal.roof, p.index === 1) });
      items.push({ y: (p.gate.r + 1) * TILE - 2, draw: () => villageFence(cv, map, p) });
      items.push({ y: (p.gate.r + 1) * TILE, draw: () => gate(cv, p.gate.c * TILE + 16 - 32, p.gate.r * TILE + 2, false) });
    } else if (p.kind === 'shop') {
      const color = [STAGE_COLORS[0], STAGE_COLORS[2], STAGE_COLORS[6]][['acornSnacks', 'honeyTea', 'pieStall'].indexOf(p.shopId)] ?? STAGE_COLORS[0];
      items.push({ y: y0 + TILE * 2, draw: () => stall(cv, x0, y0, color) });
    } else if (p.kind === 'festival') {
      items.push({ y: y0 + TILE * 3, draw: () => bigTent(cv, p.door.c * TILE + 16 - 64, y0) });
    } else {
      items.push({ y: y0 + TILE * 2, draw: () => cottage(cv, p.door.c * TILE + 16 - 32, y0, P('#2E5A26', '#3E7A38', '#58A04C', '#7CC064'), false) });
    }
  }
  map.signs.forEach((s) => {
    const right = map.roadCol(REGIONS.findIndex((r) => r.id === s.to)) > s.tile.c;
    items.push({ y: s.tile.r * TILE + 30, draw: () => signpost(cv, s.tile.c * TILE, s.tile.r * TILE, right) });
  });
  items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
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
