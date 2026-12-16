import { describe, expect, it } from 'vitest';
import { festivalMap } from './festivalLayout';
import { HEIGHT, WIDTH, paintPlaza } from './paint';
import { LULU_H, LULU_W, paintLulu } from './lulu';

describe('수학대회 광장 도트 그림', () => {
  it('광장을 빈 점 없이 다 칠한다', () => {
    const data = paintPlaza({ map: festivalMap(), locked: () => false });
    expect(data.length).toBe(WIDTH * HEIGHT * 4);
    let empty = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] === 0) empty++;
    expect(empty).toBe(0);
  });

  it('루루는 네 방향 × 두 걸음, 바탕은 투명', () => {
    for (const f of ['down', 'up', 'left', 'right'] as const)
      for (const s of [0, 1] as const) {
        const d = paintLulu(f, s);
        expect(d.length).toBe(LULU_W * LULU_H * 4);
        expect(d[3]).toBe(0); // 왼쪽 위 구석은 비어 있음
      }
    expect(Buffer.from(paintLulu('down', 0)).equals(Buffer.from(paintLulu('down', 1)))).toBe(false);
  });
});
