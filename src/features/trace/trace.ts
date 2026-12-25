import { readString, writeString } from '../../services/storage/localStore';

// ===== 숫자 따라 그리기 =====
// 점에서 시작해 숫자를 쓰는 차례대로 손가락으로 따라 쓴다. 수를 읽고 고르는 놀이만 있던 앱에 '써 보기'를 더한다
// (3·7을 거꾸로 쓰는 일이 흔한 나이라, 어디서 시작해 어느 쪽으로 가는지가 배울 것이다).
//  - 한 번에 숫자 5개. 점수·시간 제한·벌칙 없음. 손가락을 떼거나 길에서 벗어나면 그 자리에서 기다린다
//  - 단계 0: 1~5 / 1: 6~9와 0 / 2: 섞어서, 화살표와 점선 없이 / 3: 10~20, 앞자리부터 두 숫자를 이어서
//  - 단계는 따로 된 칸(mathTown.trace)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export interface Pt {
  x: number;
  y: number;
}

export const ROUNDS = 5;
export const MAX_STAGE = 3;
export const TRACE_KEY = 'mathTown.trace';
export const STEP = 4; // 길 위의 점 사이 거리 (숫자 칸은 가로 100, 세로 140)
export const NEAR = 20; // 손가락이 길에서 이만큼까지 벗어나도 따라 쓴 것으로 본다
const AHEAD = 5; // 한 번에 앞으로 갈 수 있는 점 수: 8·9처럼 길이 겹치는 곳에서 건너뛰지 않게

// 화면 좌표의 타원 조각. 각도는 오른쪽이 0, 커질수록 시계 방향
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number): Pt[] {
  const n = Math.ceil(Math.abs(to - from) / 6);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
}
function bend(a: Pt, c: Pt, b: Pt): Pt[] {
  return Array.from({ length: 13 }, (_, i) => {
    const u = i / 12;
    const v = 1 - u;
    return { x: v * v * a.x + 2 * v * u * c.x + u * u * b.x, y: v * v * a.y + 2 * v * u * c.y + u * u * b.y };
  });
}
const p = (x: number, y: number): Pt => ({ x, y });

// 숫자마다 획 (쓰는 차례와 방향대로). 4와 5는 두 획, 나머지는 한 획
const SHAPES: readonly Pt[][][] = [
  [arc(50, 70, 34, 52, -75, -435)],
  [[p(50, 16), p(50, 124)]],
  [[...arc(50, 46, 30, 30, -170, 35), p(20, 122), p(82, 122)]],
  [[...arc(48, 42, 27, 26, -150, 90), ...arc(48, 96, 31, 28, -90, 150)]],
  [[p(58, 16), p(16, 88), p(88, 88)], [p(66, 52), p(66, 126)]],
  [[p(30, 20), ...arc(46, 88, 32, 34, -130, 140)], [p(30, 20), p(78, 20)]],
  [[...bend(p(66, 16), p(20, 46), p(20, 92)), ...arc(50, 92, 30, 30, 180, -180)]],
  [[p(20, 20), p(80, 20), p(42, 124)]],
  [[...arc(50, 42, 25, 25, -60, -270), ...arc(50, 95, 30, 28, -90, 270), ...arc(50, 42, 25, 25, 90, -60)]],
  [[...arc(48, 46, 28, 30, -25, -360), p(72, 124)]],
];

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

// 꺾은선을 같은 간격의 점으로 (끝 점은 꼭 넣는다)
export function evenly(line: readonly Pt[], step = STEP): Pt[] {
  const out: Pt[] = [line[0]];
  let left = step;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const len = dist(a, b);
    let at = left;
    for (; at <= len; at += step) out.push({ x: a.x + ((b.x - a.x) * at) / len, y: a.y + ((b.y - a.y) * at) / len });
    left = at - len;
  }
  const end = line[line.length - 1];
  if (dist(out[out.length - 1], end) > 0.01) out.push(end);
  return out;
}

const STROKES: readonly Pt[][][] = SHAPES.map((strokes) => strokes.map((s) => evenly(s)));
// 두 자리 수: 앞자리 숫자를 다 쓴 다음 뒷자리 숫자. 1은 홀쭉해서 뒷자리와 너무 떨어지지 않게 당긴다
const shift = (strokes: readonly Pt[][], dx: number): Pt[][] => strokes.map((s) => s.map((q) => ({ x: q.x + dx, y: q.y })));
const TWO = new Map<number, readonly Pt[][]>(
  Array.from({ length: 11 }, (_, i) => i + 10).map((n) => {
    const [tens, ones] = [Math.floor(n / 10), n % 10];
    return [n, tens === 1 ? [...shift(STROKES[1], -12), ...shift(STROKES[ones], 56)] : [...shift(STROKES[tens], -4), ...shift(STROKES[ones], 88)]] as const;
  }),
);
export const strokesOf = (n: number): readonly Pt[][] => TWO.get(n) ?? STROKES[n];
// 그림 칸: 왼쪽은 숫자(digits 까지), 오른쪽은 그 수만큼의 사과 (두 자리 수는 10막대와 낱개)
export const boxOf = (n: number) => (n >= 10 ? { w: 254, h: 140, digits: 182 } : { w: 186, h: 140, digits: 100 });

// 어디까지 썼는지: 몇 번째 획의 몇 번째 점까지. 다 쓰면 stroke 가 획 수와 같다
export interface Pen {
  stroke: number;
  at: number;
}
export const START: Pen = { stroke: 0, at: 0 };
export const written = (n: number, pen: Pen) => pen.stroke >= strokesOf(n).length;

const AT_END = 3; // 끝 점에 몇 점 못 미쳐도 그 획은 다 쓴 것으로
const moveTo = (n: number, stroke: number, at: number): Pen => (at >= strokesOf(n)[stroke].length - 1 - AT_END ? { stroke: stroke + 1, at: 0 } : { stroke, at });

// 손가락이 한 곳에 닿았을 때: 앞쪽 몇 점 가운데 가장 가까운 곳까지 나아간다. 뒤로는 가지 않는다
function touch(n: number, pen: Pen, finger: Pt): Pen {
  if (written(n, pen)) return pen;
  const pts = strokesOf(n)[pen.stroke];
  let best = -1;
  let bestDist = NEAR;
  for (let i = pen.at; i <= Math.min(pen.at + AHEAD, pts.length - 1); i++) {
    const d = dist(pts[i], finger);
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  return best > pen.at ? moveTo(n, pen.stroke, best) : pen;
}

// 손가락이 from 에서 to 로 움직였을 때 (빠르게 그으면 기기가 드문드문 알려 주므로 사이를 채운다).
// 한 획이 끝나면 거기서 멈춘다: 다음 획은 손가락을 떼고 그 획의 점에서 다시 시작한다
export function drag(n: number, pen: Pen, from: Pt, to: Pt): Pen {
  const parts = Math.max(1, Math.ceil(dist(from, to) / STEP));
  let now = pen;
  for (let i = 1; i <= parts && now.stroke === pen.stroke; i++) now = touch(n, now, { x: from.x + ((to.x - from.x) * i) / parts, y: from.y + ((to.y - from.y) * i) / parts });
  return now;
}

// 손가락을 못 쓰는 아이 (키보드·화면 읽기): 누를 때마다 조금씩 써진다
export const nudge = (n: number, pen: Pen): Pen => (written(n, pen) ? pen : moveTo(n, pen.stroke, pen.at + 6));

const FIRST: readonly (readonly number[])[] = [
  [1, 2, 3, 4, 5],
  [6, 7, 8, 9, 0],
];
export function traceRounds(stage: number, rand: () => number = Math.random): number[] {
  if (stage < FIRST.length) return [...FIRST[Math.max(0, stage)]];
  const all = stage === 2 ? Array.from({ length: 10 }, (_, i) => i) : Array.from({ length: 11 }, (_, i) => i + 10);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, ROUNDS);
}
export const guided = (stage: number) => stage < FIRST.length; // 점선과 화살표를 보여 주는 단계

export const nextStage = (stage: number) => Math.min(MAX_STAGE, stage + 1);
export function parseStage(text: string | null): number {
  try {
    const s = (JSON.parse(text ?? 'null') as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isInteger(s) ? Math.max(0, Math.min(MAX_STAGE, s)) : 0;
  } catch {
    return 0;
  }
}
export const readStage = () => parseStage(readString(TRACE_KEY));
export const writeStage = (stage: number) => writeString(TRACE_KEY, JSON.stringify({ stage }));
