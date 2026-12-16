import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../data/regions/regions';
import { villageMap } from './layout';
import { HEIGHT, WIDTH, paintVillage } from './paint';
import { LULU_H, LULU_W, paintLulu } from './lulu';

describe('도트 마을 그림', () => {
  it('마을마다 빈 점 없이 다 칠한다', () => {
    for (const r of REGIONS) {
      const data = paintVillage({ map: villageMap(r.id), locked: () => false });
      expect(data.length).toBe(WIDTH * HEIGHT * 4);
      let empty = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] === 0) empty++;
      expect(empty, r.id).toBe(0);
    }
  });

  it('잠긴 출구는 그림이 달라진다', () => {
    const map = villageMap('acornVillage');
    const open = paintVillage({ map, locked: () => false });
    const shut = paintVillage({ map, locked: (p) => p.kind === 'exitNorth' });
    expect(Buffer.from(open).equals(Buffer.from(shut))).toBe(false);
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
