import type { ReactElement } from 'react';
import type { RegionId } from '../../types/resources';
import { COLS, ROWS, type Place, type VillageMap } from './layout';
import { hash, pixels, type Palette } from './pixel';

// 걸어 다니는 마을 그림: 옛날 도트 RPG 마을 느낌의 픽셀 그림 (코드로 그림, 새 그림 파일 없음).
// 한 칸 = 16 픽셀. 색은 셈셈마을 파스텔 팔레트에 짙은 갈색 테두리 (docs/ART_BIBLE.md '마을 탐험 화면' 예외).

export const PX = 16; // 한 칸의 픽셀 수
const OUTLINE = '#5B4636';

interface Tint {
  grass: string;
  grassDot: string;
  leafLight: string;
  leaf: string;
  leafDark: string;
  shell: string; // 화면 바탕 (Tailwind 그라데이션)
}

export const GROUND_TINT: Record<RegionId, Tint> = {
  acornVillage: { grass: '#BFD99A', grassDot: '#A3C47E', leafLight: '#A9D08A', leaf: '#7FAE6A', leafDark: '#5E8C52', shell: 'from-moss/70 via-cream to-moss' },
  moonlightForest: { grass: '#A9B4D2', grassDot: '#929DC0', leafLight: '#93A6CF', leaf: '#6F80AD', leafDark: '#55628E', shell: 'from-lavender/80 via-mist/60 to-lavender' },
  crystalCave: { grass: '#BCD3DE', grassDot: '#A3BFCD', leafLight: '#B5D3E0', leaf: '#86AFC2', leafDark: '#678FA3', shell: 'from-mist/80 via-cream to-mist' },
  sunnyMeadow: { grass: '#E3DC98', grassDot: '#CFC67C', leafLight: '#BCD58A', leaf: '#94B266', leafDark: '#73914C', shell: 'from-apricot/60 via-cream to-moss' },
  windyHill: { grass: '#CBE3B0', grassDot: '#B2CF95', leafLight: '#B5D7A0', leaf: '#8DB57A', leafDark: '#6C935D', shell: 'from-petal/50 via-cream to-moss' },
  rainbowLake: { grass: '#BEE0CF', grassDot: '#A3CDB8', leafLight: '#A6D4BE', leaf: '#78AF96', leafDark: '#5A8E77', shell: 'from-mist/70 via-cream to-sage/60' },
  appleOrchard: { grass: '#C9DE98', grassDot: '#B0C97D', leafLight: '#AACD7E', leaf: '#82A95C', leafDark: '#628946', shell: 'from-sage/60 via-cream to-moss' },
};

// ===== 작은 그림판 (글자 칸) =====
class Grid {
  cells: string[][];
  constructor(
    public w: number,
    public h: number,
  ) {
    this.cells = Array.from({ length: h }, () => Array(w).fill(' '));
  }
  set(x: number, y: number, ch: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y][x] = ch;
  }
  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.cells[y][x] : ' ';
  }
  fill(x0: number, y0: number, x1: number, y1: number, ch: string) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, ch);
  }
  // 칠한 곳 가장자리에 테두리 (투명과 닿는 칸)
  outline(ch = 'o') {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        if (c === ' ' || c === ch || c === 's') continue;
        if ([this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)].some((n) => n === ' ' || n === 's')) edge.push([x, y]);
      }
    edge.forEach(([x, y]) => this.set(x, y, ch));
  }
  rows() {
    return this.cells.map((r) => r.join(''));
  }
}

// ===== 나무 (16×16) =====
function treeRows(): string[] {
  const g = new Grid(16, 16);
  g.fill(4, 15, 11, 15, 's'); // 그림자
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 8;
      const dy = y + 0.5 - 6.5;
      if (dx * dx + dy * dy <= 6.6 * 6.6) g.set(x, y, dx + dy < -4 ? 'L' : dx + dy > 4 ? 'D' : 'M');
    }
  g.fill(7, 12, 8, 14, 't');
  g.outline();
  g.set(5, 3, 'h');
  g.set(6, 3, 'h');
  g.set(5, 4, 'h');
  return g.rows();
}
const TREE = treeRows();

// ===== 배움터 (32×32): 계단 모양 지붕, 크림 벽, 초록 문, 창 두 개 =====
function hallRows(): string[] {
  const g = new Grid(32, 32);
  g.fill(3, 30, 28, 31, 's');
  for (let y = 2; y <= 13; y++) {
    const half = Math.min(14, 2 + Math.round((y - 2) * 1.15));
    g.fill(16 - half, y, 15 + half, y, y % 3 === 0 ? 'r' : 'R');
  }
  g.fill(4, 14, 27, 29, 'w');
  g.fill(13, 20, 18, 29, 'd');
  g.set(17, 25, 'k');
  g.fill(6, 17, 9, 20, 'b');
  g.fill(22, 17, 25, 20, 'b');
  g.set(6, 17, 'B');
  g.set(22, 17, 'B');
  g.outline();
  g.fill(1, 14, 30, 14, 'o'); // 처마 선
  g.fill(4, 15, 27, 15, 'W'); // 처마 그림자
  return g.rows();
}
const HALL = hallRows();
const ROOF_COLORS = ['#E0796B', '#B9855A', '#8FA9C7', '#C99AC4', '#E8B067'];

// ===== 간식가게 (32×32): 줄무늬 차양과 진열대 =====
function shopRows(): string[] {
  const g = new Grid(32, 32);
  g.fill(3, 30, 28, 31, 's');
  g.fill(4, 13, 27, 29, 'w');
  for (let y = 5; y <= 12; y++) for (let x = 2; x <= 29; x++) g.set(x, y, Math.floor((x - 2) / 4) % 2 ? 'c' : 'p');
  for (let x = 2; x <= 29; x++) if ((x - 2) % 4 === 1 || (x - 2) % 4 === 2) g.set(x, 13, Math.floor((x - 2) / 4) % 2 ? 'c' : 'p'); // 물결 끝
  g.fill(5, 21, 26, 23, 'T'); // 진열대
  [
    [7, 'a'],
    [14, 'k'],
    [21, 'u'],
  ].forEach(([x, ch]) => g.fill(x as number, 17, (x as number) + 3, 20, ch as string));
  g.outline();
  return g.rows();
}
const SHOP = shopRows();

// ===== 출구 문 (32×16): 기둥 둘과 가로대 =====
function gateRows(locked: boolean): string[] {
  const g = new Grid(32, 16);
  g.fill(3, 3, 5, 15, 'P');
  g.fill(26, 3, 28, 15, 'P');
  g.fill(1, 1, 30, 3, 'T');
  if (locked) for (let x = 6; x <= 25; x++) if (x % 3) g.set(x, 9, 'y');
  g.outline();
  return g.rows();
}
const GATE_OPEN = gateRows(false);
const GATE_LOCKED = gateRows(true);

// ===== 꽃밭·우물 (32×32) =====
function flowerRows(): string[] {
  const g = new Grid(32, 32);
  g.fill(3, 5, 28, 28, 'G');
  [
    [8, 10, 'p'],
    [18, 9, 'a'],
    [24, 15, 'l'],
    [11, 19, 'y'],
    [20, 22, 'p'],
    [6, 25, 'l'],
  ].forEach(([x, y, ch]) => {
    const cx = x as number;
    const cy = y as number;
    g.set(cx, cy - 1, ch as string);
    g.set(cx - 1, cy, ch as string);
    g.set(cx + 1, cy, ch as string);
    g.set(cx, cy + 1, ch as string);
    g.set(cx, cy, 'y');
  });
  g.outline('O');
  return g.rows();
}
const FLOWERS = flowerRows();

function wellRows(): string[] {
  const g = new Grid(32, 32);
  g.fill(5, 29, 26, 31, 's');
  g.fill(6, 18, 25, 28, 'S');
  for (let x = 6; x <= 25; x += 4) g.fill(x, 22, x, 22, 'O');
  g.fill(8, 16, 23, 19, 'b');
  g.fill(7, 6, 8, 17, 'P');
  g.fill(23, 6, 24, 17, 'P');
  for (let y = 2; y <= 7; y++) g.fill(16 - (y + 6), y, 15 + (y + 6), y, 'R');
  g.outline();
  return g.rows();
}
const WELL = wellRows();

const BASE: Palette = {
  o: OUTLINE,
  O: '#8C847A',
  s: 'rgba(91,70,54,0.18)',
  w: '#FBF1DF',
  W: '#E8D6B8',
  d: '#A8C3A0',
  k: '#F2CF5B',
  b: '#C8DFE8',
  B: '#FFFFFF',
  c: '#FBF1DF',
  p: '#F3C6D2',
  a: '#E0796B',
  u: '#7D8BC0',
  T: '#B9855A',
  P: '#8C6B52',
  y: '#F2CF5B',
  l: '#D9D0EC',
  S: '#B7B1A8',
  R: '#B9855A',
  t: '#8C6B52',
  h: '#FFFFFF',
};

// 땅: 풀밭 무늬, 길(가장자리 선과 조약돌), 나무, 연못, 꽃밭·우물
export function VillageGround({ map, region }: { map: VillageMap; region: RegionId }) {
  const tint = GROUND_TINT[region];
  const palette: Palette = { ...BASE, L: tint.leafLight, M: tint.leaf, D: tint.leafDark, G: tint.grassDot };
  const out: ReactElement[] = [];
  const isPath = (c: number, r: number) => (map.ground[r]?.[c] ?? '.') === '#';
  map.ground.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      const x = c * PX;
      const y = r * PX;
      if (ch === '#') {
        out.push(<rect key={`p${c}-${r}`} x={x} y={y} width={PX} height={PX} fill="#E9CFA2" />);
        // 풀과 닿는 쪽에 짙은 한 줄
        if (!isPath(c, r - 1)) out.push(<rect key={`pt${c}-${r}`} x={x} y={y} width={PX} height={1} fill="#C9A878" />);
        if (!isPath(c, r + 1)) out.push(<rect key={`pb${c}-${r}`} x={x} y={y + PX - 1} width={PX} height={1} fill="#C9A878" />);
        if (!isPath(c - 1, r)) out.push(<rect key={`pl${c}-${r}`} x={x} y={y} width={1} height={PX} fill="#C9A878" />);
        if (!isPath(c + 1, r)) out.push(<rect key={`pr${c}-${r}`} x={x + PX - 1} y={y} width={1} height={PX} fill="#C9A878" />);
        const h = hash(c, r);
        if (h % 3 === 0) out.push(<rect key={`ps${c}-${r}`} x={x + 3 + (h % 9)} y={y + 4 + (h % 7)} width={2} height={1} fill="#C9B08A" />);
        if (h % 5 === 0) out.push(<rect key={`ps2${c}-${r}`} x={x + 2 + (h % 5)} y={y + 11} width={1} height={1} fill="#C9B08A" />);
      } else {
        // 풀밭 점과 풀 한 포기
        const h = hash(c, r, 7);
        out.push(<rect key={`g1${c}-${r}`} x={x + (h % 13) + 1} y={y + ((h >> 2) % 12) + 2} width={1} height={1} fill={tint.grassDot} />);
        out.push(<rect key={`g2${c}-${r}`} x={x + ((h >> 3) % 12) + 2} y={y + ((h >> 1) % 11) + 3} width={1} height={1} fill={tint.grassDot} />);
        if (h % 4 === 0 && ch === '.') {
          out.push(...pixels(['o o', ' o '], { o: tint.leafDark }, x + 6, y + 9, `tuft${c}-${r}`));
        }
      }
      if (ch === '~') {
        const water = new Grid(16, 16);
        for (let yy = 1; yy < 15; yy++)
          for (let xx = 0; xx < 16; xx++) {
            const dx = (xx + 0.5 - 8) / 7.6;
            const dy = (yy + 0.5 - 8) / 6.4;
            if (dx * dx + dy * dy <= 1) water.set(xx, yy, 'q');
          }
        water.outline('Q');
        water.fill(5, 6, 7, 6, 'h');
        water.fill(9, 9, 10, 9, 'h');
        out.push(...pixels(water.rows(), { q: '#B7D6E6', Q: '#7FA9C0', h: '#E4F1F6' }, x, y, `w${c}-${r}`));
      }
      if (ch === 'T') out.push(...pixels(TREE, palette, x, y, `t${c}-${r}`));
    }),
  );
  map.decor.forEach((d, i) => out.push(...pixels(d.kind === 'flowers' ? FLOWERS : WELL, palette, d.rect.c * PX, d.rect.r * PX, `d${i}`)));
  return (
    <svg viewBox={`0 0 ${COLS * PX} ${ROWS * PX}`} className="absolute inset-0 h-full w-full" shapeRendering="crispEdges" aria-hidden="true">
      <rect width={COLS * PX} height={ROWS * PX} fill={tint.grass} />
      {out}
    </svg>
  );
}

// 장소 그림 (버튼 안). 버튼이 장소보다 조금 클 수 있어 가운데 맞춤
export function PlaceArt({ place, locked, index }: { place: Place; locked: boolean; index: number }) {
  const exit = place.kind === 'exitNorth' || place.kind === 'exitSouth';
  const rows = place.kind === 'hall' ? HALL : place.kind === 'shop' ? SHOP : locked ? GATE_LOCKED : GATE_OPEN;
  const palette: Palette = { ...BASE, R: ROOF_COLORS[index % ROOF_COLORS.length], r: shade(ROOF_COLORS[index % ROOF_COLORS.length]) };
  return (
    <svg viewBox={exit ? '0 0 32 16' : '0 0 32 32'} className="pointer-events-none absolute inset-0 h-full w-full" shapeRendering="crispEdges" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {pixels(rows, palette, 0, 0, place.id)}
    </svg>
  );
}

// 지붕 줄무늬용으로 조금 어둡게
function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.82));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

// ===== 도트 루루 (12×16): 아래·위·옆, 걸음 두 동작 =====
export type Facing = 'down' | 'up' | 'left' | 'right';
const LULU_PALETTE: Palette = { o: OUTLINE, w: '#FBF1DF', p: '#F3C6D2', g: '#A8C3A0', G: '#7FA376', e: '#3B2E25', f: '#E99AB0', b: '#B9855A', s: 'rgba(91,70,54,0.2)' };
const HEAD_DOWN = ['  oo    oo  ', ' owpo  opwo ', ' owpo  opwo ', ' owwo fowwo ', ' oowwwwwwoo ', 'owwwwwwwwwwo', 'owwewwwwewwo', 'owpwwoowwpwo', ' owwwwwwwwo '];
const HEAD_UP = ['  oo    oo  ', ' owwo  owwo ', ' owwo  owwo ', ' owwo fowwo ', ' oowwwwwwoo ', 'owwwwwwwwwwo', 'owwwwwwwwwwo', 'owwwwwwwwwwo', ' owwwwwwwwo '];
const HEAD_SIDE = ['    oo oo   ', '   opwoowo  ', '   opwoowo  ', '   owwoowof ', '  oowwwwwwo ', ' owwwwwwwwwo', ' owwwwwwwewo', ' owwwwwwwwpo', '  owwwwwwwo '];
const BODY = [' oggggggggo ', 'oggGgbbgGggo', 'oggggggggggo', ' oggggggggo '];
const BODY_UP = [' oggggggggo ', 'oggGggggGggo', 'oggggggggggo', ' oggggggggo '];
const FEET = [
  ['  owo  owo  ', '  oo    oo  ', '  ssssssss  '],
  ['   owo owo  ', '   oo   oo  ', '  ssssssss  '],
];

export function luluRows(facing: Facing, step: 0 | 1): string[] {
  const head = facing === 'down' ? HEAD_DOWN : facing === 'up' ? HEAD_UP : HEAD_SIDE;
  const body = facing === 'up' ? BODY_UP : BODY;
  const rows = [...head, ...body, ...FEET[step]];
  return facing === 'left' ? rows.map((r) => [...r].reverse().join('')) : rows;
}

export function PixelLulu({ facing, step, height }: { facing: Facing; step: 0 | 1; height: number }) {
  const rows = luluRows(facing, step);
  return (
    <svg viewBox={`0 0 12 ${rows.length}`} width={(height * 12) / rows.length} height={height} shapeRendering="crispEdges" aria-hidden="true">
      {pixels(rows, LULU_PALETTE, 0, 0, 'lulu')}
    </svg>
  );
}
