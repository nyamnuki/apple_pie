// 도트(픽셀) 그림을 점 하나하나 그리는 도구 (마을 사이 큰 지도·마을 배너·상대 캐릭터).
// 옛날 도트 RPG 느낌의 새 그림 (다른 게임의 그림을 따라 그리지 않음). 그림 파일 없이 코드로 그린다.

// 칸마다 정해진 무늬 (무작위처럼 보이지만 늘 같은 자리)
export const hash = (a: number, b: number, salt = 0) => {
  let h = (a * 374761393 + b * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 1000;
};

export const TILE = 32; // 한 칸 = 32 점

export type RGB = readonly [number, number, number];
export const rgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};


// 지역마다 바뀌는 색 (어두운 → 밝은 순)
export interface Palette {
  grass: RGB[]; // 5단계
  dirt: RGB[]; // 흙길 4단계
  leaf: RGB[]; // 나뭇잎 5단계
  fruit: RGB[]; // 열매·꽃 (어두운, 보통, 밝은)
  bush: RGB[]; // 꽃 덤불 4단계
}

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


// ===== 점 찍는 판 =====
export class Canvas {
  data: Uint8ClampedArray;
  // 큰 지도는 그림자를 한 장의 그림자 판에 모아 땅에 한 번에 칠한다 (겹쳐도 진해지지 않게).
  // 이 값이 true 면 물건이 스스로 그리는 옅은 그림자(C.shadow 반투명)는 건너뛴다.
  skipShadow = false;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  set(x: number, y: number, c: RGB, a = 1) {
    if (this.skipShadow && c === C.shadow && a < 1) return;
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

export const rnd = (x: number, y: number, s = 0) => hash(x, y, s) / 1000;

// 부드러운 무늬 (격자 점 사이를 이어 붙인 값)
export function smooth(x: number, y: number, cell: number, salt: number) {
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


export function pebbles(cv: Canvas, x: number, y: number, seed: number) {
  const n = 2 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const px = x + (hash(seed, k, 1) % 9) - 4;
    const py = y + (hash(seed, k, 2) % 7) - 3;
    const s = 1 + (hash(seed, k, 3) % 3);
    cv.ellipse(px + 1, py + s * 0.7 + 1, s + 0.6, s * 0.5 + 0.6, C.shadow, 0.3);
    cv.ball(px, py, s + 0.5, s * 0.75 + 0.4, [C.stone[1], C.stone[2], C.stone[3], C.stone[4]], s > 1 ? C.stone[0] : null);
  }
}

export function tuft(cv: Canvas, x: number, y: number, pal: Palette) {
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

export function flowerClump(cv: Canvas, x: number, y: number, col: RGB, pal: Palette) {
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

export function fern(cv: Canvas, x: number, y: number, pal: Palette) {
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      cv.set(x + dir * k, y - Math.round(k * 0.6), pal.grass[0]);
      if (k % 2 === 0) cv.set(x + dir * k, y - Math.round(k * 0.6) - 1, pal.grass[3]);
    }
  }
  for (let k = 0; k < 7; k++) cv.set(x, y - k, k % 2 ? pal.grass[4] : pal.grass[1]);
}

export function mushroom(cv: Canvas, x: number, y: number) {
  cv.rect(x, y, x + 1, y + 2, C.cream);
  cv.ball(x + 0.5, y - 0.5, 3, 2, [C.red[0], C.red[1], C.red[2], C.red[3]]);
  cv.set(x - 1, y - 1, C.cream);
  cv.set(x + 2, y - 2, C.cream);
}

export function rock(cv: Canvas, x: number, y: number) {
  cv.ellipse(x + 2, y + 4, 6, 2, C.shadow, 0.3);
  cv.ball(x, y, 5.5, 4, [C.stone[1], C.stone[2], C.stone[3], C.stone[4]], C.stone[0]);
  cv.set(x - 1, y + 1, C.stone[1]);
  cv.set(x + 2, y - 1, rgb('#6E9A4A'));
  cv.set(x + 3, y - 1, rgb('#6E9A4A'));
}

// ===== 잎 뭉치 덩어리: 작은 뭉치 여러 개가 겹쳐 하나의 수관을 이룬다 =====
export interface Clump {
  x: number;
  y: number;
  r: number;
}
export function canopy(cv: Canvas, clumps: Clump[], shades: RGB[], seed: number) {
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

export function clumpsAround(cx: number, cy: number, R: number, seed: number): Clump[] {
  const out: Clump[] = [{ x: cx, y: cy, r: R * 0.62 }];
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd(seed, k, 1) * 0.6;
    out.push({ x: cx + Math.cos(a) * R * 0.48, y: cy + Math.sin(a) * R * 0.42, r: R * (0.42 + rnd(seed, k, 2) * 0.12) });
  }
  return out;
}

export function fruitTree(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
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

export function bush(cv: Canvas, x0: number, y0: number, pal: Palette, seed: number) {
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

export function fence(cv: Canvas, x0: number, y0: number) {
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

export function gate(cv: Canvas, x0: number, y0: number, locked: boolean) {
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


export const STAGE_COLORS = ['#E0584B', '#4F8AD0', '#F2C23B', '#B577C9', '#5FB36A', '#F08A3C', '#E070A4'].map(rgb);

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
export function digit(cv: Canvas, x: number, y: number, n: number, c: RGB, scale = 1) {
  DIGITS[String(n)]?.forEach((row, ry) => [...row].forEach((ch, rx) => ch === '#' && cv.rect(x + rx * scale, y + ry * scale, x + rx * scale + scale - 1, y + ry * scale + scale - 1, c)));
}

export const shade = (c: RGB, f: number): RGB => [Math.min(255, Math.round(c[0] * f)), Math.min(255, Math.round(c[1] * f)), Math.min(255, Math.round(c[2] * f))];