import { describe, expect, it } from 'vitest';
import { MAX_STAGE, ROUNDS, START, STEP, boxOf, drag, guided, nextStage, nudge, parseStage, strokesOf, traceRounds, written, type Pen, type Pt } from './trace';

const DIGITS = Array.from({ length: 21 }, (_, i) => i); // 0~20
// 길을 그대로 따라 쓰기. shift: 손가락이 길에서 벗어난 정도, every: 몇 점마다 알려 주는지
function write(n: number, shift = 0, every = 1): Pen {
  let pen = START;
  for (const pts of strokesOf(n)) {
    const path = pts.filter((_, i) => i % every === 0 || i === pts.length - 1).map((q) => ({ x: q.x + shift, y: q.y }));
    let last: Pt = path[0];
    for (const q of path) {
      pen = drag(n, pen, last, q);
      last = q;
    }
  }
  return pen;
}

describe('숫자 따라 그리기', () => {
  it('길은 숫자 칸 안에 있고 점 사이가 고르다', () => {
    for (const n of DIGITS)
      for (const pts of strokesOf(n)) {
        for (const q of pts) {
          expect(q.x).toBeGreaterThanOrEqual(10);
          expect(q.x).toBeLessThanOrEqual(boxOf(n).digits - 10);
          expect(q.y).toBeGreaterThanOrEqual(10);
          expect(q.y).toBeLessThanOrEqual(130);
        }
        for (let i = 1; i < pts.length; i++) expect(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)).toBeLessThanOrEqual(STEP + 0.01);
      }
  });

  it('길을 따라가면 다 써지고, 조금 벗어나거나 빠르게 그어도 된다', () => {
    for (const n of DIGITS) {
      expect(written(n, write(n)), `${n}`).toBe(true);
      expect(written(n, write(n, 9)), `${n} 벗어남`).toBe(true);
      expect(written(n, write(n, 0, 6)), `${n} 빠르게`).toBe(true);
    }
  });

  it('거꾸로 쓰거나 끝에서 시작하면 써지지 않는다', () => {
    for (const n of DIGITS) {
      const pts = [...strokesOf(n)[0]].reverse();
      let pen = START;
      // 0은 시작과 끝이 같은 곳이라 처음 몇 점은 가까울 수 있다
      for (let i = 1; i < pts.length; i++) pen = drag(n, pen, pts[i - 1], pts[i]);
      expect(pen.stroke, `${n}`).toBe(0);
    }
  });

  it('한 획을 끝내면 다음 획은 그 획의 시작점에서', () => {
    const [first, second] = strokesOf(4);
    let pen = START;
    for (let i = 1; i < first.length; i++) pen = drag(4, pen, first[i - 1], first[i]);
    expect(pen).toEqual({ stroke: 1, at: 0 });
    const end = second[second.length - 1];
    expect(drag(4, pen, end, end)).toEqual(pen); // 둘째 획의 끝을 눌러도 그대로
  });

  it('톡톡 누르기만 해도 조금씩 써진다 (키보드·화면 읽기)', () => {
    for (const n of DIGITS) {
      let pen = START;
      let taps = 0;
      while (!written(n, pen) && taps < 60) {
        pen = nudge(n, pen);
        taps += 1;
      }
      expect(written(n, pen)).toBe(true);
      expect(taps).toBeLessThan(n < 10 ? 20 : 34);
    }
  });

  it('두 자리 수는 앞자리를 다 쓴 다음 뒷자리로, 두 숫자가 겹치지 않는다', () => {
    for (let n = 10; n <= 20; n++) {
      const tens = strokesOf(Math.floor(n / 10)).length;
      const strokes = strokesOf(n);
      expect(strokes).toHaveLength(tens + strokesOf(n % 10).length);
      const right = Math.max(...strokes.slice(0, tens).flat().map((q) => q.x));
      const left = Math.min(...strokes.slice(tens).flat().map((q) => q.x));
      expect(left - right, `${n}`).toBeGreaterThanOrEqual(21); // 길의 너비
    }
  });

  it('단계: 1~5, 6~9와 0, 그다음은 섞어서 안내 점선 없이, 마지막은 10~20', () => {
    expect(traceRounds(0)).toEqual([1, 2, 3, 4, 5]);
    expect(traceRounds(1)).toEqual([6, 7, 8, 9, 0]);
    for (let i = 0; i < 30; i++) {
      expect(new Set(traceRounds(2)).size).toBe(ROUNDS);
      expect(Math.max(...traceRounds(2))).toBeLessThan(10);
      expect(new Set(traceRounds(3)).size).toBe(ROUNDS);
      expect(Math.min(...traceRounds(3))).toBeGreaterThanOrEqual(10);
      expect(Math.max(...traceRounds(3))).toBeLessThanOrEqual(20);
    }
    expect([0, 1, 2, 3].map(guided)).toEqual([true, true, false, false]);
    expect([0, 1, 2, 3].map(nextStage)).toEqual([1, 2, 3, MAX_STAGE]);
    expect([null, 'oops', '{"stage":9}', '{"stage":-1}', '{"stage":1}'].map(parseStage)).toEqual([0, 0, 3, 0, 1]);
  });
});
