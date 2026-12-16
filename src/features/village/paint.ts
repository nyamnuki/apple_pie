import type { RegionId } from '../../types/resources';
import { COLS, ROWS, type Place, type VillageMap } from './layout';
import { hash } from './pixel';

// 걸어 다니는 마을 그림을 한 장의 캔버스에 점(픽셀) 하나하나 그린다.
// 옛날 도트 RPG 마을 느낌: 결이 있는 풀밭, 가장자리가 들쭉날쭉한 흙길, 조약돌, 열매 나무,
// 초가지붕 배움터, 줄무늬 차양 간식가게, 돌 우물, 나무 울타리. (다른 게임의 그림을 따라 그리지 않은 새 그림)
// 사각형 수천 개를 화면 요소로 만들지 않고 캔버스 한 장이라 휴대폰에서도 가볍다.

export const TILE = 24; // 한 칸 = 24 점
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;

type RGB = readonly [number, number, number];
const rgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

interface Palette {
  grass: RGB[]; // 어두운 → 밝은 4단계
  dirt: RGB[]; // 어두운 → 밝은 3단계
  leaf: RGB[]; // 나뭇잎 4단계
  fruit: RGB;
  bush: RGB[]; // 덤불 3단계 (가을 덤불·꽃 덤불)
  water: RGB[];
}

const P = (grass: string[], dirt: string[], leaf: string[], fruit: string, bush: string[], water = ['#3F7FA6', '#5C9CC0', '#8CC3DC']): Palette => ({
  grass: grass.map(rgb),
  dirt: dirt.map(rgb),
  leaf: leaf.map(rgb),
  fruit: rgb(fruit),
  bush: bush.map(rgb),
  water: water.map(rgb),
});

const PALETTES: Record<RegionId, Palette> = {
  acornVillage: P(['#4A7531', '#5F8C3C', '#74A047', '#8DB758'], ['#9A5A2C', '#BC7339', '#D08C4E'], ['#2C5428', '#3F6F30', '#56893A', '#78A84B'], '#EE7F2F', ['#B4481C', '#DD6C28', '#F49B46']),
  moonlightForest: P(['#35524F', '#45675F', '#577B70', '#6E9284'], ['#5E4E66', '#78667E', '#927E96'], ['#223858', '#304D74', '#43668F', '#6185B0'], '#F4E58C', ['#5A4C8C', '#7867AE', '#A08ED2'], ['#2D4C78', '#3F6596', '#6C92BE']),
  crystalCave: P(['#4D6871', '#617F87', '#759499', '#91AFB2'], ['#666D7B', '#818A98', '#9DA5B1'], ['#24525A', '#336B72', '#48878C', '#69A6A8'], '#BDE7F5', ['#5D86A6', '#7EA6C4', '#A9CBE0']),
  sunnyMeadow: P(['#638F33', '#7BA741', '#92BC51', '#AED267'], ['#A06D33', '#C08B48', '#D6A562'], ['#3E6A2A', '#548535', '#6E9F40', '#90BC52'], '#F4C93C', ['#D8A11E', '#F0C23A', '#FADF74']),
  windyHill: P(['#557F47', '#6B9658', '#81AB6B', '#9DC585'], ['#937254', '#B08D6A', '#C6A782'], ['#3A6638', '#4D7F47', '#649A58', '#84B670'], '#F29BB8', ['#C9658C', '#E487AA', '#F6B5CC']),
  rainbowLake: P(['#4A8267', '#5E987B', '#74AD8F', '#91C3A7'], ['#B08C58', '#CCA670', '#E0BF8A'], ['#2E6650', '#3F7F63', '#549A77', '#74B590'], '#A27FDB', ['#6E8FD4', '#8EAEE6', '#B9CEF4']),
  appleOrchard: P(['#537F2C', '#6A9638', '#80AA46', '#9BC35C'], ['#9A5A2C', '#BC7339', '#D08C4E'], ['#2D5626', '#40712F', '#578C39', '#77AA4A'], '#D8402E', ['#B23A26', '#D85A34', '#EE8A50']),
};

// 짙은 테두리·그림자·나무·돌 같은 공통 색
const C = {
  ink: rgb('#3A2A20'),
  shadow: rgb('#1E1A14'),
  wood: [rgb('#5A3A22'), rgb('#7A5232'), rgb('#9C6E44'), rgb('#B88A5A')],
  stone: [rgb('#55555C'), rgb('#7A7A80'), rgb('#9E9EA2'), rgb('#C4C4C6')],
  straw: [rgb('#6E4A26'), rgb('#94683A'), rgb('#B88A52'), rgb('#D6AE72')],
  plaster: [rgb('#C9BCA8'), rgb('#E6DCCB'), rgb('#F6EFE2')],
  glass: [rgb('#24344A'), rgb('#3E5A78'), rgb('#8FB3CF')],
  cream: rgb('#FBF1DF'),
  red: [rgb('#A8392E'), rgb('#D45A4A'), rgb('#EE8676')],
  gold: rgb('#F2CF5B'),
  flowers: ['#E5484D', '#F2CF5B', '#F6F2EA', '#E98AB0', '#9C8AE0'].map(rgb),
};
const ROOF_RIBBONS = ['#E0796B', '#6FA0D8', '#F2CF5B', '#C99AC4', '#8CC084'].map(rgb);

// ===== 점 찍는 판 =====
class Canvas {
  data: Uint8ClampedArray;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  set(x: number, y: number, c: RGB, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    if (a >= 1) {
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
    } else {
      d[i] = d[i] * (1 - a) + c[0] * a;
      d[i + 1] = d[i + 1] * (1 - a) + c[1] * a;
      d[i + 2] = d[i + 2] * (1 - a) + c[2] * a;
    }
    d[i + 3] = 255;
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c, a);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c, a);
      }
  }
}

const rnd = (x: number, y: number, s = 0) => hash(x, y, s) / 1000;

// 부드러운 무늬 (격자 점 사이를 이어 붙인 값): 풀밭 얼룩, 길 가장자리 흔들림에 쓴다
function smooth(x: number, y: number, cell: number, salt: number) {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = x / cell - gx;
  const fy = y / cell - gy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = rnd(gx, gy, salt);
  const b = rnd(gx + 1, gy, salt);
  const c = rnd(gx, gy + 1, salt);
  const d = rnd(gx + 1, gy + 1, salt);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// ===== 땅: 풀밭과 흙길 =====
function paintGround(cv: Canvas, map: VillageMap, pal: Palette) {
  const tileAt = (c: number, r: number) => map.ground[Math.min(ROWS - 1, Math.max(0, r))][Math.min(COLS - 1, Math.max(0, c))];
  // 흙인지: 2점 덩어리로, 가장자리를 부드러운 무늬만큼 흔들어 들쭉날쭉하게
  const dirtCache = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const bx = x & ~1;
      const by = y & ~1;
      const ox = (smooth(bx, by, 10, 11) - 0.5) * TILE * 0.45;
      const oy = (smooth(bx, by, 10, 23) - 0.5) * TILE * 0.45;
      dirtCache[y * WIDTH + x] = tileAt(Math.floor((bx + ox) / TILE), Math.floor((by + oy) / TILE)) === '#' ? 1 : 0;
    }
  const dirt = (x: number, y: number) => x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT && dirtCache[y * WIDTH + x] === 1;

  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      if (dirt(x, y)) {
        // 흙: 밝은 얼룩 + 잔 알갱이. 풀 아래쪽 흙은 그늘
        const patch = smooth(x, y, 9, 5);
        let c = patch > 0.62 ? pal.dirt[2] : pal.dirt[1];
        const r = rnd(x, y, 3);
        if (r < 0.07) c = pal.dirt[0];
        else if (r > 0.94) c = pal.dirt[2];
        if (!dirt(x, y - 1)) c = pal.dirt[0];
        cv.set(x, y, c);
      } else {
        // 풀: 큰 얼룩 두 겹 + 잔 점. 흙과 닿는 곳은 짙은 테두리
        const v = smooth(x, y, 12, 7) * 0.8 + smooth(x, y, 5, 9) * 0.2;
        let i = v < 0.36 ? 1 : v < 0.62 ? 2 : 3;
        const r = rnd(x, y, 4);
        if (r < 0.03) i = Math.max(0, i - 1);
        else if (r > 0.97) i = Math.min(3, i + 1);
        if (dirt(x + 1, y) || dirt(x - 1, y) || dirt(x, y + 1) || dirt(x, y - 1)) i = 0;
        cv.set(x, y, pal.grass[i]);
      }
    }

  // 풀포기·꽃·조약돌
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const ch = map.ground[r][c];
      const x0 = c * TILE;
      const y0 = r * TILE;
      if (ch === '#') {
        const n = hash(c, r, 31) % 4 === 0 ? 1 : 0;
        for (let k = 0; k < n; k++) pebble(cv, x0 + 3 + (hash(c, r, 40 + k) % 17), y0 + 3 + (hash(c, r, 50 + k) % 17), hash(c, r, 60 + k) % 2);
      } else if (ch === '.' && !map.blocked[r][c]) {
        for (let k = 0; k < 2; k++) tuft(cv, x0 + 3 + (hash(c, r, 70 + k) % 16), y0 + 5 + (hash(c, r, 80 + k) % 15), pal);
        if (hash(c, r, 90) % 3 === 0) flowerDots(cv, x0 + 4 + (hash(c, r, 91) % 14), y0 + 4 + (hash(c, r, 92) % 14), C.flowers[hash(c, r, 93) % C.flowers.length], pal);
      }
    }
}

function pebble(cv: Canvas, x: number, y: number, big: number) {
  const w = big ? 3 : 2;
  cv.rect(x, y + 1, x + w, y + 2, C.stone[1]);
  cv.rect(x + 1, y, x + w - 1, y, C.stone[2]);
  cv.set(x, y + 1, C.stone[3]);
  cv.rect(x, y + 3, x + w, y + 3, C.shadow, 0.25);
}

function tuft(cv: Canvas, x: number, y: number, pal: Palette) {
  cv.set(x, y, pal.grass[0]);
  cv.set(x - 1, y - 1, pal.grass[0]);
  cv.set(x + 1, y - 1, pal.grass[0]);
  cv.set(x - 2, y - 2, pal.grass[3]);
  cv.set(x + 2, y - 2, pal.grass[3]);
  cv.set(x, y - 2, pal.grass[3]);
}

function flowerDots(cv: Canvas, x: number, y: number, c: RGB, pal: Palette) {
  cv.set(x, y + 2, pal.grass[0]);
  cv.set(x + 3, y + 3, pal.grass[0]);
  for (const [dx, dy] of [
    [0, 0],
    [1, 1],
    [-1, 1],
    [0, 1],
    [3, 2],
    [4, 2],
  ])
    cv.set(x + dx, y + dy, c);
  cv.set(x, y + 1, C.gold);
}

// 둥글고 울퉁불퉁한 잎 덩어리 (왼쪽 위가 밝고 오른쪽 아래가 어둡다, 짙은 테두리)
function blob(cv: Canvas, cx: number, cy: number, R: number, shades: RGB[], seed: number) {
  const inside = (x: number, y: number) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const a = Math.atan2(dy, dx);
    const rr = R * (1 + 0.1 * Math.sin(5 * a + seed) + 0.06 * Math.sin(9 * a + seed * 2));
    return dx * dx + dy * dy <= rr * rr;
  };
  for (let y = Math.floor(cy - R * 1.2); y <= cy + R * 1.2; y++)
    for (let x = Math.floor(cx - R * 1.2); x <= cx + R * 1.2; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1)) {
        cv.set(x, y, C.ink);
        continue;
      }
      const light = (-(x - cx) * 0.6 - (y - cy) * 0.8) / R;
      let i = light > 0.45 ? 3 : light > -0.05 ? 2 : light > -0.5 ? 1 : 0;
      // 잎 뭉치 무늬
      const m = smooth(x, y, 3, seed + 100);
      if (m < 0.28) i = Math.max(0, i - 1);
      else if (m > 0.8 && i < 3) i += 1;
      cv.set(x, y, shades[Math.min(shades.length - 1, i)]);
    }
}

function fruitTree(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
  cv.ellipse(x0 + 13, y0 + 22, 10, 3, C.shadow, 0.28);
  // 줄기와 뿌리
  cv.rect(x0 + 10, y0 + 13, x0 + 13, y0 + 21, C.wood[1]);
  cv.rect(x0 + 10, y0 + 13, x0 + 10, y0 + 21, C.wood[2]);
  cv.rect(x0 + 13, y0 + 13, x0 + 13, y0 + 21, C.wood[0]);
  cv.set(x0 + 9, y0 + 21, C.wood[0]);
  cv.set(x0 + 14, y0 + 21, C.wood[0]);
  blob(cv, x0 + 12, y0 + 9.5, 10.5, pal.leaf, seed);
  // 열매
  for (let k = 0; k < 6; k++) {
    const a = rnd(seed, k, 1) * Math.PI * 2;
    const d = 2 + rnd(seed, k, 2) * 6;
    const fx = Math.round(x0 + 12 + Math.cos(a) * d);
    const fy = Math.round(y0 + 9.5 + Math.sin(a) * d * 0.9);
    cv.rect(fx, fy, fx + 1, fy + 1, pal.fruit);
    cv.set(fx, fy, C.cream);
    cv.set(fx + 1, fy + 2, C.ink, 0.5);
  }
}

function bush(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
  cv.ellipse(x0 + 13, y0 + 21, 10, 3, C.shadow, 0.28);
  blob(cv, x0 + 12, y0 + 13, 9.5, [C.ink, ...pal.bush], seed);
}

function fence(cv: Canvas, x0: number, y0: number) {
  cv.rect(x0, y0 + 20, x0 + TILE - 1, y0 + 21, C.shadow, 0.25);
  for (let x = x0 + 1; x < x0 + TILE; x += 5) {
    cv.rect(x, y0 + 8, x + 2, y0 + 19, C.wood[1]);
    cv.rect(x, y0 + 8, x, y0 + 19, C.wood[2]);
    cv.set(x + 1, y0 + 7, C.wood[1]);
    cv.rect(x + 2, y0 + 9, x + 2, y0 + 19, C.wood[0]);
  }
  for (const yy of [y0 + 11, y0 + 16]) {
    cv.rect(x0, yy, x0 + TILE - 1, yy + 1, C.wood[2]);
    cv.rect(x0, yy + 1, x0 + TILE - 1, yy + 1, C.wood[0]);
  }
}

function pond(cv: Canvas, x0: number, y0: number, pal: Palette) {
  const cx = x0 + 12;
  const cy = y0 + 13;
  cv.ellipse(cx, cy, 12, 10, C.stone[1]);
  cv.ellipse(cx, cy, 11, 9, pal.water[0]);
  cv.ellipse(cx + 1, cy + 1, 9, 7, pal.water[1]);
  // 테두리 돌
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    const sx = Math.round(cx + Math.cos(a) * 11);
    const sy = Math.round(cy + Math.sin(a) * 9.5);
    cv.rect(sx - 1, sy - 1, sx + 1, sy, C.stone[2]);
    cv.set(sx - 1, sy - 1, C.stone[3]);
    cv.rect(sx - 1, sy + 1, sx + 1, sy + 1, C.stone[0]);
  }
  // 물결과 연잎
  cv.rect(cx - 5, cy - 3, cx - 2, cy - 3, pal.water[2]);
  cv.rect(cx + 2, cy + 3, cx + 5, cy + 3, pal.water[2]);
  cv.ellipse(cx + 3, cy - 2, 2.5, 1.6, pal.leaf[2]);
  cv.set(cx + 3, cy - 2, pal.water[1]);
  cv.set(cx + 4, cy - 3, C.flowers[3]);
}

// ===== 배움터: 초가지붕 집 (2×2칸 = 48점) =====
function hall(cv: Canvas, x0: number, y0: number, ribbon: RGB, pal: Palette, seed: number) {
  // 그림자 (오른쪽 아래)
  cv.rect(x0 + 8, y0 + 44, x0 + 47, y0 + 46, C.shadow, 0.28);
  cv.rect(x0 + 44, y0 + 26, x0 + 46, y0 + 44, C.shadow, 0.22);
  // 벽: 회벽 + 나무 기둥 + 아래 돌
  cv.rect(x0 + 5, y0 + 26, x0 + 42, y0 + 43, C.plaster[1]);
  for (let y = y0 + 26; y <= y0 + 43; y++) for (let x = x0 + 5; x <= x0 + 42; x++) if (rnd(x, y, 8) > 0.9) cv.set(x, y, C.plaster[rnd(x, y, 9) > 0.5 ? 0 : 2]);
  cv.rect(x0 + 5, y0 + 38, x0 + 42, y0 + 43, C.stone[1]);
  for (let y = y0 + 38; y <= y0 + 43; y += 3) {
    cv.rect(x0 + 5, y, x0 + 42, y, C.stone[0]);
    for (let x = x0 + 5 + ((y - y0) % 2) * 3; x <= x0 + 42; x += 6) cv.rect(x, y, x, y + 2, C.stone[0]);
    cv.rect(x0 + 5, y + 1, x0 + 42, y + 1, C.stone[2], 0.5);
  }
  for (const px of [x0 + 5, x0 + 41]) cv.rect(px, y0 + 26, px + 1, y0 + 43, C.wood[0]);
  // 창 두 개
  for (const wx of [x0 + 9, x0 + 32]) {
    cv.rect(wx - 1, y0 + 29, wx + 7, y0 + 36, C.wood[1]);
    cv.rect(wx, y0 + 30, wx + 6, y0 + 35, C.glass[1]);
    cv.rect(wx, y0 + 30, wx + 2, y0 + 31, C.glass[2]);
    cv.rect(wx + 3, y0 + 30, wx + 3, y0 + 35, C.wood[0]);
    cv.rect(wx, y0 + 33, wx + 6, y0 + 33, C.wood[0]);
    cv.rect(wx - 1, y0 + 37, wx + 7, y0 + 37, C.wood[2]);
  }
  // 나무 두 짝 문
  cv.rect(x0 + 18, y0 + 30, x0 + 29, y0 + 43, C.wood[0]);
  cv.rect(x0 + 19, y0 + 31, x0 + 28, y0 + 43, C.wood[2]);
  for (let x = x0 + 21; x <= x0 + 27; x += 3) cv.rect(x, y0 + 31, x, y0 + 43, C.wood[1]);
  cv.rect(x0 + 23, y0 + 31, x0 + 24, y0 + 43, C.wood[0]);
  cv.set(x0 + 22, y0 + 37, C.gold);
  cv.set(x0 + 25, y0 + 37, C.gold);
  // 처마 그늘
  cv.rect(x0 + 5, y0 + 26, x0 + 42, y0 + 27, C.shadow, 0.35);
  // 초가지붕: 위가 둥글고 아래 끝이 들쭉날쭉한 짚
  const roofTop = y0 + 3;
  const roofBottom = y0 + 26;
  const edge = (x: number) => roofBottom + (hash(x >> 1, seed, 12) % 3) - 1;
  const half = (y: number) => {
    const t = (y - roofTop) / (roofBottom - roofTop);
    return 15 + Math.min(1, t * 1.6) * 8.5 - (t < 0.15 ? (0.15 - t) * 20 : 0);
  };
  const cx = x0 + 23.5;
  const inRoof = (x: number, y: number) => y >= roofTop && y <= edge(x) && Math.abs(x + 0.5 - cx) <= half(Math.min(y, roofBottom));
  for (let y = roofTop - 1; y <= roofBottom + 2; y++)
    for (let x = x0; x < x0 + 48; x++) {
      if (!inRoof(x, y)) continue;
      if (!inRoof(x, y - 1) || !inRoof(x - 1, y) || !inRoof(x + 1, y) || !inRoof(x, y + 1)) {
        cv.set(x, y, C.ink);
        continue;
      }
      // 짚 줄 (4점마다 어두운 줄, 조금씩 흔들림) + 세로 짚 결 + 왼쪽 밝게
      let i = x < cx - 6 ? 2 : x > cx + 8 ? 1 : 2;
      if ((y - roofTop + (hash(x >> 2, seed, 13) % 2)) % 4 === 0) i = 0;
      else if (rnd(x, y, 14) > 0.82) i = Math.min(3, i + 1);
      else if (rnd(x, y, 15) < 0.12) i = Math.max(0, i - 1);
      cv.set(x, y, C.straw[i]);
    }
  // 용마루 천 (배움터마다 색이 다르다)
  for (let x = Math.ceil(cx - 13); x <= cx + 13; x++) {
    cv.set(x, roofTop + 1, ribbon);
    cv.set(x, roofTop + 2, ribbon);
    cv.set(x, roofTop + 3, C.ink, 0.35);
  }
  // 지붕 위 덩굴 조금
  blob(cv, x0 + 11, y0 + 12, 3, pal.leaf, seed + 3);
  blob(cv, x0 + 37, y0 + 16, 2.6, pal.leaf, seed + 5);
}

// ===== 간식가게: 줄무늬 차양 가판대 =====
function shop(cv: Canvas, x0: number, y0: number) {
  cv.rect(x0 + 8, y0 + 44, x0 + 47, y0 + 46, C.shadow, 0.28);
  // 뒤 판자 벽
  cv.rect(x0 + 6, y0 + 16, x0 + 41, y0 + 43, C.wood[1]);
  for (let y = y0 + 18; y <= y0 + 43; y += 4) cv.rect(x0 + 6, y, x0 + 41, y, C.wood[0]);
  // 기둥
  for (const px of [x0 + 4, x0 + 42]) {
    cv.rect(px, y0 + 14, px + 2, y0 + 43, C.wood[0]);
    cv.rect(px, y0 + 14, px, y0 + 43, C.wood[2]);
  }
  // 진열대와 간식
  cv.rect(x0 + 6, y0 + 33, x0 + 41, y0 + 43, C.wood[2]);
  cv.rect(x0 + 6, y0 + 33, x0 + 41, y0 + 33, C.wood[3]);
  for (let x = x0 + 10; x <= x0 + 40; x += 6) cv.rect(x, y0 + 35, x, y0 + 43, C.wood[1]);
  // 바구니 (사과), 파이, 꿀단지
  cv.rect(x0 + 9, y0 + 29, x0 + 17, y0 + 32, C.wood[1]);
  for (const [ax, ay] of [
    [10, 27],
    [13, 26],
    [15, 27],
    [12, 28],
  ])
    cv.rect(x0 + ax, y0 + ay, x0 + ax + 1, y0 + ay + 1, C.red[1]);
  cv.ellipse(x0 + 24, y0 + 30.5, 5, 2.5, rgb('#D9A35E'));
  cv.rect(x0 + 21, y0 + 29, x0 + 27, y0 + 29, rgb('#F0C98A'));
  cv.rect(x0 + 32, y0 + 26, x0 + 37, y0 + 32, C.gold);
  cv.rect(x0 + 32, y0 + 25, x0 + 37, y0 + 25, C.wood[0]);
  cv.set(x0 + 33, y0 + 27, C.cream);
  // 차양: 빨강·크림 줄무늬, 아래는 물결
  for (let y = y0 + 6; y <= y0 + 20; y++)
    for (let x = x0 + 1; x <= x0 + 46; x++) {
      const stripe = Math.floor((x - x0 - 1) / 5) % 2;
      const bottom = y0 + 18 + (Math.floor((x - x0 - 1) / 5) % 2 ? 2 : 0) - (((x - x0 - 1) % 5 === 0 || (x - x0 - 1) % 5 === 4) ? 1 : 0);
      if (y > bottom) continue;
      const top = y0 + 6 + Math.abs(x - (x0 + 23.5)) * 0.12;
      if (y < top) continue;
      let c = stripe ? C.cream : C.red[1];
      if (y <= top + 1) c = stripe ? C.cream : C.red[2];
      if (y >= bottom) c = stripe ? C.plaster[0] : C.red[0];
      cv.set(x, y, c);
    }
  cv.rect(x0 + 2, y0 + 5, x0 + 45, y0 + 5, C.ink);
  cv.rect(x0 + 6, y0 + 21, x0 + 41, y0 + 22, C.shadow, 0.3);
}

// ===== 출구 문: 나무 기둥 둘과 지붕 들보 (2×1칸) =====
function gate(cv: Canvas, x0: number, y0: number, locked: boolean, south: boolean) {
  const base = south ? y0 + 23 : y0 + 22;
  for (const px of [x0 + 3, x0 + 41]) {
    cv.rect(px + 1, base, px + 5, base + 1, C.shadow, 0.3);
    cv.rect(px, y0 + 4, px + 3, base, C.wood[1]);
    cv.rect(px, y0 + 4, px, base, C.wood[2]);
    cv.rect(px + 3, y0 + 4, px + 3, base, C.wood[0]);
    cv.rect(px - 1, base - 3, px + 4, base, C.stone[1]);
    cv.rect(px - 1, base - 3, px + 4, base - 3, C.stone[2]);
  }
  cv.rect(x0, y0 + 2, x0 + 47, y0 + 5, C.wood[1]);
  cv.rect(x0, y0 + 2, x0 + 47, y0 + 2, C.wood[3]);
  cv.rect(x0, y0 + 5, x0 + 47, y0 + 5, C.wood[0]);
  cv.rect(x0 + 2, y0 + 8, x0 + 45, y0 + 9, C.wood[2]);
  cv.rect(x0 + 2, y0 + 9, x0 + 45, y0 + 9, C.wood[0]);
  // 가운데 작은 등
  cv.rect(x0 + 23, y0 + 10, x0 + 24, y0 + 10, C.ink);
  cv.rect(x0 + 22, y0 + 11, x0 + 25, y0 + 14, C.gold);
  cv.rect(x0 + 22, y0 + 14, x0 + 25, y0 + 14, C.red[0]);
  if (locked) {
    // 잠김: 가로 막대 두 개와 X 판자
    for (const yy of [y0 + 13, y0 + 18]) {
      cv.rect(x0 + 7, yy, x0 + 40, yy + 1, C.wood[2]);
      cv.rect(x0 + 7, yy + 1, x0 + 40, yy + 1, C.wood[0]);
    }
    for (let k = 0; k <= 10; k++) {
      cv.rect(x0 + 18 + k, y0 + 11 + k, x0 + 19 + k, y0 + 11 + k, C.wood[1]);
      cv.rect(x0 + 28 - k, y0 + 11 + k, x0 + 29 - k, y0 + 11 + k, C.wood[1]);
    }
  }
}

// ===== 꾸밈: 꽃밭과 돌 우물 =====
function garden(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
  cv.rect(x0 + 5, y0 + 10, x0 + 42, y0 + 40, pal.dirt[0]);
  for (let y = y0 + 12; y <= y0 + 38; y += 2) cv.rect(x0 + 5, y, x0 + 42, y, pal.dirt[1]);
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < 6; k++) {
      const fx = x0 + 8 + k * 6 + (r % 2) * 2;
      const fy = y0 + 13 + r * 7;
      cv.rect(fx, fy + 2, fx, fy + 4, pal.grass[0]);
      cv.set(fx - 1, fy + 3, pal.grass[2]);
      const col = C.flowers[(hash(k, r, seed) % C.flowers.length) | 0];
      for (const [dx, dy] of [
        [0, 0],
        [-1, 1],
        [1, 1],
        [0, 2],
      ])
        cv.set(fx + dx, fy + dy, col);
      cv.set(fx, fy + 1, C.gold);
    }
  // 낮은 울타리
  for (const yy of [y0 + 8, y0 + 41]) {
    cv.rect(x0 + 3, yy, x0 + 44, yy + 1, C.wood[2]);
    cv.rect(x0 + 3, yy + 1, x0 + 44, yy + 1, C.wood[0]);
  }
  for (let x = x0 + 3; x <= x0 + 44; x += 7) cv.rect(x, y0 + 6, x + 1, y0 + 43, C.wood[1]);
}

function well(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 24;
  cv.ellipse(cx + 3, y0 + 42, 17, 4, C.shadow, 0.28);
  // 돌 벽
  cv.rect(x0 + 9, y0 + 26, x0 + 39, y0 + 41, C.stone[1]);
  for (let y = y0 + 26; y <= y0 + 41; y += 4) {
    cv.rect(x0 + 9, y, x0 + 39, y, C.stone[0]);
    for (let x = x0 + 9 + ((y - y0) % 8 ? 0 : 4); x <= x0 + 39; x += 8) cv.rect(x, y, x, y + 3, C.stone[0]);
    cv.rect(x0 + 9, y + 1, x0 + 39, y + 1, C.stone[3], 0.45);
  }
  cv.rect(x0 + 9, y0 + 26, x0 + 9, y0 + 41, C.ink);
  cv.rect(x0 + 39, y0 + 26, x0 + 39, y0 + 41, C.ink);
  cv.ellipse(cx, y0 + 26, 15, 4.5, C.stone[2]);
  cv.ellipse(cx, y0 + 26, 12, 3, rgb('#1F2A33'));
  cv.rect(cx - 6, y0 + 26, cx - 3, y0 + 26, rgb('#4A6A82'));
  // 기둥과 작은 판자 지붕, 두레박
  for (const px of [x0 + 10, x0 + 36]) cv.rect(px, y0 + 9, px + 2, y0 + 26, C.wood[1]);
  cv.rect(x0 + 10, y0 + 12, x0 + 38, y0 + 13, C.wood[0]);
  for (let y = y0 + 3; y <= y0 + 10; y++) {
    const hw = 10 + (y - y0 - 3) * 1.6;
    cv.rect(Math.round(cx - hw), y, Math.round(cx + hw), y, (y - y0) % 2 ? C.wood[2] : C.wood[1]);
  }
  cv.rect(Math.round(cx - 21), y0 + 11, Math.round(cx + 21), y0 + 11, C.ink);
  cv.rect(cx, y0 + 14, cx, y0 + 18, C.ink);
  cv.rect(cx - 2, y0 + 19, cx + 2, y0 + 22, C.wood[2]);
  cv.rect(cx - 2, y0 + 22, cx + 2, y0 + 22, C.wood[0]);
}

export interface PaintInput {
  map: VillageMap;
  locked: (p: Place) => boolean;
}

// 마을 전체를 그린 점 자료 (가로 WIDTH × 세로 HEIGHT, RGBA)
export function paintVillage({ map, locked }: PaintInput): Uint8ClampedArray {
  const pal = PALETTES[map.region];
  const cv = new Canvas(WIDTH, HEIGHT);
  paintGround(cv, map, pal);

  // 위에서 아래 순서로 그려 아래 것이 위 것을 가린다
  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  map.ground.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      const x0 = c * TILE;
      const y0 = r * TILE;
      const h = hash(c, r, 200);
      if (ch === 'T') {
        const edgeRow = r === 0 || r === ROWS - 1;
        if (edgeRow && h % 3 === 0) items.push({ y: y0 + 20, draw: () => fence(cv, x0, y0) });
        else if (h % 4 === 1) items.push({ y: y0 + 20, draw: () => bush(cv, x0, y0, pal, h) });
        else items.push({ y: y0 + 21, draw: () => fruitTree(cv, x0, y0, pal, h) });
      } else if (ch === '~') items.push({ y: y0, draw: () => pond(cv, x0, y0, pal) });
    }),
  );
  let hallIndex = 0;
  for (const p of map.places) {
    const x0 = p.rect.c * TILE;
    const y0 = p.rect.r * TILE;
    const bottom = (p.rect.r + p.rect.h) * TILE;
    if (p.kind === 'hall') {
      const ribbon = ROOF_RIBBONS[hallIndex++ % ROOF_RIBBONS.length];
      items.push({ y: bottom, draw: () => hall(cv, x0, y0, ribbon, pal, hash(p.rect.c, p.rect.r, 300)) });
    } else if (p.kind === 'shop') items.push({ y: bottom, draw: () => shop(cv, x0, y0) });
    else {
      const isLocked = locked(p);
      items.push({ y: bottom, draw: () => gate(cv, x0, y0, isLocked, p.kind === 'exitSouth') });
    }
  }
  for (const d of map.decor) {
    const x0 = d.rect.c * TILE;
    const y0 = d.rect.r * TILE;
    items.push({ y: (d.rect.r + d.rect.h) * TILE, draw: () => (d.kind === 'well' ? well(cv, x0, y0) : garden(cv, x0, y0, pal, hash(d.rect.c, d.rect.r, 400))) });
  }
  items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
  return cv.data;
}
