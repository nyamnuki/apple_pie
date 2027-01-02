import { answerOf } from './answers';
import type { Level } from '../../data/math/sceneRules';
import { MATH_ITEMS } from '../../data/math/items';
import type { MathAnswer, MathItemId, MathLesson, MathScene, MeasureThing, ShapeId, ShapeSpec } from '../../types/math';

// ===== 다시 할 때마다 바뀌는 문제 =====
// 보통 단계에서 처음 하는 판(play 0)은 lessons.ts 에 적힌 그대로 (선생님이 고른 첫 경험).
// 다시 하면 '예상하기'와 '해 보기' 장면이 바뀌어 답을 외울 수 없게 한다.
// - 수만이 아니라 물건(lesson.pools 에서, 문장에 어울리는 것만), 비교의 많은 쪽, 찾는 도형, 재는 물건,
//   줄 선 동물의 순서, 규칙의 물건도 바뀐다
// - 정확히 같은 문제(장면 전체가 같은 것)는 그 놀이에서 나올 수 있는 문제를 한 번씩 다 낼 때까지 다시 나오지 않는다
// - 같은 판 번호면 언제나 같은 문제 (판 번호 + 놀이 id + 단계로 정해지는 난수)
// - 가르치는 점은 그대로: 비교의 '똑같다'는 계속 똑같게, 더하기는 십의 자리를 넘게, 빼기는 십의 자리 아래로 내려가게
// - 살펴보기·만져 보기(가르치는 장면)는 바꾸지 않는다 (문장이 그 장면을 설명하기 때문)
//
// 어려움 단계('hard')는 같은 놀이를 50 까지의 수로 낸다. 첫 판부터 바꾼다 (어려운 문제를 고른 것이므로).
// 도형 찾기·시계·10 만들기는 수 크기가 어려움의 핵심이 아니라서 두 단계가 같다. 규칙 찾기는 되풀이 묶음의 짜임새가 어려워지고, 몇 번째는 뒤에서도 센다.

type Rng = () => number;

// 작고 빠른 난수 (mulberry32)
function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
function shuffle<T>(rng: Rng, list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[int(rng, 0, list.length - 1)];

// 묶음에서 서로 다른 물건 n 개 (그림이 같은 것은 함께 고르지 않는다). avoid 는 되도록 피한다 (같은 판의 다른 장면 물건)
function pickItems(rng: Rng, pool: MathItemId[], n: number, avoid: MathItemId[] = []): MathItemId[] {
  const fresh = pool.filter((id) => !avoid.includes(id));
  const order = [...shuffle(rng, fresh), ...shuffle(rng, pool.filter((id) => avoid.includes(id)))];
  const out: MathItemId[] = [];
  for (const id of order) if (out.length < n && !out.some((o) => MATH_ITEMS[o].emoji === MATH_ITEMS[id].emoji)) out.push(id);
  return out;
}

// 장면에 나오는 물건들 (같은 판의 두 장면이 같은 물건을 쓰지 않게 할 때)
export function itemsOf(scene: MathScene): MathItemId[] {
  switch (scene.kind) {
    case 'compare':
    case 'difference':
      return [scene.itemA, scene.itemB];
    case 'pattern':
      return scene.unit;
    case 'ordinal':
      return scene.items;
    case 'shapes':
    case 'measure':
    case 'hops':
    case 'clock':
    case 'chain':
      return [];
    default:
      return [scene.item];
  }
}

// 물건 바꾸기: 묶음이 있으면 문장에 맞는 물건으로 (규칙은 같은 자리에 같은 물건이 오도록 짜임새를 지킨다)
function swapItems(scene: MathScene, rng: Rng, pool: MathItemId[], avoid: MathItemId[]): MathScene {
  switch (scene.kind) {
    case 'compare':
    case 'difference': {
      const [itemA, itemB] = pickItems(rng, pool, 2, avoid);
      return { ...scene, itemA, itemB };
    }
    case 'pattern': {
      const kinds = [...new Set(scene.unit)];
      const picked = pickItems(rng, pool, kinds.length, avoid);
      const swap = new Map(kinds.map((id, i) => [id, picked[i]] as const));
      return { ...scene, unit: scene.unit.map((id) => swap.get(id)!) };
    }
    case 'ordinal':
      return { ...scene, items: pickItems(rng, pool, scene.items.length) };
    case 'shapes':
    case 'measure':
    case 'hops':
    case 'clock':
    case 'chain':
      return scene;
    default:
      return { ...scene, item: pickItems(rng, pool, 1, avoid)[0] };
  }
}

const COLORS = ['#A8C3A0', '#F5D0AD', '#F3C6D2', '#C8DFE8', '#D9D0EC'];
const SHAPES: ShapeId[] = ['circle', 'square', 'triangle'];
const THINGS: MeasureThing[] = ['twig', 'ribbon', 'caterpillar'];

// ===== 도전 단계 (아이 실력에 맞춰 저절로) =====
// 놀이마다 '해 보기'를 한 번에 맞히면 다음 판이 한 단계 어려워지고, 두 번 넘게 틀리면 한 단계 쉬워진다 (-1~3, src/app/gameState.ts).
// -1 은 '천천히 단계': 다시 하는 판의 보통 범위(세기 14~20 …)도 버거운 아이에게 작은 수로 (첫 판과 비슷하거나 작게).
//    가르치는 점은 그대로 (더하기는 10 을 넘고, 빼기는 10 아래로). 어려움에서는 보통 범위로 내려간다.
export const MAX_BOOST = 3;
export const MIN_BOOST = -1;
export const clampBoost = (boost: number) => Math.max(MIN_BOOST, Math.min(MAX_BOOST, Math.floor(boost) || 0));
// 도전 단계를 올리려면 연속으로 한 번에 맞혀야 하는 판 수 (한 판만으로는 찍어서 맞힐 수 있다: app/gameState.ts nextChallenge)
export const STREAK_TO_LEVEL_UP = 2;

// 장면에 늘어놓는 것의 수 (클수록 큰 수, 화면도 많이 차지한다)
export function sceneSize(s: MathScene): number {
  switch (s.kind) {
    case 'count':
      return s.total;
    case 'compare':
    case 'difference':
      return s.a + s.b;
    case 'add':
      return s.start + s.add;
    case 'subtract':
      return s.start;
    case 'groups':
      return s.groups * s.size + s.ones;
    case 'pairs':
    case 'share':
      return s.total;
    case 'double':
      return s.n * 2;
    case 'equalGroups':
    case 'times':
      return s.groups * s.size;
    case 'array':
      return s.rows * s.cols;
    case 'shapes':
      return s.shapes.length;
    case 'hops':
      return Math.max(s.start, s.start + s.hop);
    case 'measure':
      return s.length;
    default:
      return 0;
  }
}

// 어려움 + 도전 단계 1~3: 100 가까이까지. 화면에 늘어놓을 수 있는 만큼만 키운다
// (더하기·빼기의 큰 묶음은 10 상자로 묶어 그린다: fields/TenBox.tsx). null 이면 어려움 기본 범위
function boostedHard(scene: MathScene, rng: Rng, boost: number): MathScene | null {
  const t = boost - 1;
  const pickRange = (ranges: [number, number][]) => int(rng, ranges[t][0], ranges[t][1]);
  switch (scene.kind) {
    case 'count':
      return { ...scene, total: pickRange([[30, 40], [36, 46], [40, 50]]) };
    case 'compare': {
      if (scene.a === scene.b) {
        const n = pickRange([[20, 30], [25, 35], [30, 40]]);
        return { ...scene, a: n, b: n };
      }
      const small = pickRange([[20, 28], [25, 33], [30, 38]]);
      const big = small + int(rng, 1, 2);
      return rng() < 0.5 ? { ...scene, a: big, b: small } : { ...scene, a: small, b: big };
    }
    case 'add': {
      // 다음 십의 자리를 넘는 덧셈, 모두 70 / 85 / 99 까지
      const total = [70, 85, 99][t];
      const [lo, hi] = [[20, 55], [30, 68], [40, 80]][t];
      const start = int(rng, lo, Math.min(hi, total - 11));
      const add = int(rng, Math.max(4, 11 - (start % 10)), Math.min(19, total - start));
      return { ...scene, start, add };
    }
    case 'subtract': {
      // 아래 십의 자리로 내려가는 뺄셈, 60 / 75 / 90 에서
      const start = pickRange([[30, 60], [40, 75], [50, 90]]);
      const remove = int(rng, Math.max(4, (start % 10) + 1), Math.min(19, start - 2));
      return { ...scene, start, remove };
    }
    case 'groups': {
      if (scene.size === 10) {
        const groups = pickRange([[6, 9], [7, 9], [8, 9]]);
        let ones = int(rng, 1, 9);
        if (ones === groups) ones = ones === 9 ? 8 : ones + 1;
        return { ...scene, groups, ones };
      }
      if (scene.size === 5) return { ...scene, groups: pickRange([[12, 17], [14, 18], [16, 19]]), ones: looseOnes(scene.ones, rng) };
      return { ...scene, groups: pickRange([[18, 30], [22, 36], [26, 44]]) };
    }
    case 'hops': {
      const top = [70, 100, 100][t];
      const n = int(rng, [6, 7, 8][t], 9);
      return scene.hop > 0 ? { ...scene, start: int(rng, 20, top - n), hop: n } : { ...scene, start: int(rng, 20 + n, top - 2), hop: -n };
    }
    case 'pairs':
      return { ...scene, total: pickRange([[24, 32], [28, 40], [32, 48]]) };
    case 'share':
      return { ...scene, total: pickRange([[14, 20], [16, 24], [20, 25]]) * 2 };
    case 'double':
      return { ...scene, n: pickRange([[13, 18], [16, 22], [20, 25]]) };
    case 'equalGroups':
    case 'times':
    case 'array': {
      // 한 줄(또는 한 묶음)은 5까지, 줄·바구니 수만 도전 단계마다 조금 늘린다. 곱은 40까지.
      // 가장 높은 단계도 3·4·5씩이 섞이게: 5씩만 나오면 오히려 세기 쉽고 같은 세 문제가 되풀이된다
      const size = pickRange([[3, 5], [4, 5], [3, 5]]);
      const groups = t === 2 ? int(rng, size === 3 ? 7 : 6, 8) : pickRange([[4, 6], [5, 7]]);
      const [a, b] = fitProduct(groups, size, 40);
      return scene.kind === 'array' ? { ...scene, rows: a, cols: b } : { ...scene, groups: a, size: b };
    }
    case 'difference': {
      const b = pickRange([[12, 18], [15, 22], [18, 25]]);
      return { ...scene, b, a: b + int(rng, 3, 8) };
    }
    case 'shapes': {
      // 찾을 도형과 다른 도형이 더 많이
      const base = varyScene(scene, rng, 'hard');
      if (base.kind !== 'shapes') return null;
      const extra = varyScene(scene, rng, 'hard') as typeof base;
      return { ...base, shapes: shuffle(rng, [...base.shapes, ...extra.shapes.slice(0, 2 + t * 2)]) };
    }
    default:
      return null; // 시계·몇 번째·10 만들기·길이: 수 크기가 어려움의 핵심이 아니다
  }
}

// '5씩 뛰어 세기'에서 묶음 밖에 따로 있는 것: 2~4개 (늘 2개면 답의 끝자리가 늘 2 아니면 7이다). 따로 있는 것이 없는 장면은 그대로
const looseOnes = (ones: number, rng: Rng) => (ones > 0 ? int(rng, 2, 4) : 0);

// 천천히 단계(-1), 보통: 작은 수로. null 이면 보통과 같게 (시계·도장 사슬: 수 크기가 어려움의 핵심이 아니다)
function gentleScene(scene: MathScene, rng: Rng): MathScene | null {
  switch (scene.kind) {
    case 'count':
      return { ...scene, total: int(rng, 8, 13) };
    case 'compare': {
      if (scene.a === scene.b) {
        const n = int(rng, 5, 10);
        return { ...scene, a: n, b: n };
      }
      // 차이를 2~3 으로 (짝을 지어 보면 금방 보이게)
      const small = int(rng, 5, 10);
      const big = small + int(rng, 2, 3);
      return rng() < 0.5 ? { ...scene, a: big, b: small } : { ...scene, a: small, b: big };
    }
    case 'add': {
      // 10 을 조금만 넘는 덧셈: 모두 11~14, 더하는 수 3 이상
      const start = int(rng, 7, 9);
      const add = int(rng, Math.max(3, 11 - start), 14 - start);
      return { ...scene, start, add };
    }
    case 'subtract': {
      // 11~14 에서 빼서 10 아래로 (빼는 수 3~6)
      const start = int(rng, 11, 14);
      const atLeast = Math.max(3, start - 9);
      return { ...scene, start, remove: int(rng, atLeast, Math.max(atLeast, Math.min(6, start - 2))) };
    }
    case 'groups':
      if (scene.size === 10) {
        // 10 묶음 3 개 (문장이 '10, 20, 30…' 하고 센다), 낱개는 적게. 낱개를 묶음 수와 다르게
        let ones = int(rng, 1, 5);
        if (ones === 3) ones = int(rng, 0, 1) ? 2 : 4;
        return { ...scene, groups: 3, ones };
      }
      if (scene.size === 5) return { ...scene, groups: int(rng, 3, 5), ones: looseOnes(scene.ones, rng) };
      return { ...scene, groups: int(rng, 4, 6) };
    case 'shapes': {
      const base = varyScene(scene, rng, 'normal');
      if (base.kind !== 'shapes') return null;
      // 찾는 도형 3~5 개 + 다른 도형 3~5 개 (찾을 것이 적고 한눈에 보이게)
      const targets = base.shapes.filter((s) => s.shape === base.target).slice(0, int(rng, 3, 5));
      const others = base.shapes.filter((s) => s.shape !== base.target).slice(0, int(rng, 3, 5));
      return { ...base, shapes: shuffle(rng, [...targets, ...others]) };
    }
    case 'measure':
      return { ...scene, thing: pick(rng, THINGS), length: int(rng, 3, 6) };
    case 'hops': {
      // 12 안에서 2~4 칸
      const n = int(rng, 2, 4);
      return scene.hop > 0 ? { ...scene, start: int(rng, 1, 12 - n), hop: n } : { ...scene, start: int(rng, n + 1, 12), hop: -n };
    }
    case 'pairs':
      return { ...scene, total: int(rng, 5, 11) };
    case 'share':
      return { ...scene, total: int(rng, 2, 5) * 2 };
    case 'double':
      return { ...scene, n: int(rng, 2, 6) };
    case 'makeTen':
      // 빈칸이 적게 (2~5 칸)
      return { ...scene, have: int(rng, 5, 8) };
    case 'ordinal':
      // 앞쪽 (두 번째·세 번째)
      return { ...scene, position: int(rng, 2, Math.min(3, scene.items.length)) };
    case 'difference': {
      const b = int(rng, 3, 6);
      return { ...scene, b, a: b + int(rng, 2, 3) };
    }
    case 'equalGroups':
    case 'times':
    case 'array': {
      const groups = int(rng, 2, 3);
      const size = int(rng, 2, 4);
      return scene.kind === 'array' ? { ...scene, rows: groups, cols: size } : { ...scene, groups, size };
    }
    default:
      return null;
  }
}

// 규칙 찾기의 되풀이 묶음 짜임새 (같은 글자는 같은 물건). 판마다 달라져서 '늘 넷이 되풀이된다'고 외울 수 없다.
// 예상하기는 짧고 쉬운 것, 해 보기는 조금 더 긴 것. 단계가 오르면 같은 물건이 떨어져 나오는 것(ABAC)까지
type PatternStep = 'gentle' | 'normal' | 'hard';
export const PATTERN_SHAPES: Record<PatternStep, { predict: readonly string[]; apply: readonly string[] }> = {
  gentle: { predict: ['AB', 'AAB', 'ABB'], apply: ['AAB', 'ABB', 'AABB'] },
  normal: { predict: ['AAB', 'ABB', 'AABB', 'ABC'], apply: ['ABC', 'AABB', 'AABC', 'ABBC', 'ABCC', 'ABCD'] },
  hard: { predict: ['ABC', 'AABB', 'AABC', 'ABBC'], apply: ['ABAC', 'ABCB', 'AABC', 'ABBC', 'ABCC', 'ABCD'] },
};
// 자리만 채워 두는 물건 (놀이에서는 swapItems 가 밤 숲 물건으로 바꾼다)
const PATTERN_ITEMS: readonly MathItemId[] = ['moon', 'star', 'leaf', 'owl'];

function varyPattern(scene: Extract<MathScene, { kind: 'pattern' }>, rng: Rng, level: Level, boost: number): MathScene {
  // 단계: 어려움은 천천히(-1)면 보통으로, 보통은 도전 단계 2부터 어려운 짜임새로
  const step: PatternStep = level === 'hard' ? (boost < 0 ? 'normal' : 'hard') : boost < 0 ? 'gentle' : boost >= 2 ? 'hard' : 'normal';
  // lessons.ts 의 해 보기는 넷이 모두 다른 묶음, 예상하기는 두 가지 물건
  const part = new Set(scene.unit).size === 4 ? 'apply' : 'predict';
  const shape = pick(rng, PATTERN_SHAPES[step][part]);
  const unit = [...shape].map((c) => PATTERN_ITEMS[c.charCodeAt(0) - 65]);
  // 묶음이 두 번 넘게(짧은 묶음은 세 번쯤) 보이게, 멈추는 자리는 판마다 다르게
  const from = Math.max(6, unit.length * 2);
  return { ...scene, unit, shown: int(rng, from, from + unit.length - 1) };
}

// 몇 번째, 어려운 단계(어려움, 또는 보통의 도전 단계 2부터): 두 번에 한 번은 맨 뒤에서부터 센다.
// 한가운데는 앞에서 세나 뒤에서 세나 같아서 내지 않는다
function fromBack(scene: Extract<MathScene, { kind: 'ordinal' }>, rng: Rng): MathScene {
  const n = scene.items.length;
  const spots = Array.from({ length: n - 1 }, (_, i) => i + 2).filter((p) => p * 2 !== n + 1);
  return { ...scene, position: pick(rng, spots), from: 'back' };
}

// 보통의 도전 단계에서 낼 가장 작은 크기: 나올 수 있는 크기 가운데 아래쪽 1/4, 1/2, 3/4 을 뺀다.
// 크기가 적어도 다섯 가지는 남게 한다: 두세 가지만 나오면 세지 않고 번갈아 고를 수 있고, 같은 문제가 금방 다시 나온다
const floors = new Map<string, number>();
function boostFloor(scene: MathScene, boost: number): number {
  const t = Math.min(boost, MAX_BOOST);
  const alike = scene.kind === 'groups' ? `${scene.size}:${scene.ones > 0}` : scene.kind === 'hops' ? `${scene.hop > 0}` : scene.kind === 'compare' ? `${scene.a === scene.b}` : '';
  const key = `${scene.kind}:${alike}:${t}`;
  const known = floors.get(key);
  if (known !== undefined) return known;
  const rng = makeRng(2027);
  const sizes = [...new Set(Array.from({ length: 400 }, () => sceneSize(varyScene(scene, rng, 'normal'))))].sort((a, b) => a - b);
  const floor = sizes[Math.max(0, Math.min(Math.floor((sizes.length * t) / (MAX_BOOST + 1)), sizes.length - 5))];
  floors.set(key, floor);
  return floor;
}

// 장면 하나를 같은 종류·같은 가르치는 점으로 새로 만든다 (단계에 따라 수의 크기만 달라진다)
export function varyScene(scene: MathScene, rng: Rng, level: Level = 'normal', boost = 0): MathScene {
  if (scene.kind === 'pattern') return varyPattern(scene, rng, level, boost); // 수 크기가 아니라 짜임새로 어려워진다
  if (scene.kind === 'ordinal' && boost >= (level === 'hard' ? 0 : 2) && rng() < 0.5) return fromBack(scene, rng);
  const hard = level === 'hard';
  if (boost < 0) {
    // 천천히 단계: 어려움은 보통 범위로, 보통은 작은 수로
    if (hard) return varyScene(scene, rng, 'normal');
    return gentleScene(scene, rng) ?? varyScene(scene, rng, 'normal');
  }
  if (boost > 0) {
    // 도전 단계(boost): 어려움은 더 큰 수로 (100 가까이), 보통은 보통 범위의 큰 쪽으로
    if (hard) {
      const big = boostedHard(scene, rng, Math.min(boost, MAX_BOOST));
      if (big) return big;
    } else {
      // 보통: 20 안에서, 단계가 오를 때마다 작은 수부터 빼고 낸다 (전에는 큰 쪽으로 조금 치우치기만 해서 단계가 올라도 첫 단계의 작은 수가 그대로 나왔다)
      const floor = boostFloor(scene, boost);
      let next = varyScene(scene, rng, level);
      for (let i = 0; i < 40 && sceneSize(next) < floor; i++) next = varyScene(scene, rng, level);
      return next;
    }
  }
  switch (scene.kind) {
    case 'count':
      // 보통 14~20, 어려움 24~32 (하나씩 세는 놀이라 더 많으면 세다가 지친다. 큰 수는 묶어 세기에서)
      return { ...scene, total: hard ? int(rng, 24, 32) : int(rng, 14, 20) };
    case 'compare': {
      if (scene.a === scene.b) {
        const n = hard ? int(rng, 16, 25) : int(rng, 9, 16);
        return { ...scene, a: n, b: n };
      }
      // 똑같지 않은 문제: 어느 쪽이 많은지도 판마다 바뀐다. 차이는 1~2 (가까울수록 짝을 지어 봐야 안다)
      // 어려움: 두 묶음을 한 화면에 모두 늘어놓으므로 25 까지
      const small = hard ? int(rng, 16, 23) : int(rng, 9, 17);
      const big = small + int(rng, 1, 2);
      return rng() < 0.5 ? { ...scene, a: big, b: small } : { ...scene, a: small, b: big };
    }
    case 'add': {
      // 십의 자리를 넘는 덧셈 (보통 20 까지 / 어려움 50 까지)
      if (hard) {
        const start = int(rng, 15, 38);
        const add = int(rng, Math.max(4, 11 - (start % 10)), Math.min(19, 50 - start)); // 다음 십의 자리를 넘도록
        return { ...scene, start, add };
      }
      // 모두 13 이상 (10 을 넉넉히 넘게 이어 센다), 더하는 수는 3 이상
      const start = int(rng, 6, 10);
      const add = int(rng, Math.max(3, 13 - start), Math.min(9, 20 - start));
      return { ...scene, start, add };
    }
    case 'subtract': {
      // 십의 자리 아래로 내려가는 뺄셈
      if (hard) {
        const start = int(rng, 25, 49);
        const remove = int(rng, Math.max(2, (start % 10) + 1), Math.min(19, start - 2)); // 아래 십의 자리로 내려가도록 (문장이 '{remove} fly away' 라 2 이상)
        return { ...scene, start, remove };
      }
      // 13~19 에서 빼서 10 아래로 (빼는 수는 4 이상). 19 에서는 한 자리(9)만 빼면 10 이 되므로 10 을 뺀다.
      // 위·아래를 뒤집힌 채로 int 에 넘기지 않는다 (span 이 0 이라 우연히 아래값만 나오던 것).
      const start = int(rng, 13, 19);
      const atLeast = Math.max(4, start - 9);
      const remove = int(rng, atLeast, Math.max(atLeast, Math.min(9, start - 2)));
      return { ...scene, start, remove };
    }
    case 'groups':
      if (scene.size === 10) {
        // 10 묶음 (문장이 '10, 20, 30…' 하고 세기 때문에 3 개 이상), 낱개 1~9 개
        // 낱개를 묶음 수와 다르게 둔다: 자리를 바꿔 읽은 실수를 구별할 수 있게
        const groups = hard ? int(rng, 5, 9) : int(rng, 3, 4);
        let ones = int(rng, 1, 9);
        if (ones === groups) ones = ones === 9 ? 8 : ones + 1;
        return { ...scene, groups, ones };
      }
      // 5 묶음 (보통 20~40 / 어려움 50~80)
      if (scene.size === 5) return { ...scene, groups: hard ? int(rng, 10, 16) : int(rng, 4, 8), ones: looseOnes(scene.ones, rng) };
      // 짝 (보통 20 / 어려움 50 을 넘지 않게), 혼자 있는 것은 원래대로 (문장이 그것을 말한다)
      return { ...scene, groups: int(rng, hard ? 14 : 6, Math.floor(((hard ? 50 : 20) - scene.ones) / 2)) };
    case 'shapes': {
      // 찾는 도형 5~8 개 + 다른 도형 6~9 개, 색·크기·돌림·순서를 새로
      // 찾는 도형도 세모·네모 중에서 바뀐다 (동그라미는 살펴보기에서 이미 찾았다)
      const target: ShapeId = scene.target === 'circle' ? 'circle' : pick(rng, ['square', 'triangle'] as const);
      const others = SHAPES.filter((s) => s !== target);
      const spec = (shape: ShapeId): ShapeSpec => ({
        shape,
        color: COLORS[int(rng, 0, COLORS.length - 1)],
        size: Math.round((0.6 + rng() * 0.5) * 100) / 100,
        rotate: shape === 'circle' ? undefined : [0, 0, 15, 30, 45, 90, 180][int(rng, 0, 6)] || undefined,
      });
      const list = [...Array.from({ length: int(rng, 5, 8) }, () => spec(target)), ...Array.from({ length: int(rng, 6, 9) }, () => spec(others[int(rng, 0, 1)]))];
      return { ...scene, target, shapes: shuffle(rng, list) };
    }
    case 'measure':
      // 블록 (좁은 휴대폰에서도 한 줄에 보이게 10 개까지)
      // 재는 물건도 바뀐다 (나뭇가지·리본·애벌레)
      return { ...scene, thing: pick(rng, THINGS), length: hard ? int(rng, 6, 10) : int(rng, 5, 10) };
    case 'hops': {
      // 앞으로 뛰기: 끝이 범위를 넘지 않게. 뒤로 뛰기: 0 아래로 가지 않게 (한 번에 9 칸까지)
      const top = hard ? 50 : 20;
      const n = int(rng, hard ? 5 : 4, 9);
      return scene.hop > 0 ? { ...scene, start: int(rng, 2, top - n), hop: n } : { ...scene, start: int(rng, n + 1, top - 2), hop: -n };
    }
    case 'pairs':
      return { ...scene, total: hard ? int(rng, 19, 28) : int(rng, 9, 16) };
    case 'clock':
      return { ...scene, hour: int(rng, 1, 12) };
    case 'share':
      return { ...scene, total: (hard ? int(rng, 10, 16) : int(rng, 4, 8)) * 2 };
    case 'double':
      // 어려움: 물가와 물속에 모두 그리므로 15 까지 (모두 30)
      return { ...scene, n: hard ? int(rng, 11, 15) : int(rng, 4, 10) };
    case 'makeTen':
      return { ...scene, have: int(rng, 2, 8) };
    case 'ordinal':
      return { ...scene, position: int(rng, 2, scene.items.length) };
    case 'difference': {
      // 어려움: 위아래 짝을 한 칸씩 늘어놓으므로 많은 쪽이 20 을 넘지 않게
      // 차이는 2 이상 (문장이 '{diff} mushrooms have no partner' 처럼 여럿을 말한다)
      const b = hard ? int(rng, 10, 13) : int(rng, 5, 9);
      return { ...scene, b, a: b + (hard ? int(rng, 3, 7) : int(rng, 2, 5)) };
    }
    case 'equalGroups':
    case 'array': {
      // 보통: 두 인수 모두 2~5 (곱 25 안). 어려움: 줄·바구니는 8까지, 한 줄은 5까지, 곱 40까지
      const cap = hard ? 40 : 25;
      const groups = hard ? int(rng, 2, 7) : int(rng, 2, 5);
      const size = int(rng, 2, 5);
      const [a, b] = fitProduct(groups, size, cap);
      return scene.kind === 'array' ? { ...scene, rows: a, cols: b } : { ...scene, groups: a, size: b };
    }
    case 'chain':
      // 연습 사슬은 늘 같은 이야기다. 아이가 바꾼 상자와 질문이 어긋나지 않게 장면을 그대로 둔다.
      return scene;
    case 'times': {
      // 곱하기 표시. 가끔 인수 1 (1 × 4 처럼). 어려움은 바구니 수를 조금 늘린다
      const cap = hard ? 40 : 25;
      let groups = hard ? int(rng, 2, 7) : int(rng, 2, 5);
      let size = int(rng, 2, 5);
      if (!hard && rng() < 0.15) {
        if (rng() < 0.5) groups = 1;
        else size = 1;
      }
      const [a, b] = fitProduct(groups, size, cap);
      return { ...scene, groups: a, size: b };
    }
  }
}

// 곱이 cap 을 넘지 않게 묶음 수를 줄인다. 둘 다 1이면 2 × 1 로 올린다
function fitProduct(groups: number, size: number, cap: number): [number, number] {
  let a = groups;
  while (a * size > cap && a > 1) a--;
  if (a * size < 2) return [2, 1];
  return [a, size];
}

// 숫자 답의 선택지 4 개: 정답 + 아이가 실제로 하기 쉬운 실수.
// 정답보다 큰 것과 작은 것의 수를 판마다 바꾼다: 하기 쉬운 실수는 한쪽으로 몰려 있어서 (빠뜨리면 늘 작다)
// 그대로 두면 세어 보지 않고 가장 큰 수만 골라도 맞는다
export function numberChoices(scene: MathScene, rng: Rng): number[] {
  const answer = answerOf(scene) as number;
  const near = [answer - 1, answer + 1, answer - 2, answer + 2, answer - 3, answer + 3];
  let likely: number[] = [];
  if (scene.kind === 'groups' && scene.size === 10) likely = [scene.ones * 10 + scene.groups, answer - 10, answer + 10, scene.groups * 10]; // 자리 바꾸기, 묶음 하나 덜·더 세기, 낱개 빼먹기
  else if (scene.kind === 'groups' && scene.size === 5) likely = [scene.groups + scene.ones, answer - 5, answer + 5, scene.groups * 5]; // 묶음을 1 로 세기, 묶음 하나 덜·더 세기, 따로 있는 것 빼먹기
  else if (scene.kind === 'groups') likely = [scene.groups * 2, scene.groups, scene.groups * 2 + 2]; // 혼자인 것 빼먹기, 짝을 1 로 세기, 혼자인 것도 짝으로 세기
  else if (scene.kind === 'subtract') likely = shuffle(rng, [scene.remove, scene.start, scene.start + scene.remove]).slice(0, 2); // 빼는 수를 답하기, 처음 수 그대로, 더해 버리기 중 둘 (하나는 가까운 수: 세다 틀린 실수)
  else if (scene.kind === 'count') likely = [answer - 1, answer + 1]; // 하나 빠뜨리기, 하나를 두 번 세기
  else if (scene.kind === 'add') likely = [answer - 10 > 0 ? answer - 10 : answer + 3];
  else if (scene.kind === 'shapes') likely = [scene.shapes.length];
  else if (scene.kind === 'hops') likely = [scene.start - scene.hop]; // 반대쪽으로 뛰기
  else if (scene.kind === 'share') likely = [scene.total]; // 나누기 전 전체 수
  else if (scene.kind === 'double') likely = [scene.n, scene.n + 1]; // 한쪽만 세기, 하나만 더하기
  else if (scene.kind === 'makeTen') likely = [scene.have, 10 + scene.have]; // 있는 수를 답하기, 10 에 더하기
  else if (scene.kind === 'difference') likely = [scene.b, scene.a, scene.a + scene.b]; // 적은 쪽·많은 쪽 수, 둘을 더하기
  else if (scene.kind === 'equalGroups' || scene.kind === 'times') likely = [scene.groups, scene.size, scene.groups + scene.size, answer - scene.size, answer + scene.size]; // 바구니만 세기, 한 바구니, 더하기, 바구니 하나 빼먹기·두 번 세기
  else if (scene.kind === 'array') likely = [scene.rows, scene.cols, scene.rows + scene.cols, answer - scene.cols, answer + scene.cols]; // 줄 수, 한 줄, 더하기, 한 줄 빼먹기·두 번 세기
  const pool = [...new Set([...shuffle(rng, likely), ...shuffle(rng, near)])].filter((n) => n > 0 && n !== answer);
  const above = pool.filter((n) => n > answer);
  const below = pool.filter((n) => n < answer);
  const wantAbove = Math.max(3 - below.length, Math.min(above.length, int(rng, 0, 3))); // 정답이 네 자리에 고르게 놓이게
  return [answer, ...above.slice(0, wantAbove), ...below.slice(0, 3 - wantAbove)].sort((x, y) => x - y);
}

// 시계 선택지: 정답 + 한 시간 차이 + (30분이면 정각, 정각이면 30분) + 짧은바늘·긴바늘을 바꿔 읽은 실수 + 바로 옆 30분·정각
export function clockChoices(scene: Extract<MathScene, { kind: 'clock' }>, rng: Rng): MathAnswer[] {
  const t = (h: number, half: boolean) => `${((h + 11) % 12) + 1}:${half ? '30' : '00'}` as MathAnswer;
  const right = t(scene.hour, scene.half);
  // 옆 시각은 바로 옆이거나 하나 건너: 늘 앞뒤로 한 시간씩이면 가운데 것만 골라도 맞는다
  const near = shuffle(rng, [1, 2, -1, -2]).slice(0, 2);
  const pool = [...near.map((d) => t(scene.hour + d, scene.half)), t(scene.hour, !scene.half), scene.half ? t(6, false) : t(12, false), scene.half ? t(scene.hour + 1, false) : t(scene.hour - 1, true)];
  // 나머지 옆 시각은 자리가 모자랄 때만
  const wrong = [...new Set([...shuffle(rng, pool), ...shuffle(rng, [1, 2, -1, -2].map((d) => t(scene.hour + d, scene.half)))])].filter((x) => x !== right);
  // 이른 시각부터 늘어놓되, 정답이 네 자리에 고르게 놓이게 앞뒤 시각의 수를 판마다 바꾼다 (마지막 자리에는 한 번도 없었다: 2027-01-02)
  const at = (x: MathAnswer) => parseFloat(String(x).replace(':', '.'));
  const later = wrong.filter((x) => at(x) > at(right));
  const earlier = wrong.filter((x) => at(x) < at(right));
  const wantLater = Math.max(3 - earlier.length, Math.min(later.length, int(rng, 0, 3)));
  return [right, ...later.slice(0, wantLater), ...earlier.slice(0, 3 - wantLater)].sort((a, b) => at(a) - at(b));
}

// 몇 번째 선택지: 정답 + 바로 앞·뒤 (하나 덜·더 센 실수) + 뒤에서 센 것.
// 줄에 선 순서가 아니라 섞어서: 순서대로 두면 줄을 세지 않고 셋째 단추만 골라도 절반은 맞았다 (2027-01-02)
export function ordinalChoices(scene: Extract<MathScene, { kind: 'ordinal' }>, rng: Rng): MathAnswer[] {
  const n = scene.items.length;
  const p = scene.from === 'back' ? n - scene.position : scene.position - 1;
  const picks = new Set([p, p - 1, p + 1, n - 1 - p].filter((i) => i >= 0 && i < n));
  for (let i = 0; picks.size < Math.min(4, n); i++) picks.add(i);
  return shuffle(rng, [...picks]).map((i) => scene.items[i]);
}

// 규칙 문제 선택지: 묶음에 나온 물건 모두 + 묶음 밖의 '함정' 물건 (원래 선택지 수만큼)
function patternChoices(scene: Extract<MathScene, { kind: 'pattern' }>, size: number, pool: MathItemId[], rng: Rng): MathAnswer[] {
  const kinds = [...new Set(scene.unit)];
  const spare = pickItems(rng, pool.filter((id) => !kinds.includes(id)), Math.max(0, size - kinds.length));
  return shuffle(rng, [...kinds, ...spare]);
}

function choicesFor(scene: MathScene, original: MathAnswer[], rng: Rng, pool?: MathItemId[]): MathAnswer[] {
  if (scene.kind === 'pattern') return pool ? patternChoices(scene, original.length, pool, rng) : original;
  if (scene.kind === 'compare' || scene.kind === 'pairs') return original; // 'a/b/같다', '짝수/홀수'는 그대로
  if (scene.kind === 'clock') return clockChoices(scene, rng);
  if (scene.kind === 'ordinal') return ordinalChoices(scene, rng);
  return numberChoices(scene, rng);
}

// '어느 쪽이 더 많을까?': 처음 판은 예상하기가 똑같은 두 묶음, 해 보기가 다른 두 묶음이다.
// 다시 할 때도 늘 그러면 보지 않고 예상하기에서 '똑같아요'를 고를 수 있다 → 예상하기는 세 번에 한 번, 해 보기는 다섯 번에 한 번만 똑같게
function mixCompare(scene: MathScene, rng: Rng): MathScene {
  if (scene.kind !== 'compare') return scene;
  const same = rng() < (scene.a === scene.b ? 1 / 3 : 1 / 5);
  return { ...scene, b: same ? scene.a : scene.a + 1 };
}

// 장면 하나 바꾸기: 수 → 물건 (묶음이 있을 때)
function varyWithItems(scene: MathScene, rng: Rng, level: Level, boost: number, pool: MathItemId[] | undefined, avoid: MathItemId[]): MathScene {
  const next = varyScene(mixCompare(scene, rng), rng, level, boost);
  return pool ? swapItems(next, rng, pool, avoid) : next;
}

// 예상하기는 살펴보기와, 해 보기는 살펴보기·예상하기와 되도록 다른 물건으로 (relaxed 면 피하지 않는다)
const predictScene = (lesson: MathLesson, rng: Rng, level: Level, boost: number, relaxed = false) =>
  varyWithItems(lesson.predict, rng, level, boost, lesson.pools?.predict, relaxed ? [] : itemsOf(lesson.explore));
const applyScene = (lesson: MathLesson, predict: MathScene, rng: Rng, level: Level, boost: number, relaxed = false) =>
  varyWithItems(lesson.apply, rng, level, boost, lesson.pools?.apply, relaxed ? [] : [...itemsOf(lesson.explore), ...itemsOf(predict)]);

// 바뀐 두 장면으로 놀이를 만든다 (선택지도 그 장면에 맞게)
function withScenes(lesson: MathLesson, predict: MathScene, apply: MathScene, rng: Rng): MathLesson {
  return {
    ...lesson,
    predict,
    predictChoices: choicesFor(predict, lesson.predictChoices, rng, lesson.pools?.predict),
    apply,
    applyChoices: choicesFor(apply, lesson.applyChoices, rng, lesson.pools?.apply),
  };
}

function makeVariant(lesson: MathLesson, rng: Rng, level: Level = 'normal', boost = 0): MathLesson {
  const predict = predictScene(lesson, rng, level, boost);
  return withScenes(lesson, predict, applyScene(lesson, predict, rng, level, boost), rng);
}

// 정확히 같은 문제인지 보는 값 (장면 전체: 수·물건·도형·순서)
export const sceneKey = (scene: MathScene) => JSON.stringify(scene);

// '같은 문제'인지 비교하는 값: 보통은 정답, 비교 문제는 정답('많은 쪽')이 일부러 같으므로 두 수
// (짝수·홀수는 답이 둘뿐이라 개수로 비교)
export const sameKey = (scene: MathScene) => (scene.kind === 'compare' ? `${scene.a}:${scene.b}` : scene.kind === 'pairs' ? `${scene.total}` : scene.kind === 'ordinal' ? `${scene.from ?? ''}${scene.position}` : String(answerOf(scene)));


// 판마다 만든 문제를 기억해 둔다 ('단계:놀이 id' → [0판, 1판, …] 과 이번 바퀴에 이미 낸 장면들)
interface History {
  base: MathLesson;
  plays: MathLesson[];
  seen: { predict: Set<string>; apply: Set<string> };
}
const cache = new Map<string, History>();
const levelSeed = (level: Level) => (level === 'hard' ? 611_953 : 0);
const TRIES = 400; // 새 장면을 찾아보는 횟수. 이만큼 해도 못 찾으면 낼 수 있는 장면을 다 낸 것

// 아직 안 낸 장면을 찾는다. 다 냈으면 그 장면은 새 바퀴를 시작한다 (다시 한 번씩)
// make(true): 같은 판의 다른 장면 물건을 피하지 않고 만든다 (피하는 물건까지 써야 새 장면이 남아 있을 때)
function findFresh(make: (relaxed: boolean) => MathScene, seen: Set<string>, ok: (scene: MathScene) => boolean = () => true): MathScene {
  const fresh = (scene: MathScene) => !seen.has(sceneKey(scene)) && ok(scene);
  let scene = make(false);
  for (let tries = 0; tries < TRIES && !fresh(scene); tries++) scene = make(false);
  for (let tries = 0; tries < TRIES && !fresh(scene); tries++) scene = make(true);
  if (!fresh(scene)) {
    seen.clear();
    for (let tries = 0; tries < TRIES && !fresh(scene); tries++) scene = make(false);
  }
  seen.add(sceneKey(scene));
  return scene;
}

// play 번째 판의 놀이.
// - 예상하기·해 보기 장면은 앞서 낸 어떤 판과도 똑같지 않게 고른다
//   (그 장면으로 낼 수 있는 문제를 다 냈으면 그때부터 새 바퀴: 다시 처음부터 한 번씩)
// - 바로 앞 판과는 '해 보기' 정답도 다르게 (또 같은 문제라고 느끼지 않게)
// 보통 단계의 0 판은 lessons.ts 에 적힌 그대로, 어려움 단계는 0 판부터 바꾼다.
// recent: 이 놀이에서 최근에 실제로 낸 문제 표시 (놀이 기록에 저장, sceneMark). 도전 단계나 난이도가 바뀌어
//   판마다 만드는 방식이 달라져도, 아이가 본 문제는 다시 내지 않는다
export function lessonForPlay(lesson: MathLesson, play: number, level: Level = 'normal', boost = 0, recent: readonly string[] = []): MathLesson {
  // 도장 사슬은 연습 상자가 질문과 같아야 해서 판마다 상자 수만 바꾼다 (chainForPlay).
  if (lesson.explore.kind === 'chain') return chainForPlay(lesson, play);
  const want = Math.max(play, 0);
  if (level === 'normal' && want === 0) return lesson;
  if (recent.length > 0) return avoidingRecent(lesson, want, level, boost, new Set(recent));
  boost = clampBoost(boost);
  const key = `${level}:${boost}:${lesson.id}`;
  let entry = cache.get(key);
  if (!entry || entry.base !== lesson) cache.set(key, (entry = { base: lesson, plays: [], seen: { predict: new Set(), apply: new Set() } }));
  const { plays, seen } = entry;
  for (let p = plays.length; p <= want; p++) {
    // 보통 단계의 0 판은 원래 문제 그대로 (선생님이 고른 첫 경험)
    if (p === 0 && level === 'normal') {
      plays.push(lesson);
      seen.predict.add(sceneKey(lesson.predict));
      seen.apply.add(sceneKey(lesson.apply));
      continue;
    }
    const rng = makeRng(hash(lesson.id) + p * 7919 + levelSeed(level) + boost * 104_729);
    const prev = sameKey((plays[p - 1] ?? lesson).apply);
    const predict = findFresh((relaxed) => predictScene(lesson, rng, level, boost, relaxed), seen.predict);
    const apply = findFresh((relaxed) => applyScene(lesson, predict, rng, level, boost, relaxed), seen.apply, (scene) => sameKey(scene) !== prev);
    plays.push(withScenes(lesson, predict, apply, rng));
  }
  return plays[want];
}

// 도장 사슬: 판마다 상자 수를 6 → 5 → 6 … 으로 바꾼다 (0 판은 원래 여섯 상자. 사슬은 다섯이나 여섯 상자: sceneRules).
// 바꾸는 상자(2번)와 살펴보기에서 가리키는 상자(3번)는 그대로라 안내 문장·녹음이 그대로 맞고,
// '도장이 안 맞는 상자는 몇 개?'의 답이 판마다 5 → 4 로 달라진다 (늘 5만 고르면 되는 놀이가 아니게).
export const CHAIN_BOXES = [6, 5] as const;
export function chainForPlay(lesson: MathLesson, play: number): MathLesson {
  const { explore, predict, apply } = lesson;
  if (explore.kind !== 'chain' || predict.kind !== 'chain' || apply.kind !== 'chain') return lesson;
  const boxes = CHAIN_BOXES[Math.max(0, Math.floor(play)) % CHAIN_BOXES.length];
  if (boxes === apply.boxes) return lesson;
  const nextApply = { ...apply, boxes };
  const answer = answerOf(nextApply) as number;
  return {
    ...lesson,
    explore: { ...explore, boxes },
    predict: { ...predict, boxes },
    apply: nextApply,
    // 1개(바꾼 상자만), 하나 덜 셈, 정답, 하나 더 셈(상자 전체)
    applyChoices: [...new Set([1, answer - 1, answer, answer + 1])].filter((n) => n > 0).sort((a, b) => a - b),
  };
}

// 문제 표시: 장면의 짧은 지문 ('p:' 예상하기 / 'a:' 해 보기). 놀이 기록에 최근 것만 남긴다
export const sceneMark = (part: 'p' | 'a', scene: MathScene) => `${part}:${hash(sceneKey(scene)).toString(36)}`;
export const RECENT_KEPT = 80;

// 최근에 낸 문제를 피해 play 번째 판을 만든다 (앞 판들의 기록은 그대로 쓰고, 이번 판만 새로)
function avoidingRecent(lesson: MathLesson, want: number, level: Level, boost: number, recent: Set<string>): MathLesson {
  if (want > 0) lessonForPlay(lesson, want - 1, level, boost); // 앞 판까지의 기록을 만들어 둔다
  boost = clampBoost(boost);
  const plays = cache.get(`${level}:${boost}:${lesson.id}`)?.plays ?? [];
  const before = plays.slice(0, want);
  const seenP = new Set(before.map((v) => sceneKey(v.predict)));
  const seenA = new Set(before.map((v) => sceneKey(v.apply)));
  const rng = makeRng(hash(lesson.id) + want * 7919 + levelSeed(level) + boost * 104_729);
  const prev = sameKey((before[want - 1] ?? lesson).apply);
  const predict = findFresh((relaxed) => predictScene(lesson, rng, level, boost, relaxed), seenP, (s) => !recent.has(sceneMark('p', s)));
  const apply = findFresh((relaxed) => applyScene(lesson, predict, rng, level, boost, relaxed), seenA, (s) => sameKey(s) !== prev && !recent.has(sceneMark('a', s)));
  return withScenes(lesson, predict, apply, rng);
}

// 판 번호와 상관없는 한 번짜리 문제 (오늘의 문제: 날짜로 seed 를 정한다)
export function lessonForSeed(lesson: MathLesson, seed: number, level: Level = 'normal', boost = 0): MathLesson {
  return makeVariant(lesson, makeRng(hash(lesson.id) + seed * 104729 + levelSeed(level)), level, clampBoost(boost));
}
