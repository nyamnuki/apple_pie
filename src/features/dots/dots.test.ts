import { describe, expect, it } from 'vitest';
import { APART, BOX, EDGE, MAX_STAGE, PICTURES, PICTURE_IDS, dotRounds, freeSpots, lengthOf, nextStage, numberAt, parseStage, tapCells, TAP, type TapCell } from './dots';
import { clipUrl } from '../../services/speech/clips';
import { countWord } from '../../services/speech/speech';

// 되풀이해도 같은 차례가 나오는 난수
const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('점 이어 그림 그리기', () => {
  it.each(PICTURE_IDS)('%s: 점이 칸 안에 있고 서로 누르기 좋게 떨어져 있다', (id) => {
    const spots = PICTURES[id];
    expect(spots.length).toBeGreaterThanOrEqual(9);
    expect(spots.length).toBeLessThanOrEqual(12);
    for (const [i, a] of spots.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(EDGE);
      expect(a.x).toBeLessThanOrEqual(BOX.w - EDGE);
      expect(a.y).toBeGreaterThanOrEqual(EDGE);
      expect(a.y).toBeLessThanOrEqual(BOX.h - EDGE);
      for (const b of spots.slice(i + 1)) expect(gap(a, b), `${id} ${i} ${JSON.stringify([a, b])}`).toBeGreaterThanOrEqual(APART - 0.2);
    }
    for (let seed = 1; seed < 40; seed++) expect(freeSpots(id, 3, seeded(seed)).length, `${id} 빈자리`).toBeGreaterThanOrEqual(1);
  });

  // 이 자리를 누르면 손가락을 받는 점들
  const hits = (cells: TapCell[], x: number, y: number) =>
    cells.flatMap((c, i) => {
      const [px, py] = [x - c.left, y - c.top];
      if (px < 0 || py < 0 || px > c.width || py > c.height) return [];
      return c.shape.every((a, k) => {
        const b = c.shape[(k + 1) % c.shape.length];
        return (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x) >= 0;
      })
        ? [i]
        : [];
    });

  // 가장 작은 폰의 아주 큰 글씨(1.24배)보다 좁은 것부터 태블릿(3배)까지: 두 점이 함께 눌리는 자리가 없고, 늘 손가락에서 가장 가까운 점이 눌린다
  it.each(PICTURE_IDS)('%s: 누르는 자리가 겹치지 않고 가장 가까운 점의 것이다', (id) => {
    for (const scale of [1.2, 1.42, 1.77, 3]) {
      const box = { w: BOX.w * scale, h: BOX.h * scale };
      const spots = [...PICTURES[id], ...freeSpots(id, 3, seeded(7))].map((q) => ({ x: q.x * scale, y: q.y * scale }));
      const cells = tapCells(spots, box);
      const bad: string[] = [];
      for (let x = 0.5; x < box.w; x += 2)
        for (let y = 0.5; y < box.h; y += 2) {
          const [first, second] = spots.map((q, i) => ({ i, d: Math.hypot(q.x - x, q.y - y) })).sort((a, b) => a.d - b.d);
          if (second.d - first.d < 0.01) continue; // 꼭 한가운데
          const hit = hits(cells, x, y);
          const want = first.d < TAP / 2 - 1 ? [first.i] : first.d > TAP / 2 ? [] : hit.slice(0, 1);
          if (hit.join() !== want.join()) bad.push(`${scale}배 (${x}, ${y}) ${hit.join()} 대신 ${want.join()}`);
        }
      expect(bad).toEqual([]);
      for (const c of cells) expect(Math.min(c.width, c.height), '단추의 크기').toBeGreaterThanOrEqual(48);
    }
  });

  it('단계마다 세는 법이 다르고, 차례에 없는 수는 정말 차례에 없다', () => {
    for (let stage = 0; stage <= MAX_STAGE; stage++)
      for (let seed = 1; seed < 80; seed++) {
        const rounds = dotRounds(stage, seeded(seed));
        expect(rounds).toHaveLength(3);
        expect(new Set(rounds.map((r) => r.picture)).size).toBe(3);
        expect(rounds.map((r) => r.step)).toEqual([[1, 1, 1], [1, 1, 1], [2, 2, 2], [5, 10, 5]][stage]);
        for (const r of rounds) {
          const line = Array.from({ length: lengthOf(r) }, (_, i) => numberAt(r, i));
          if (stage === 0) expect(line[0]).toBe(1);
          expect(Math.max(...line)).toBeLessThanOrEqual(100);
          expect(r.extras.length > 0).toBe(stage > 0);
          expect(new Set([...line, ...r.extras.map((e) => e.n)]).size).toBe(line.length + r.extras.length);
          for (const e of r.extras) expect(e.n).toBeGreaterThan(0);
        }
      }
  });

  it('나오는 수는 모두 녹음된 이름이 있다', () => {
    for (let n = 1; n <= 100; n++) for (const locale of ['ko', 'en'] as const) expect(clipUrl(countWord(n, locale), locale), `${locale} ${n}`).not.toBeNull();
  });

  it('거의 다 스스로 찾으면 다음 단계로, 많이 헤맸으면 그대로', () => {
    expect(nextStage(0, 0)).toBe(1);
    expect(nextStage(1, 3)).toBe(2);
    expect(nextStage(1, 4)).toBe(1);
    expect(nextStage(MAX_STAGE, 0)).toBe(MAX_STAGE);
    expect(parseStage('{"stage":2}')).toBe(2);
    expect(parseStage('{"stage":99}')).toBe(MAX_STAGE);
    expect(parseStage('엉터리')).toBe(0);
    expect(parseStage(null)).toBe(0);
  });
});
