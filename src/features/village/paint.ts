import { COLS, ROWS, type Place, type SceneId, type VillageMap } from './layout';
import { hash } from './pixel';

// 걸어 다니는 마을 그림을 한 장의 캔버스에 점(픽셀) 하나하나 그린다.
// 옛날 도트 RPG 마을 느낌: 풀잎 결이 있는 풀밭, 풀 턱 그늘이 진 들쭉날쭉한 흙길, 조약돌 무리,
// 잎 뭉치가 겹친 열매 나무, 박 덩굴이 올라간 초가지붕 배움터, 창살 창, 줄무늬 차양 간식가게, 돌 우물, 울타리.
// (다른 게임의 그림을 따라 그리지 않은 새 그림. 분위기만 빌림)
// 사각형 수만 개를 화면 요소로 만들지 않고 캔버스 한 장이라 휴대폰에서도 가볍다.

export const TILE = 32; // 한 칸 = 32 점
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;

export type RGB = readonly [number, number, number];
export const rgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

interface Palette {
  grass: RGB[]; // 어두운 → 밝은 5단계
  dirt: RGB[]; // 어두운 → 밝은 4단계
  leaf: RGB[]; // 나뭇잎 5단계
  fruit: RGB[]; // 열매 (어두운, 보통, 밝은)
  bush: RGB[]; // 덤불 4단계 (가을 덤불·꽃 덤불)
  water: RGB[];
  plaza?: boolean; // 길 대신 돌 깔린 광장 (수학대회)
}

const P = (grass: string[], dirt: string[], leaf: string[], fruit: string[], bush: string[], water = ['#2F6A92', '#4C8BB4', '#7DB8D6', '#C2E2EE']): Palette => ({
  grass: grass.map(rgb),
  dirt: dirt.map(rgb),
  leaf: leaf.map(rgb),
  fruit: fruit.map(rgb),
  bush: bush.map(rgb),
  water: water.map(rgb),
});

const PALETTES: Record<SceneId, Palette> = {
  // 천하제일 수학대회: 밝은 봄 풀밭, 따뜻한 돌 광장, 분홍 꽃나무
  festival: { ...P(['#3F7A34', '#529140', '#67A64C', '#7EBA5A', '#9CCF72'], ['#8A7660', '#B09A80', '#C8B498', '#DECDB2'], ['#2B5A30', '#3B7438', '#4F8E42', '#6AAA52', '#8CC66C'], ['#C2508A', '#F08AB8', '#FFD0E4'], ['#C2508A', '#E070A4', '#F59AC2', '#FFC8E0']), plaza: true },
  acornVillage: P(['#33582A', '#46703A', '#5A8A43', '#6FA04E', '#8DB85F'], ['#7E4824', '#A0602F', '#BC793E', '#D39457'], ['#1F3F22', '#2E5A2C', '#3F7535', '#568F3E', '#78AC4E'], ['#B6461A', '#EE7F2F', '#FFB46A'], ['#8E3416', '#BF5420', '#E5782C', '#F7A650']),
  moonlightForest: P(['#26403F', '#33534F', '#43665F', '#557A70', '#6D9284'], ['#4A3D55', '#61516C', '#7A6884', '#94829C'], ['#182A45', '#22395C', '#2F4C76', '#406394', '#5C80B0'], ['#B8A43C', '#F4E58C', '#FFF8C8'], ['#3F3570', '#5A4C8C', '#7867AE', '#A08ED2'], ['#22406A', '#335A8A', '#5C84B4', '#A8C4E4']),
  crystalCave: P(['#3B5560', '#4C6974', '#5F7E87', '#75949A', '#91AFB2'], ['#525866', '#6A7280', '#848C9A', '#A0A8B4'], ['#163E46', '#20545C', '#2E6C72', '#43878A', '#62A5A6'], ['#5FA6C4', '#BDE7F5', '#F2FCFF'], ['#3F6A8C', '#5D86A6', '#7EA6C4', '#A9CBE0']),
  sunnyMeadow: P(['#4C7428', '#628F33', '#7BA741', '#92BC51', '#B2D46C'], ['#845522', '#A26E35', '#C08B48', '#D8A866'], ['#2E5420', '#3E6A2A', '#548535', '#6E9F40', '#92BE54'], ['#C49018', '#F4C93C', '#FFE892'], ['#B07E10', '#D8A11E', '#F0C23A', '#FADF74']),
  windyHill: P(['#42683A', '#557F47', '#6B9658', '#81AB6B', '#A0C788'], ['#77593F', '#937254', '#B08D6A', '#C9A884'], ['#2A5030', '#3A6638', '#4D7F47', '#649A58', '#86B872'], ['#C25A82', '#F29BB8', '#FFD2E0'], ['#A44870', '#C9658C', '#E487AA', '#F6B5CC']),
  rainbowLake: P(['#386C52', '#4A8267', '#5E987B', '#74AD8F', '#93C5A9'], ['#957340', '#B08C58', '#CCA670', '#E2C290'], ['#1F5040', '#2E6650', '#3F7F63', '#549A77', '#76B692'], ['#6A4CB0', '#A27FDB', '#D6C2F6'], ['#4F70B8', '#6E8FD4', '#8EAEE6', '#B9CEF4']),
  appleOrchard: P(['#3F6A22', '#537F2C', '#6A9638', '#80AA46', '#9DC45E'], ['#7E4824', '#A0602F', '#BC793E', '#D39457'], ['#1E4020', '#2D5626', '#40712F', '#578C39', '#78AA4A'], ['#8E2018', '#D8402E', '#FF8A72'], ['#8A2A1C', '#B23A26', '#D85A34', '#EE8A50']),
};

// 공통 색
export const C = {
  ink: rgb('#2E2018'),
  shadow: rgb('#140E0A'),
  wood: [rgb('#3E2716'), rgb('#5A3A22'), rgb('#7A5232'), rgb('#9C6E44'), rgb('#BE9260')],
  stone: [rgb('#3E3E46'), rgb('#5E5E66'), rgb('#82828A'), rgb('#A6A6AC'), rgb('#CDCDD0')],
  straw: [rgb('#4E3218'), rgb('#6E4A26'), rgb('#94683A'), rgb('#B88A52'), rgb('#D8B278'), rgb('#EED29A')],
  plaster: [rgb('#B9AA94'), rgb('#D8CCB8'), rgb('#EDE4D4'), rgb('#FAF5EA')],
  paper: [rgb('#D9C9A6'), rgb('#F2E6C8')],
  cream: rgb('#FBF1DF'),
  red: [rgb('#7E2820'), rgb('#B13E30'), rgb('#D85A48'), rgb('#F08A76')],
  gold: rgb('#F2CF5B'),
  goldDark: rgb('#B88A1E'),
  gourd: [rgb('#7E9A4E'), rgb('#B4CC78'), rgb('#E2EEB8')],
  flowers: ['#E5484D', '#F2CF5B', '#F6F2EA', '#E98AB0', '#9C8AE0', '#F08A3C'].map(rgb),
};
const ROOF_RIBBONS = ['#E0584B', '#4F8AD0', '#F2C23B', '#B577C9', '#5FB36A'].map(rgb);

// ===== 점 찍는 판 =====
export class Canvas {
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
    if (a >= 1 || d[i + 3] === 0) {
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = a >= 1 ? 255 : Math.round(a * 255);
    } else {
      d[i] = d[i] * (1 - a) + c[0] * a;
      d[i + 1] = d[i + 1] * (1 - a) + c[1] * a;
      d[i + 2] = d[i + 2] * (1 - a) + c[2] * a;
      d[i + 3] = Math.max(d[i + 3], Math.round(a * 255));
    }
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1) {
    for (let y = Math.round(y0); y <= y1; y++) for (let x = Math.round(x0); x <= x1; x++) this.set(x, y, c, a);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c, a);
      }
  }
  // 동그란 돌·열매처럼 빛(왼쪽 위)과 그늘(오른쪽 아래)이 있는 공, 짙은 테두리
  ball(cx: number, cy: number, rx: number, ry: number, shades: RGB[], outline: RGB | null = C.ink) {
    const inside = (x: number, y: number) => {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      return dx * dx + dy * dy <= 1;
    };
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        if (!inside(x, y)) continue;
        if (outline && (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1))) {
          this.set(x, y, outline);
          continue;
        }
        const l = (-(x + 0.5 - cx) / rx) * 0.55 + (-(y + 0.5 - cy) / ry) * 0.75;
        const i = l > 0.55 ? shades.length - 1 : l > 0.05 ? shades.length - 2 : l > -0.45 ? Math.max(0, shades.length - 3) : 0;
        this.set(x, y, shades[Math.max(0, i)]);
      }
  }
}

const rnd = (x: number, y: number, s = 0) => hash(x, y, s) / 1000;

// 부드러운 무늬 (격자 점 사이를 이어 붙인 값)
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
  const isDirt = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const bx = x & ~1;
      const by = y & ~1;
      const amp = pal.plaza ? 0 : 1;
      const ox = amp * ((smooth(bx, by, 14, 11) - 0.5) * TILE * 0.42 + (smooth(bx, by, 5, 12) - 0.5) * 5);
      const oy = amp * ((smooth(bx, by, 14, 23) - 0.5) * TILE * 0.42 + (smooth(bx, by, 5, 24) - 0.5) * 5);
      isDirt[y * WIDTH + x] = tileAt(Math.floor((bx + ox) / TILE), Math.floor((by + oy) / TILE)) === '#' ? 1 : 0;
    }
  const dirt = (x: number, y: number): boolean => (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT ? dirt(Math.min(WIDTH - 1, Math.max(0, x)), Math.min(HEIGHT - 1, Math.max(0, y))) : isDirt[y * WIDTH + x] === 1);

  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      if (dirt(x, y) && pal.plaza) {
        // 돌 광장: 엇갈려 깐 네모 돌 (줄눈은 짙게, 돌마다 색이 조금 다르고 왼쪽 위가 밝다). 풀과 닿는 곳은 연석
        const row = Math.floor(y / 7);
        const sx = x + (row % 2) * 5;
        const col = Math.floor(sx / 10);
        const lx = sx % 10;
        const ly = y % 7;
        let i = 1 + (hash(col, row, 77) % 3);
        if (lx === 0 || ly === 0) i = 0;
        else if ((lx === 1 || ly === 1) && i < 3) i += 1;
        if (!dirt(x, y - 1) || !dirt(x, y + 1) || !dirt(x - 1, y) || !dirt(x + 1, y)) i = 0;
        cv.set(x, y, pal.dirt[i]);
      } else if (dirt(x, y)) {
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
        // 풀: 큰 얼룩 + 중간 얼룩
        const v = smooth(x, y, 16, 7) * 0.6 + smooth(x, y, 6, 9) * 0.4;
        let i = v < 0.3 ? 1 : v < 0.5 ? 2 : v < 0.7 ? 3 : 4;
        const r = rnd(x, y, 4);
        if (r < 0.04) i = Math.max(1, i - 1);
        // 흙 위로 튀어나온 풀 턱: 아래 가장자리는 밝게, 옆·위는 짙게
        if (dirt(x, y + 1)) i = 3;
        else if (dirt(x, y + 2)) i = 4;
        else if (dirt(x + 1, y) || dirt(x - 1, y) || dirt(x, y - 1)) i = 0;
        cv.set(x, y, pal.grass[i]);
      }
    }

  // 풀잎 결: 칸마다 짧은 풀잎 여러 개 (흙 위에는 안 그림)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const x0 = c * TILE;
      const y0 = r * TILE;
      for (let k = 0; k < 34; k++) {
        const x = x0 + (hash(c, r, 500 + k) % TILE);
        const y = y0 + (hash(c, r, 600 + k) % TILE);
        if (dirt(x, y) || dirt(x, y + 2) || dirt(x, y - 3)) continue;
        cv.set(x, y, pal.grass[1]);
        cv.set(x, y - 1, pal.grass[1]);
        cv.set(x, y - 2, pal.grass[hash(c, r, 700 + k) % 2 ? 3 : 4]);
      }
    }

  // 칸마다 꾸밈: 길에는 조약돌 무리, 풀밭에는 풀포기·꽃·고사리·버섯·돌
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const ch = map.ground[r][c];
      const x0 = c * TILE;
      const y0 = r * TILE;
      const h = hash(c, r, 31);
      if (ch === '#') {
        if (h % 3 === 0) pebbles(cv, x0 + 6 + (h % 18), y0 + 6 + (hash(c, r, 32) % 18), h);
      } else if (ch === '.' && !map.blocked[r][c]) {
        tuft(cv, x0 + 5 + (hash(c, r, 70) % 20), y0 + 10 + (hash(c, r, 80) % 18), pal);
        if (h % 2 === 0) tuft(cv, x0 + 5 + (hash(c, r, 71) % 20), y0 + 10 + (hash(c, r, 81) % 18), pal);
        for (let k = 0; k < 2; k++) {
          const kind = hash(c, r, 90 + k * 10) % 7;
          const fx = x0 + 6 + (hash(c, r, 91 + k * 10) % 20);
          const fy = y0 + 8 + (hash(c, r, 92 + k * 10) % 18);
          if (kind <= 2) flowerClump(cv, fx, fy, C.flowers[hash(c, r, 93 + k * 10) % C.flowers.length], pal);
          else if (kind === 3) fern(cv, fx, fy, pal);
          else if (kind === 4 && h % 3 === 0) mushroom(cv, fx, fy);
          else if (kind === 5 && h % 2 === 0) rock(cv, fx, fy);
        }
      }
    }
}

function pebbles(cv: Canvas, x: number, y: number, seed: number) {
  const n = 2 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const px = x + (hash(seed, k, 1) % 9) - 4;
    const py = y + (hash(seed, k, 2) % 7) - 3;
    const s = 1 + (hash(seed, k, 3) % 3);
    cv.ellipse(px + 1, py + s * 0.7 + 1, s + 0.6, s * 0.5 + 0.6, C.shadow, 0.3);
    cv.ball(px, py, s + 0.5, s * 0.75 + 0.4, [C.stone[1], C.stone[2], C.stone[3], C.stone[4]], s > 1 ? C.stone[0] : null);
  }
}

function tuft(cv: Canvas, x: number, y: number, pal: Palette) {
  for (const [dx, h] of [
    [-3, 3],
    [-2, 5],
    [-1, 4],
    [0, 6],
    [1, 4],
    [2, 5],
    [3, 3],
  ]) {
    for (let k = 0; k < h; k++) cv.set(x + dx + (k > 3 ? Math.sign(dx) : 0), y - k, k < 2 ? pal.grass[0] : k < h - 1 ? pal.grass[2] : pal.grass[4]);
  }
}

function flowerClump(cv: Canvas, x: number, y: number, col: RGB, pal: Palette) {
  // 잎
  for (const [dx, dy] of [
    [-3, 3],
    [-2, 2],
    [2, 2],
    [3, 3],
    [0, 3],
    [-1, 4],
    [1, 4],
  ])
    cv.set(x + dx, y + dy, pal.grass[0]);
  // 꽃 세 송이
  for (const [fx, fy] of [
    [x - 2, y],
    [x + 2, y - 1],
    [x, y + 1],
  ]) {
    cv.set(fx, fy - 1, col);
    cv.set(fx - 1, fy, col);
    cv.set(fx + 1, fy, col);
    cv.set(fx, fy + 1, col);
    cv.set(fx, fy, C.gold);
  }
}

function fern(cv: Canvas, x: number, y: number, pal: Palette) {
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      cv.set(x + dir * k, y - Math.round(k * 0.6), pal.grass[0]);
      if (k % 2 === 0) cv.set(x + dir * k, y - Math.round(k * 0.6) - 1, pal.grass[3]);
    }
  }
  for (let k = 0; k < 7; k++) cv.set(x, y - k, k % 2 ? pal.grass[4] : pal.grass[1]);
}

function mushroom(cv: Canvas, x: number, y: number) {
  cv.rect(x, y, x + 1, y + 2, C.cream);
  cv.ball(x + 0.5, y - 0.5, 3, 2, [C.red[0], C.red[1], C.red[2], C.red[3]]);
  cv.set(x - 1, y - 1, C.cream);
  cv.set(x + 2, y - 2, C.cream);
}

function rock(cv: Canvas, x: number, y: number) {
  cv.ellipse(x + 2, y + 4, 6, 2, C.shadow, 0.3);
  cv.ball(x, y, 5.5, 4, [C.stone[1], C.stone[2], C.stone[3], C.stone[4]], C.stone[0]);
  cv.set(x - 1, y + 1, C.stone[1]);
  cv.set(x + 2, y - 1, rgb('#6E9A4A'));
  cv.set(x + 3, y - 1, rgb('#6E9A4A'));
}

// ===== 잎 뭉치 덩어리: 작은 뭉치 여러 개가 겹쳐 하나의 수관을 이룬다 =====
interface Clump {
  x: number;
  y: number;
  r: number;
}
function canopy(cv: Canvas, clumps: Clump[], shades: RGB[], seed: number) {
  // 아래(앞) 뭉치가 위(뒤) 뭉치를 가리도록 y 순서
  const sorted = [...clumps].sort((a, b) => a.y - b.y);
  const owner = (x: number, y: number) => {
    let found = -1;
    sorted.forEach((c, i) => {
      const dx = x + 0.5 - c.x;
      const dy = y + 0.5 - c.y;
      const a = Math.atan2(dy, dx);
      const rr = c.r * (1 + 0.12 * Math.sin(6 * a + seed + i));
      if (dx * dx + dy * dy <= rr * rr) found = i;
    });
    return found;
  };
  const minX = Math.floor(Math.min(...clumps.map((c) => c.x - c.r * 1.2)));
  const maxX = Math.ceil(Math.max(...clumps.map((c) => c.x + c.r * 1.2)));
  const minY = Math.floor(Math.min(...clumps.map((c) => c.y - c.r * 1.2)));
  const maxY = Math.ceil(Math.max(...clumps.map((c) => c.y + c.r * 1.2)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const R = Math.max(maxX - minX, maxY - minY) / 2;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const o = owner(x, y);
      if (o < 0) continue;
      if (owner(x + 1, y) < 0 || owner(x - 1, y) < 0 || owner(x, y + 1) < 0 || owner(x, y - 1) < 0) {
        cv.set(x, y, C.ink);
        continue;
      }
      const c = sorted[o];
      // 뭉치 안에서의 빛 + 수관 전체의 빛
      const local = (-(x + 0.5 - c.x) * 0.55 - (y + 0.5 - c.y) * 0.8) / c.r;
      const global = (-(x - cx) * 0.5 - (y - cy) * 0.85) / R;
      const l = local * 0.65 + global * 0.55;
      let i = l > 0.62 ? 4 : l > 0.25 ? 3 : l > -0.15 ? 2 : l > -0.55 ? 1 : 0;
      // 뒤 뭉치와 만나는 곳(위쪽 가장자리)은 어두운 선 → 뭉치가 겹쳐 보임
      if (owner(x, y - 1) !== o && owner(x, y - 1) >= 0) i = 0;
      else if (owner(x, y - 2) !== o && owner(x, y - 2) >= 0) i = Math.min(i, 1);
      // 잎 결
      const r = rnd(x, y, seed + 7);
      if (r < 0.08) i = Math.max(0, i - 1);
      else if (r > 0.93) i = Math.min(4, i + 1);
      cv.set(x, y, shades[Math.min(shades.length - 1, i)]);
    }
}

function clumpsAround(cx: number, cy: number, R: number, seed: number): Clump[] {
  const out: Clump[] = [{ x: cx, y: cy, r: R * 0.62 }];
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd(seed, k, 1) * 0.6;
    out.push({ x: cx + Math.cos(a) * R * 0.48, y: cy + Math.sin(a) * R * 0.42, r: R * (0.42 + rnd(seed, k, 2) * 0.12) });
  }
  return out;
}

function fruitTree(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
  const cx = x0 + 16;
  // 그림자
  cv.ellipse(cx + 5, y0 + 29, 18, 5, C.shadow, 0.32);
  // 줄기·가지·뿌리
  for (let y = y0 + 15; y <= y0 + 29; y++) {
    const w = y > y0 + 26 ? 4 : 3;
    for (let x = cx - w; x <= cx + w - 1; x++) {
      const i = x === cx - w ? 3 : x >= cx + w - 2 ? 1 : 2;
      cv.set(x, y, rnd(x, y, 9) > 0.8 ? C.wood[1] : C.wood[i]);
    }
    cv.set(cx - w - 1, y, C.ink);
    cv.set(cx + w, y, C.ink);
  }
  cv.rect(cx - 6, y0 + 29, cx + 5, y0 + 29, C.ink);
  for (let k = 0; k < 5; k++) {
    cv.set(cx - 3 - k, y0 + 18 - k, C.wood[1]);
    cv.set(cx + 2 + k, y0 + 17 - k, C.wood[1]);
  }
  // 수관 (칸보다 조금 커서 옆 나무와 겹친다)
  canopy(cv, clumpsAround(cx, y0 + 9, 18, seed), pal.leaf, seed);
  // 열매: 둥글고 반짝임
  for (let k = 0; k < 9; k++) {
    const a = rnd(seed, k, 11) * Math.PI * 2;
    const d = 3 + rnd(seed, k, 12) * 12;
    const fx = Math.round(cx + Math.cos(a) * d);
    const fy = Math.round(y0 + 9 + Math.sin(a) * d * 0.8);
    cv.ball(fx, fy, 2.2, 2.2, [pal.fruit[0], pal.fruit[1], pal.fruit[1], pal.fruit[2]], C.ink);
    cv.set(fx - 1, fy - 1, C.cream);
  }
}

function bush(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
  cv.ellipse(x0 + 19, y0 + 28, 14, 4, C.shadow, 0.32);
  canopy(
    cv,
    [
      { x: x0 + 7, y: y0 + 19, r: 9 },
      { x: x0 + 17, y: y0 + 11, r: 11 },
      { x: x0 + 27, y: y0 + 18, r: 9 },
      { x: x0 + 16, y: y0 + 21, r: 9 },
    ],
    [C.ink, ...pal.bush],
    seed,
  );
}

function fence(cv: Canvas, x0: number, y0: number) {
  cv.rect(x0, y0 + 27, x0 + TILE - 1, y0 + 28, C.shadow, 0.25);
  // 뒤 가로대
  for (const yy of [y0 + 12, y0 + 20]) {
    cv.rect(x0, yy - 1, x0 + TILE - 1, yy - 1, C.ink);
    cv.rect(x0, yy, x0 + TILE - 1, yy + 1, C.wood[4]);
    cv.rect(x0, yy + 2, x0 + TILE - 1, yy + 2, C.wood[2]);
    cv.rect(x0, yy + 3, x0 + TILE - 1, yy + 3, C.ink);
  }
  // 말뚝 (끝이 뾰족)
  for (let x = x0 + 2; x < x0 + TILE - 2; x += 10) {
    cv.rect(x - 1, y0 + 8, x - 1, y0 + 27, C.ink);
    cv.rect(x + 4, y0 + 8, x + 4, y0 + 27, C.ink);
    cv.rect(x, y0 + 8, x + 3, y0 + 27, C.wood[3]);
    cv.rect(x, y0 + 8, x, y0 + 27, C.wood[4]);
    cv.rect(x + 3, y0 + 8, x + 3, y0 + 27, C.wood[2]);
    cv.rect(x + 1, y0 + 6, x + 2, y0 + 7, C.wood[3]);
    cv.rect(x, y0 + 7, x, y0 + 7, C.ink);
    cv.rect(x + 3, y0 + 7, x + 3, y0 + 7, C.ink);
    cv.rect(x + 1, y0 + 5, x + 2, y0 + 5, C.ink);
    cv.rect(x - 1, y0 + 27, x + 4, y0 + 27, C.ink);
  }
}

function pond(cv: Canvas, x0: number, y0: number, pal: Palette) {
  const cx = x0 + 16;
  const cy = y0 + 17;
  cv.ellipse(cx, cy, 15.5, 13, C.stone[1]);
  cv.ellipse(cx, cy, 14, 11.5, pal.water[0]);
  cv.ellipse(cx + 1, cy + 1.5, 12, 9.5, pal.water[1]);
  cv.ellipse(cx + 2, cy + 2.5, 8, 6, pal.water[2], 0.5);
  // 테두리 돌
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.2;
    const sx = cx + Math.cos(a) * 14.5;
    const sy = cy + Math.sin(a) * 12;
    cv.ball(sx, sy, 2.6, 2, [C.stone[1], C.stone[2], C.stone[3], C.stone[4]], C.stone[0]);
  }
  // 물결, 연잎, 꽃
  cv.rect(cx - 7, cy - 3, cx - 3, cy - 3, pal.water[3]);
  cv.rect(cx + 3, cy + 5, cx + 7, cy + 5, pal.water[3]);
  cv.rect(cx - 2, cy + 2, cx, cy + 2, pal.water[3]);
  cv.ball(cx + 4, cy - 3, 3.5, 2.4, pal.leaf.slice(1), pal.leaf[0]);
  cv.set(cx + 4, cy - 3, pal.water[1]);
  cv.set(cx + 5, cy - 3, pal.water[1]);
  cv.ball(cx - 5, cy + 4, 2.5, 1.8, pal.leaf.slice(1), pal.leaf[0]);
  cv.set(cx + 3, cy - 5, C.flowers[3]);
  cv.set(cx + 4, cy - 5, C.flowers[2]);
}

// ===== 배움터: 박 덩굴이 올라간 초가집 (2×2칸 = 64점) =====
function hall(cv: Canvas, x0: number, y0: number, ribbon: RGB, pal: Palette, seed: number) {
  // 그림자 (오른쪽 아래)
  cv.rect(x0 + 10, y0 + 60, x0 + 63, y0 + 63, C.shadow, 0.32);
  cv.rect(x0 + 58, y0 + 36, x0 + 62, y0 + 60, C.shadow, 0.25);
  // 회벽
  cv.rect(x0 + 6, y0 + 36, x0 + 57, y0 + 59, C.plaster[2]);
  for (let y = y0 + 36; y <= y0 + 59; y++)
    for (let x = x0 + 6; x <= x0 + 57; x++) {
      const r = rnd(x, y, 8);
      if (r > 0.9) cv.set(x, y, C.plaster[1]);
      else if (r < 0.05) cv.set(x, y, C.plaster[3]);
    }
  // 돌 바닥: 크기가 다른 돌
  cv.rect(x0 + 6, y0 + 51, x0 + 57, y0 + 59, C.stone[0]);
  let sx = x0 + 6;
  let row = 0;
  for (let y = y0 + 51; y <= y0 + 57; y += 4, row++) {
    sx = x0 + 6 - (row % 2) * 3;
    while (sx < x0 + 57) {
      const w = 5 + (hash(sx, y, seed) % 5);
      const xa = Math.max(x0 + 6, sx + 1);
      const xb = Math.min(x0 + 57, sx + w - 1);
      cv.rect(xa, y + 1, xb, y + 3, C.stone[2]);
      cv.rect(xa, y + 1, xb, y + 1, C.stone[3]);
      cv.set(xa, y + 1, C.stone[4]);
      cv.rect(xa, y + 3, xb, y + 3, C.stone[1]);
      sx += w;
    }
  }
  // 나무 기둥과 들보
  for (const px of [x0 + 6, x0 + 30, x0 + 55]) {
    if (px === x0 + 30) continue;
    cv.rect(px, y0 + 36, px + 2, y0 + 51, C.wood[2]);
    cv.rect(px, y0 + 36, px, y0 + 51, C.wood[3]);
    cv.rect(px + 2, y0 + 36, px + 2, y0 + 51, C.wood[1]);
  }
  cv.rect(x0 + 6, y0 + 38, x0 + 57, y0 + 39, C.wood[2]);
  cv.rect(x0 + 6, y0 + 39, x0 + 57, y0 + 39, C.wood[1]);
  // 창살 창 (한지)
  for (const wx of [x0 + 12, x0 + 44]) {
    cv.rect(wx - 1, y0 + 41, wx + 9, y0 + 50, C.wood[1]);
    cv.rect(wx, y0 + 42, wx + 8, y0 + 49, C.paper[1]);
    for (let x = wx + 2; x <= wx + 7; x += 3) cv.rect(x, y0 + 42, x, y0 + 49, C.wood[2]);
    for (let y = y0 + 44; y <= y0 + 48; y += 2) cv.rect(wx, y, wx + 8, y, C.wood[2]);
    cv.rect(wx, y0 + 49, wx + 8, y0 + 49, C.paper[0]);
    cv.rect(wx - 2, y0 + 51, wx + 10, y0 + 51, C.wood[3]);
  }
  // 두 짝 나무 문 + 문지방
  cv.rect(x0 + 24, y0 + 40, x0 + 39, y0 + 59, C.wood[0]);
  cv.rect(x0 + 25, y0 + 41, x0 + 38, y0 + 59, C.wood[3]);
  for (let x = x0 + 27; x <= x0 + 37; x += 3) cv.rect(x, y0 + 41, x, y0 + 59, C.wood[2]);
  cv.rect(x0 + 31, y0 + 41, x0 + 32, y0 + 59, C.wood[0]);
  cv.rect(x0 + 25, y0 + 41, x0 + 38, y0 + 41, C.wood[4]);
  for (const kx of [x0 + 29, x0 + 34]) {
    cv.ellipse(kx + 0.5, y0 + 50.5, 1.6, 1.6, C.goldDark);
    cv.set(kx, y0 + 50, C.gold);
  }
  cv.rect(x0 + 22, y0 + 59, x0 + 41, y0 + 60, C.stone[3]);
  // 처마 그늘
  cv.rect(x0 + 6, y0 + 36, x0 + 57, y0 + 38, C.shadow, 0.4);

  // 초가지붕: 둥근 짚더미, 아래 끝이 처진 짚 겹
  const roofTop = y0 + 2;
  const roofBottom = y0 + 37;
  const cx = x0 + 31.5;
  const edge = (x: number) => roofBottom + (hash(x >> 1, seed, 12) % 3) - 1;
  const half = (y: number) => {
    const t = (y - roofTop) / (roofBottom - roofTop);
    return 20 + Math.min(1, t * 1.5) * 11.5 - (t < 0.2 ? Math.pow((0.2 - t) / 0.2, 2) * 9 : 0);
  };
  const inRoof = (x: number, y: number) => y >= roofTop && y <= edge(x) && Math.abs(x + 0.5 - cx) <= half(Math.min(y, roofBottom));
  for (let y = roofTop - 1; y <= roofBottom + 2; y++)
    for (let x = x0; x < x0 + 64; x++) {
      if (!inRoof(x, y)) continue;
      if (!inRoof(x, y - 1) || !inRoof(x - 1, y) || !inRoof(x + 1, y) || !inRoof(x, y + 1)) {
        cv.set(x, y, C.ink);
        continue;
      }
      // 짚 겹: 6점마다 처진 겹 (겹 아래쪽은 짙고 위는 밝다)
      const band = (y - roofTop + (hash(x >> 2, seed, 13) % 2)) % 6;
      let i = band === 0 ? 1 : band === 1 ? 2 : band >= 4 ? 4 : 3;
      // 둥근 더미 빛: 왼쪽 위 밝게, 오른쪽 어둡게
      const side = (x - cx) / 32;
      if (side > 0.35) i -= 1;
      if (side < -0.3 && i < 5) i += band >= 2 ? 1 : 0;
      // 짚 가닥
      const r = rnd(x, y, 14);
      if (r > 0.86) i += 1;
      else if (r < 0.1) i -= 1;
      cv.set(x, y, C.straw[Math.max(0, Math.min(5, i))]);
    }
  // 처마 끝 짚 술 (아래로 처진 가닥)
  for (let x = Math.ceil(cx - 30); x <= cx + 30; x += 2) {
    const ey = edge(x);
    if (hash(x, seed, 15) % 3 === 0) {
      cv.set(x, ey + 1, C.straw[2]);
      cv.set(x, ey + 2, C.ink);
    }
  }
  // 용마루 새끼줄과 천 (배움터마다 색이 다르다)
  for (let x = Math.ceil(cx - 15); x <= cx + 15; x++) {
    cv.set(x, roofTop + 2, ribbon);
    cv.set(x, roofTop + 3, ribbon);
    cv.set(x, roofTop + 4, (x & 1) === 0 ? C.straw[1] : C.straw[3]);
    cv.set(x, roofTop + 5, C.ink, 0.3);
  }
  // 박 덩굴: 지붕 위를 기어가는 줄기, 잎, 둥근 박
  let vy = y0 + 22;
  for (let x = x0 + 8; x <= x0 + 56; x++) {
    vy += Math.sin((x + seed) * 0.35) * 0.6;
    const yy = Math.round(vy);
    if (!inRoof(x, yy)) continue;
    cv.set(x, yy, pal.leaf[1]);
    if (x % 5 === 0) {
      cv.ball(x, yy - 2, 2.6, 2, pal.leaf.slice(1), pal.leaf[0]);
    }
  }
  cv.ball(x0 + 18, y0 + 20, 4.5, 4, C.gourd, C.ink);
  cv.set(x0 + 16, y0 + 18, C.cream);
  cv.ball(x0 + 46, y0 + 25, 3.8, 3.4, C.gourd, C.ink);
  cv.set(x0 + 45, y0 + 23, C.cream);
}

// ===== 간식가게: 줄무늬 차양 가판대 =====
function shop(cv: Canvas, x0: number, y0: number) {
  cv.rect(x0 + 10, y0 + 60, x0 + 63, y0 + 63, C.shadow, 0.32);
  // 뒤 판자 벽
  cv.rect(x0 + 7, y0 + 22, x0 + 56, y0 + 59, C.wood[2]);
  for (let y = y0 + 24; y <= y0 + 59; y += 5) {
    cv.rect(x0 + 7, y, x0 + 56, y, C.wood[1]);
    cv.rect(x0 + 7, y + 1, x0 + 56, y + 1, C.wood[3]);
  }
  // 선반과 병
  cv.rect(x0 + 10, y0 + 33, x0 + 53, y0 + 34, C.wood[4]);
  for (let k = 0; k < 6; k++) {
    const bx = x0 + 12 + k * 7;
    const col = [C.gold, C.red[2], C.flowers[3], C.gourd[1], C.flowers[4], C.cream][k];
    cv.rect(bx, y0 + 28, bx + 3, y0 + 32, col);
    cv.rect(bx + 1, y0 + 27, bx + 2, y0 + 27, C.wood[1]);
    cv.set(bx, y0 + 29, C.plaster[3]);
  }
  // 기둥
  for (const px of [x0 + 4, x0 + 56]) {
    cv.rect(px, y0 + 18, px + 3, y0 + 59, C.wood[2]);
    cv.rect(px, y0 + 18, px, y0 + 59, C.wood[3]);
    cv.rect(px + 3, y0 + 18, px + 3, y0 + 59, C.wood[0]);
  }
  // 진열대
  cv.rect(x0 + 6, y0 + 44, x0 + 57, y0 + 59, C.wood[3]);
  cv.rect(x0 + 6, y0 + 44, x0 + 57, y0 + 45, C.wood[4]);
  cv.rect(x0 + 6, y0 + 46, x0 + 57, y0 + 46, C.wood[1]);
  for (let x = x0 + 12; x <= x0 + 52; x += 8) cv.rect(x, y0 + 47, x, y0 + 59, C.wood[2]);
  cv.rect(x0 + 6, y0 + 59, x0 + 57, y0 + 59, C.ink);
  // 바구니의 사과
  cv.rect(x0 + 10, y0 + 39, x0 + 22, y0 + 43, C.wood[1]);
  for (let x = x0 + 10; x <= x0 + 22; x += 2) cv.set(x, y0 + 41, C.wood[3]);
  for (const [ax, ay] of [
    [12, 37],
    [16, 36],
    [20, 37],
    [14, 39],
    [18, 39],
  ])
    cv.ball(x0 + ax, y0 + ay, 2.1, 2, [C.red[0], C.red[1], C.red[2], C.red[3]], C.ink);
  // 파이
  cv.ellipse(x0 + 32, y0 + 41.5, 7, 2.8, C.wood[1]);
  cv.ball(x0 + 32, y0 + 40, 6.5, 2.8, [rgb('#9C6430'), rgb('#C98A4A'), rgb('#E5B070'), rgb('#F5D49A')], C.ink);
  for (let x = x0 + 28; x <= x0 + 36; x += 3) cv.set(x, y0 + 40, rgb('#9C6430'));
  // 꿀단지
  cv.ball(x0 + 46, y0 + 39, 4.5, 4.5, [C.goldDark, rgb('#E0B032'), C.gold, rgb('#FFF0A8')], C.ink);
  cv.rect(x0 + 43, y0 + 33, x0 + 49, y0 + 35, C.red[1]);
  cv.rect(x0 + 43, y0 + 33, x0 + 49, y0 + 33, C.red[3]);
  // 차양: 빨강·크림 줄무늬, 위는 둥글고 아래는 물결
  for (let y = y0 + 5; y <= y0 + 26; y++)
    for (let x = x0 + 1; x <= x0 + 62; x++) {
      const k = Math.floor((x - x0 - 1) / 7);
      const stripe = k % 2;
      const local = (x - x0 - 1) % 7;
      const bottom = y0 + 23 + (local >= 2 && local <= 4 ? 2 : local === 1 || local === 5 ? 1 : 0);
      const top = y0 + 5 + Math.pow(Math.abs(x - (x0 + 31.5)) / 31, 2) * 5;
      if (y < top || y > bottom) continue;
      const edgePx = y < top + 1 || y >= bottom || x === x0 + 1 || x === x0 + 62;
      if (edgePx) {
        cv.set(x, y, C.ink);
        continue;
      }
      // 차양 주름 빛: 줄마다 왼쪽 밝게
      let c = stripe ? C.plaster[3] : C.red[2];
      if (local >= 5) c = stripe ? C.plaster[1] : C.red[1];
      if (y > bottom - 3) c = stripe ? C.plaster[0] : C.red[0];
      cv.set(x, y, c);
    }
  cv.rect(x0 + 7, y0 + 27, x0 + 56, y0 + 29, C.shadow, 0.35);
  // 옆 나무통
  cv.ball(x0 + 59, y0 + 54, 4.5, 6, [C.wood[1], C.wood[2], C.wood[3], C.wood[4]], C.ink);
  cv.rect(x0 + 55, y0 + 51, x0 + 63, y0 + 51, C.stone[1]);
  cv.rect(x0 + 55, y0 + 57, x0 + 63, y0 + 57, C.stone[1]);
}

// ===== 출구 문: 기와 얹은 나무 문 (2×1칸) =====
function gate(cv: Canvas, x0: number, y0: number, locked: boolean) {
  const base = y0 + 30;
  for (const px of [x0 + 5, x0 + 54]) {
    cv.rect(px + 2, base - 1, px + 8, base + 1, C.shadow, 0.3);
    cv.rect(px, y0 + 7, px + 4, base - 4, C.wood[2]);
    cv.rect(px, y0 + 7, px, base - 4, C.wood[3]);
    cv.rect(px + 4, y0 + 7, px + 4, base - 4, C.wood[0]);
    cv.rect(px - 2, base - 5, px + 6, base, C.stone[2]);
    cv.rect(px - 2, base - 5, px + 6, base - 5, C.stone[3]);
    cv.rect(px - 2, base, px + 6, base, C.stone[0]);
  }
  // 기와 지붕
  for (let y = y0; y <= y0 + 7; y++) {
    const w = 26 + (y - y0) * 0.9;
    for (let x = Math.round(x0 + 32 - w); x <= x0 + 32 + w; x++) {
      const edgePx = y === y0 || y === y0 + 7;
      cv.set(x, y, edgePx ? C.ink : (x + (y & 1)) % 4 === 0 ? C.stone[0] : y < y0 + 3 ? C.stone[2] : C.stone[1]);
    }
  }
  cv.rect(x0 + 3, y0 + 8, x0 + 60, y0 + 10, C.wood[1]);
  cv.rect(x0 + 3, y0 + 8, x0 + 60, y0 + 8, C.wood[3]);
  // 매달린 등
  cv.rect(x0 + 31, y0 + 11, x0 + 32, y0 + 12, C.ink);
  cv.ball(x0 + 31.5, y0 + 16, 3.5, 3.8, [C.red[0], C.red[1], C.red[2], C.red[3]], C.ink);
  cv.rect(x0 + 30, y0 + 15, x0 + 33, y0 + 15, C.gold);
  if (locked) {
    // 잠김: 가로 막대 두 개와 X 판자
    for (const yy of [y0 + 17, y0 + 24]) {
      cv.rect(x0 + 10, yy, x0 + 53, yy + 2, C.wood[3]);
      cv.rect(x0 + 10, yy + 2, x0 + 53, yy + 2, C.wood[0]);
    }
    for (let k = 0; k <= 12; k++) {
      cv.rect(x0 + 25 + k, y0 + 15 + k, x0 + 26 + k, y0 + 15 + k, C.wood[2]);
      cv.rect(x0 + 37 - k, y0 + 15 + k, x0 + 38 - k, y0 + 15 + k, C.wood[2]);
    }
  }
}

// ===== 꾸밈: 채소밭과 돌 우물 =====
function garden(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
  cv.rect(x0 + 6, y0 + 12, x0 + 57, y0 + 54, pal.dirt[0]);
  for (let row = 0; row < 4; row++) {
    const y = y0 + 15 + row * 10;
    cv.rect(x0 + 7, y + 4, x0 + 56, y + 6, pal.dirt[1]);
    cv.rect(x0 + 7, y + 4, x0 + 56, y + 4, pal.dirt[2]);
    for (let k = 0; k < 6; k++) {
      const fx = x0 + 11 + k * 8;
      if (row % 2 === 0) {
        // 배추
        cv.ball(fx, y + 3, 3.6, 3, [pal.grass[1], pal.grass[2], pal.grass[3], pal.grass[4]], pal.grass[0]);
        cv.set(fx - 1, y + 2, C.cream);
      } else {
        // 꽃
        const col = C.flowers[hash(k, row, seed) % C.flowers.length];
        cv.rect(fx, y + 2, fx, y + 5, pal.grass[0]);
        cv.set(fx - 1, y + 4, pal.grass[3]);
        cv.set(fx, y, col);
        cv.set(fx - 1, y + 1, col);
        cv.set(fx + 1, y + 1, col);
        cv.set(fx, y + 1, C.gold);
      }
    }
  }
  // 울타리
  for (const yy of [y0 + 9, y0 + 55]) {
    cv.rect(x0 + 3, yy, x0 + 60, yy + 1, C.wood[3]);
    cv.rect(x0 + 3, yy + 2, x0 + 60, yy + 2, C.wood[0]);
  }
  for (const [ya, yb] of [
    [y0 + 6, y0 + 13],
    [y0 + 52, y0 + 59],
  ])
    for (let x = x0 + 3; x <= x0 + 60; x += 8) {
      cv.rect(x, ya, x + 1, yb, C.wood[3]);
      cv.rect(x + 2, ya, x + 2, yb, C.ink);
      cv.rect(x, ya - 1, x + 1, ya - 1, C.ink);
    }
  // 옆 가로대
  for (const xx of [x0 + 3, x0 + 59]) cv.rect(xx, y0 + 9, xx + 1, y0 + 57, C.wood[2]);
}

function well(cv: Canvas, x0: number, y0: number) {
  const cx = x0 + 32;
  cv.ellipse(cx + 5, y0 + 57, 22, 5, C.shadow, 0.32);
  // 돌 벽
  for (let y = y0 + 34; y <= y0 + 56; y++) {
    const row = Math.floor((y - y0 - 34) / 5);
    for (let x = x0 + 12; x <= x0 + 52; x++) {
      const bx = Math.floor((x - x0 - 12 + (row % 2) * 4) / 8);
      const ly = (y - y0 - 34) % 5;
      const lx = (x - x0 - 12 + (row % 2) * 4) % 8;
      let c = C.stone[2];
      if (ly === 0 || lx === 0) c = C.stone[0];
      else if (ly === 1 || lx === 1) c = C.stone[3];
      else if (ly === 4) c = C.stone[1];
      if (hash(bx, row, 9) % 4 === 0 && c === C.stone[2]) c = C.stone[1];
      const shade = (x - x0 - 12) / 40;
      cv.set(x, y, c);
      if (shade > 0.65) cv.set(x, y, C.shadow, 0.2);
    }
  }
  cv.rect(x0 + 11, y0 + 34, x0 + 11, y0 + 56, C.ink);
  cv.rect(x0 + 53, y0 + 34, x0 + 53, y0 + 56, C.ink);
  cv.rect(x0 + 11, y0 + 56, x0 + 53, y0 + 56, C.ink);
  cv.ellipse(cx, y0 + 34, 21, 6.5, C.ink);
  cv.ellipse(cx, y0 + 34, 20, 5.5, C.stone[3]);
  cv.ellipse(cx, y0 + 34.5, 16, 3.8, rgb('#16202A'));
  cv.rect(cx - 9, y0 + 34, cx - 4, y0 + 34, rgb('#3F6382'));
  // 기둥, 판자 지붕, 도르래와 두레박
  for (const px of [x0 + 13, x0 + 48]) {
    cv.rect(px, y0 + 12, px + 3, y0 + 34, C.wood[2]);
    cv.rect(px, y0 + 12, px, y0 + 34, C.wood[3]);
    cv.rect(px + 3, y0 + 12, px + 3, y0 + 34, C.wood[0]);
  }
  cv.rect(x0 + 13, y0 + 16, x0 + 51, y0 + 17, C.wood[1]);
  for (let y = y0 + 3; y <= y0 + 13; y++) {
    const hw = 14 + (y - y0 - 3) * 1.6;
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const edgePx = y === y0 + 3 || y === y0 + 13 || x === Math.round(cx - hw) || x >= Math.floor(cx + hw);
      cv.set(x, y, edgePx ? C.ink : (x - Math.round(cx - hw)) % 5 === 0 ? C.wood[1] : y < y0 + 7 ? C.wood[3] : C.wood[2]);
    }
  }
  cv.ellipse(cx, y0 + 19.5, 2.2, 2.2, C.wood[0]);
  cv.rect(cx, y0 + 21, cx, y0 + 25, C.ink);
  cv.ball(cx, y0 + 28, 3.6, 3.4, [C.wood[1], C.wood[2], C.wood[3], C.wood[4]], C.ink);
  cv.rect(cx - 3, y0 + 27, cx + 3, y0 + 27, C.stone[1]);
}

// ===== 천하제일 수학대회 =====
const STAGE_COLORS = ['#E0584B', '#4F8AD0', '#F2C23B', '#B577C9', '#5FB36A', '#F08A3C', '#E070A4'].map(rgb);

// 3×5 점 숫자 (무대 번호)
const DIGITS: Record<string, string[]> = {
  '1': [' # ', '## ', ' # ', ' # ', '###'],
  '2': ['## ', '  #', ' # ', '#  ', '###'],
  '3': ['## ', '  #', ' # ', '  #', '## '],
  '4': ['# #', '# #', '###', '  #', '  #'],
  '5': ['###', '#  ', '## ', '  #', '## '],
  '6': [' ##', '#  ', '###', '# #', '###'],
  '7': ['###', '  #', ' # ', ' # ', ' # '],
};
function digit(cv: Canvas, x: number, y: number, n: number, c: RGB, scale = 1) {
  DIGITS[String(n)]?.forEach((row, ry) => [...row].forEach((ch, rx) => ch === '#' && cv.rect(x + rx * scale, y + ry * scale, x + rx * scale + scale - 1, y + ry * scale + scale - 1, c)));
}

const shade = (c: RGB, f: number): RGB => [Math.min(255, Math.round(c[0] * f)), Math.min(255, Math.round(c[1] * f)), Math.min(255, Math.round(c[2] * f))];

// 무대 천막 (2×2칸): 줄무늬 원뿔 지붕, 깃발, 번호판, 어두운 입구와 상품 탁자
function booth(cv: Canvas, x0: number, y0: number, color: RGB, stage: number) {
  const dark = shade(color, 0.7);
  const light = shade(color, 1.18);
  cv.rect(x0 + 10, y0 + 60, x0 + 63, y0 + 63, C.shadow, 0.3);
  // 천막 벽: 세로 줄무늬
  for (let y = y0 + 22; y <= y0 + 59; y++)
    for (let x = x0 + 7; x <= x0 + 56; x++) {
      const stripe = Math.floor((x - x0 - 7) / 7) % 2;
      let c = stripe ? C.plaster[3] : color;
      if ((x - x0 - 7) % 7 === 6) c = stripe ? C.plaster[1] : dark;
      if (y > y0 + 55) c = shade(c, 0.85);
      cv.set(x, y, c);
    }
  cv.rect(x0 + 6, y0 + 22, x0 + 6, y0 + 59, C.ink);
  cv.rect(x0 + 57, y0 + 22, x0 + 57, y0 + 59, C.ink);
  cv.rect(x0 + 6, y0 + 59, x0 + 57, y0 + 59, C.ink);
  // 입구 (커튼을 묶어 올린 곳) + 상품 탁자
  for (let y = y0 + 34; y <= y0 + 58; y++) {
    const hw = 6 + (y - y0 - 34) * 0.35;
    for (let x = Math.round(x0 + 32 - hw); x <= x0 + 31 + hw; x++) cv.set(x, y, rgb('#3A2830'));
  }
  cv.rect(x0 + 24, y0 + 50, x0 + 39, y0 + 52, C.wood[3]);
  cv.rect(x0 + 24, y0 + 53, x0 + 39, y0 + 58, C.wood[1]);
  cv.ball(x0 + 31.5, y0 + 46, 3.5, 3.5, [C.goldDark, rgb('#E0B032'), C.gold, rgb('#FFF0A8')], C.ink); // 메달
  cv.rect(x0 + 30, y0 + 40, x0 + 33, y0 + 42, color);
  // 원뿔 지붕
  for (let y = y0 + 4; y <= y0 + 26; y++) {
    const t = (y - y0 - 4) / 22;
    const hw = 3 + t * 28.5;
    const bottomWave = y >= y0 + 23;
    for (let x = Math.round(x0 + 32 - hw); x <= x0 + 31 + hw; x++) {
      const local = Math.floor(((x - x0 - 32) / Math.max(1, hw)) * 4 + 4);
      if (bottomWave && ((x - x0) % 8 < 2 || y === y0 + 26)) continue;
      const edgePx = x === Math.round(x0 + 32 - hw) || x >= Math.floor(x0 + 31 + hw) || y === y0 + 4;
      let c = local % 2 ? C.plaster[3] : color;
      if (x < x0 + 26) c = local % 2 ? C.cream : light;
      if (x > x0 + 40) c = local % 2 ? C.plaster[1] : dark;
      cv.set(x, y, edgePx ? C.ink : c);
    }
  }
  for (let x = x0 + 1; x <= x0 + 62; x++) if ((x - x0) % 8 >= 2) cv.set(x, y0 + 26, C.ink);
  // 꼭대기 깃발과 번호판
  cv.rect(x0 + 31, y0 - 6, x0 + 32, y0 + 4, C.wood[1]);
  for (let k = 0; k < 7; k++) cv.rect(x0 + 33, y0 - 6 + Math.floor(k / 2), x0 + 33 + 7 - k, y0 - 6 + Math.floor(k / 2), color);
  cv.rect(x0 + 25, y0 + 13, x0 + 38, y0 + 22, C.ink);
  cv.rect(x0 + 26, y0 + 14, x0 + 37, y0 + 21, C.cream);
  digit(cv, x0 + 29, y0 + 14, stage, C.ink, 1);
  digit(cv, x0 + 30, y0 + 14, stage, C.ink, 1);
}

// 큰 무대 (6×2칸): 빨간 막, 금색 술, 별 현수막, 나무 단, 계단, 트로피, 조명
function grandStage(cv: Canvas, x0: number, y0: number, w: number, color: RGB, stage: number) {
  const right = x0 + w - 1;
  cv.rect(x0 + 6, y0 + 60, right, y0 + 63, C.shadow, 0.3);
  // 막 (주름)
  for (let y = y0 + 2; y <= y0 + 42; y++)
    for (let x = x0 + 4; x <= right - 4; x++) {
      const f = (x - x0) % 8;
      cv.set(x, y, f < 2 ? C.red[2] : f < 5 ? C.red[1] : C.red[0]);
    }
  // 위 장식 천 (금 술)
  cv.rect(x0 + 2, y0 + 1, right - 2, y0 + 9, C.red[0]);
  for (let x = x0 + 2; x <= right - 2; x++) {
    const sc = (x - x0) % 12;
    const drop = sc < 6 ? sc : 12 - sc;
    cv.rect(x, y0 + 9, x, y0 + 9 + Math.round(drop / 2), C.red[0]);
    cv.set(x, y0 + 10 + Math.round(drop / 2), C.gold);
  }
  cv.rect(x0 + 2, y0 + 1, right - 2, y0 + 1, C.gold);
  // 현수막: 크림 띠에 색 별
  cv.rect(x0 + 40, y0 + 3, right - 40, y0 + 8, C.cream);
  cv.rect(x0 + 40, y0 + 8, right - 40, y0 + 8, C.paper[0]);
  for (let x = x0 + 46, k = 0; x < right - 44; x += 10, k++) {
    const c = STAGE_COLORS[k % STAGE_COLORS.length];
    cv.set(x, y0 + 4, c);
    cv.rect(x - 1, y0 + 5, x + 1, y0 + 5, c);
    cv.set(x - 1, y0 + 6, c);
    cv.set(x + 1, y0 + 6, c);
  }
  // 조명 빛
  for (let y = y0 + 10; y <= y0 + 42; y++) {
    const spread = (y - y0 - 10) * 0.45;
    for (const cx of [x0 + 40, right - 40]) for (let x = Math.round(cx - spread); x <= cx + spread; x++) cv.set(x, y, C.gold, 0.12);
  }
  // 트로피
  const tx = x0 + Math.round(w / 2);
  cv.ball(tx, y0 + 24, 7, 6, [C.goldDark, rgb('#E0B032'), C.gold, rgb('#FFF0A8')], C.ink);
  cv.rect(tx - 2, y0 + 29, tx + 1, y0 + 33, C.goldDark);
  cv.rect(tx - 5, y0 + 34, tx + 4, y0 + 37, C.wood[1]);
  cv.rect(tx - 5, y0 + 34, tx + 4, y0 + 34, C.wood[3]);
  digit(cv, tx - 1, y0 + 21, stage, C.red[0]);
  // 무대 단
  cv.rect(x0 + 2, y0 + 42, right - 2, y0 + 44, C.wood[4]);
  cv.rect(x0 + 2, y0 + 45, right - 2, y0 + 59, C.wood[2]);
  for (let x = x0 + 2; x <= right - 2; x += 16) cv.rect(x, y0 + 45, x + 1, y0 + 59, C.wood[1]);
  for (let y = y0 + 49; y <= y0 + 59; y += 5) cv.rect(x0 + 2, y, right - 2, y, C.wood[1]);
  cv.rect(x0 + 2, y0 + 59, right - 2, y0 + 59, C.ink);
  cv.rect(x0 + 1, y0 + 42, x0 + 1, y0 + 59, C.ink);
  cv.rect(right - 1, y0 + 42, right - 1, y0 + 59, C.ink);
  // 앞 장식 깃발 줄
  for (let x = x0 + 4, k = 0; x < right - 8; x += 8, k++) {
    const c = STAGE_COLORS[k % STAGE_COLORS.length];
    for (let d = 0; d < 4; d++) cv.rect(x + d, y0 + 45 + d, x + 6 - d, y0 + 45 + d, c);
  }
  // 계단 (문 앞 쪽)
  const sx = x0 + 66;
  for (let k = 0; k < 3; k++) {
    cv.rect(sx + k * 2, y0 + 52 + k * 4, sx + 28 - k * 2, y0 + 55 + k * 4, C.wood[3 - (k % 2)]);
    cv.rect(sx + k * 2, y0 + 52 + k * 4, sx + 28 - k * 2, y0 + 52 + k * 4, C.wood[4]);
  }
  void color;
}

// 응원석: 나무 상자와 작은 깃발 (친구는 그 위에 따로 그린다)
function cheerBox(cv: Canvas, x0: number, y0: number, color: RGB) {
  cv.rect(x0 + 6, y0 + 29, x0 + 29, y0 + 31, C.shadow, 0.3);
  cv.rect(x0 + 5, y0 + 19, x0 + 26, y0 + 29, C.wood[2]);
  cv.rect(x0 + 5, y0 + 19, x0 + 26, y0 + 20, C.wood[4]);
  cv.rect(x0 + 5, y0 + 24, x0 + 26, y0 + 24, C.wood[1]);
  cv.rect(x0 + 4, y0 + 19, x0 + 4, y0 + 29, C.ink);
  cv.rect(x0 + 27, y0 + 19, x0 + 27, y0 + 29, C.ink);
  cv.rect(x0 + 4, y0 + 30, x0 + 27, y0 + 30, C.ink);
  cv.rect(x0 + 28, y0 + 6, x0 + 28, y0 + 29, C.wood[1]);
  for (let k = 0; k < 6; k++) cv.rect(x0 + 29, y0 + 6 + k, x0 + 29 + 6 - k, y0 + 6 + k, color);
}

// 깃발 줄: 처지는 줄을 따라 삼각 깃발
function bunting(cv: Canvas, xa: number, xb: number, y: number, sag: number, seed: number) {
  for (let x = xa; x <= xb; x++) {
    const t = (x - xa) / (xb - xa);
    const yy = Math.round(y + Math.sin(t * Math.PI) * sag);
    cv.set(x, yy, C.ink);
    if ((x - xa) % 9 === 0 && x + 6 <= xb) {
      const c = STAGE_COLORS[(Math.floor((x - xa) / 9) + seed) % STAGE_COLORS.length];
      for (let d = 0; d < 5; d++) cv.rect(x + d, yy + 1 + d, x + 6 - d, yy + 1 + d, c);
      cv.set(x + 3, yy + 6, shade(c, 0.7));
    }
  }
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
        if (edgeRow && h % 3 === 0) items.push({ y: y0 + 27, draw: () => fence(cv, x0, y0) });
        else if (h % 4 === 1) items.push({ y: y0 + 28, draw: () => bush(cv, x0, y0, pal, h) });
        else items.push({ y: y0 + 29, draw: () => fruitTree(cv, x0, y0, pal, h) });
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
    else if (p.kind === 'booth') {
      const color = STAGE_COLORS[(p.stage - 1) % STAGE_COLORS.length];
      if (p.rect.w > 2) items.push({ y: bottom, draw: () => grandStage(cv, x0, y0, p.rect.w * TILE, color, p.stage) });
      else items.push({ y: bottom, draw: () => booth(cv, x0, y0, color, p.stage) });
    } else {
      const isLocked = locked(p);
      items.push({ y: bottom, draw: () => gate(cv, x0, y0, isLocked) });
    }
  }
  for (const d of map.decor) {
    const x0 = d.rect.c * TILE;
    const y0 = d.rect.r * TILE;
    items.push({ y: (d.rect.r + d.rect.h) * TILE, draw: () => (d.kind === 'well' ? well(cv, x0, y0) : garden(cv, x0, y0, pal, hash(d.rect.c, d.rect.r, 400))) });
  }
  map.cheer.forEach((t, i) => items.push({ y: (t.r + 1) * TILE, draw: () => cheerBox(cv, t.c * TILE, t.r * TILE, STAGE_COLORS[i % STAGE_COLORS.length]) }));
  items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
  // 수학대회: 광장 위 깃발 줄
  if (map.region === 'festival') {
    bunting(cv, TILE, WIDTH - TILE, TILE * 2 + 4, 10, 0);
    bunting(cv, 0, WIDTH - 1, TILE * 8 + 26, 8, 3);
  }
  return cv.data;
}
