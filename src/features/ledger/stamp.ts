import { LESSONS } from '../../data/math/lessons';
import { RESOURCES } from '../../data/resources/resources';
import { bundleEntries } from '../../utils/bundles';
import type { LessonId } from '../../types/math';
import type { RegionId, ResourceBundle, ResourceId } from '../../types/resources';

// ===== 상자 도장 =====
// 도장은 글자 해시가 아니라, 아이가 눈으로 따라갈 수 있는 작은 그림이다.
// 앞 도장의 구슬 4개를 그대로 가져온 뒤, 이 상자의 재료 색을 그 위에 찍는다.
// 그래서 앞 상자를 조용히 바꾸면 그 뒤 도장 그림이 더 이상 맞지 않는다.
// 돈·코인·거래와는 관계없다. 이 기기 안의 기록 그림일 뿐이다.

export const STAMP_LEN = 4;

// 그림 규칙의 색. 번호는 도장 글자에 그대로 남는다 (0~7).
export const STAMP_COLORS = ['#FFF5DF', '#A8C3A0', '#B9855A', '#F3C6D2', '#F5D0AD', '#C8DFE8', '#D9D0EC', '#E0796B'] as const;

// D 동그라미 · L 잎 · A 도토리 · R 별 · P 물방울 · Q 네모
export const STAMP_SHAPES = ['D', 'L', 'A', 'R', 'P', 'Q'] as const;
export type StampShape = (typeof STAMP_SHAPES)[number];

export interface StampBead {
  color: number;
  shape: StampShape;
}

// 사슬의 시작 도장: 세이지색 잎 네 장. 보물 상자가 아니라, 첫 상자가 들고 오는 그림이다.
export const GENESIS_STAMP = '1L1L1L1L';

// 이상한 저장 파일만 막는다. 있는 상자는 지우지 않는다 (사슬의 앞쪽을 남긴다).
export const LEDGER_KEPT = 20000;

const STAMP_RE = /^([0-7][DLARPQ]){4}$/;

export const isStamp = (value: string) => STAMP_RE.test(value);

export function parseStamp(value: string): StampBead[] | null {
  if (!isStamp(value)) return null;
  const beads: StampBead[] = [];
  for (let i = 0; i < STAMP_LEN; i++) beads.push({ color: Number(value[i * 2]), shape: value[i * 2 + 1] as StampShape });
  return beads;
}

export function formatStamp(beads: readonly StampBead[]): string {
  return beads.map((b) => `${b.color}${b.shape}`).join('');
}

// 재료마다 아이가 그 재료로 알아볼 색·모양. 도장에 그 색이 찍힌다.
const MATERIAL_BEAD: Record<ResourceId, StampBead> = {
  acorn: { color: 2, shape: 'A' },
  apple: { color: 7, shape: 'D' },
  goldenAcorn: { color: 4, shape: 'R' },
  glowBranch: { color: 6, shape: 'L' },
  moonDew: { color: 5, shape: 'P' },
  crystal: { color: 5, shape: 'R' },
  mithril: { color: 6, shape: 'Q' },
  sunflowerSeed: { color: 4, shape: 'D' },
  honey: { color: 4, shape: 'P' },
  feather: { color: 3, shape: 'L' },
  cloudCotton: { color: 6, shape: 'D' },
  lilyPad: { color: 1, shape: 'L' },
  pearl: { color: 5, shape: 'D' },
  basket: { color: 2, shape: 'Q' },
  pie: { color: 7, shape: 'Q' },
};

const REGION_COLOR: Record<RegionId, number> = {
  acornVillage: 2,
  moonlightForest: 6,
  crystalCave: 5,
  sunnyMeadow: 4,
  windyHill: 3,
  rainbowLake: 1,
  appleOrchard: 7,
};

const KNOWN_RESOURCES = new Set<string>(RESOURCES.map((r) => r.id));

export interface StampParts {
  index: number;
  date: string;
  lessonId: string;
  materials: ResourceBundle;
}

// 재료 묶음을 id 순으로 고정한다 (저장 순서와 상관없이 같은 도장).
export function canonicalMaterials(bundle: ResourceBundle): ResourceBundle {
  const out: ResourceBundle = {};
  for (const [id, n] of bundleEntries(bundle).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (KNOWN_RESOURCES.has(id)) out[id] = n;
  }
  return out;
}

function shapeAt(n: number): StampShape {
  return STAMP_SHAPES[((n % STAMP_SHAPES.length) + STAMP_SHAPES.length) % STAMP_SHAPES.length];
}

// 이 상자가 도장 위에 찍는 구슬. 날짜·놀이 마을 색을 먼저 찍고, 재료를 마지막에 찍는다.
// 그래서 받은 재료의 색이 다른 찍기에 덮이지 않고 그림에 남는다.
function paintsFor(parts: StampParts): StampBead[] {
  const paints: StampBead[] = [];
  const [y, m, d] = parts.date.split('-').map((x) => Number(x) || 0);
  paints.push({ color: (m + (y % 5)) % STAMP_COLORS.length, shape: shapeAt(d) });
  const lesson = LESSONS.find((l) => l.id === parts.lessonId);
  let lessonN = 0;
  for (const ch of parts.lessonId) lessonN += ch.charCodeAt(0);
  paints.push({ color: lesson ? REGION_COLOR[lesson.region] : 1, shape: shapeAt(lessonN) });
  for (const [id, n] of bundleEntries(canonicalMaterials(parts.materials))) {
    const bead = MATERIAL_BEAD[id];
    const times = Math.min(4, Math.max(0, Math.floor(n)));
    for (let i = 0; i < times; i++) paints.push(bead);
  }
  return paints;
}

// 앞 도장 그림 + 이 상자 내용 → 새 도장 그림. 항상 구슬 4개.
export function stampOf(prevStamp: string, parts: StampParts): string {
  const prev = parseStamp(prevStamp) ?? parseStamp(GENESIS_STAMP)!;
  const beads = prev.map((b) => ({ ...b }));
  // 시작 자리는 앞 그림 전체에서 나온다. 구슬 하나만 달라도 찍히는 자리가 바뀐다.
  let cursor = parts.index;
  prev.forEach((b, i) => {
    cursor += b.color * 5 + STAMP_SHAPES.indexOf(b.shape) * 3 + i + 1;
  });
  for (const paint of paintsFor(parts)) {
    cursor += STAMP_SHAPES.indexOf(paint.shape) + paint.color + 1;
    const at = ((cursor % STAMP_LEN) + STAMP_LEN) % STAMP_LEN;
    const old = beads[at];
    beads[at] = {
      color: paint.color, // 새로 찍힌 자리는 그 재료(또는 마을·날짜)의 색이다
      shape: shapeAt(STAMP_SHAPES.indexOf(old.shape) + STAMP_SHAPES.indexOf(paint.shape) + 1),
    };
  }
  return formatStamp(beads);
}

// 끝낸 놀이 하나 = 보물 상자 하나. 사슬 맨 끝에 이어 붙인다.
export interface LedgerBlock {
  index: number; // 상자 번호 (첫 상자 = 1)
  date: string; // 기기 날짜 '2026-10-26'
  lessonId: LessonId;
  materials: ResourceBundle; // 그 판에 실제로 받은 재료 (처음 보너스 포함)
  prevStamp: string; // 앞 상자의 도장 (첫 상자는 시작 도장)
  stamp: string; // 이 상자의 도장
}

export function nextLedgerBlock(
  ledger: readonly LedgerBlock[],
  input: { date: string; lessonId: LessonId; materials: ResourceBundle },
): LedgerBlock {
  const index = ledger.length + 1;
  const prevStamp = ledger.length > 0 ? ledger[ledger.length - 1].stamp : GENESIS_STAMP;
  const materials = canonicalMaterials(input.materials);
  const stamp = stampOf(prevStamp, { index, date: input.date, lessonId: input.lessonId, materials });
  return { index, date: input.date, lessonId: input.lessonId, materials, prevStamp, stamp };
}

// 사슬을 시작 도장부터 다시 그려, 맞지 않는 상자의 자리(1부터)를 돌려준다.
// 앞 상자를 바꾸면 그 상자부터 뒤까지 모두 어긋난다 (뒤 도장은 '있어야 할 그림'과 비교한다).
// 도장이 맞는 빈 사슬은 빈 목록. 상자를 지우거나 벌점을 주지는 않는다.
export function verifyLedger(blocks: readonly LedgerBlock[]): number[] {
  const bad: number[] = [];
  let prev = GENESIS_STAMP;
  blocks.forEach((block, i) => {
    const position = i + 1;
    const expected = stampOf(prev, { index: block.index, date: block.date, lessonId: block.lessonId, materials: block.materials });
    if (block.index !== position || block.prevStamp !== prev || block.stamp !== expected) bad.push(position);
    prev = expected;
  });
  return bad;
}
