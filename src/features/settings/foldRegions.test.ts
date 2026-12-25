import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REGIONS } from '../../data/regions/regions';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });

import { foldRegions } from './foldRegions';

const ids = REGIONS.map((r) => r.id);
const stat = (lastPlayed: string) => ({ plays: 1, firstTry: 1, hints: 0, lastPlayed });
const open = (stats: Parameters<typeof foldRegions>[1] = {}) => {
  const folds = foldRegions(ids, stats);
  return ids.filter((id) => folds[id].open);
};

describe('놀이별 기록 접어 두기', () => {
  beforeEach(() => store.clear());

  it('아무것도 안 했으면 첫 마을만 편다', () => {
    expect(open()).toEqual(['acornVillage']);
    expect(foldRegions(ids, {}).crystalCave).toMatchObject({ done: 0 });
  });

  it('가장 최근에 논 마을을 편다 (보너스 놀이도 친다)', () => {
    const stats = { counting1: stat('2026-12-01T09:00:00.000Z'), tens1: stat('2026-12-20T09:00:00.000Z') };
    expect(open(stats)).toEqual(['crystalCave']);
    store.set('mathTown.frog', '{"stage":1}');
    store.set('mathTown.bonusLast', '{"frog":"2026-12-24"}');
    expect(open(stats)).toEqual(['sunnyMeadow']);
    expect(foldRegions(ids, stats).sunnyMeadow.done).toBe(1);
  });

  it('집에서 같이 해 볼 것이 있는 마을도 편다', () => {
    store.set('mathTown.coins', '{"stage":0}');
    store.set('mathTown.bonusScore', '{"coins":{"first":1,"of":5}}');
    expect(open({ counting1: stat('2026-12-20T09:00:00.000Z') })).toEqual(['acornVillage', 'crystalCave']);
  });
});
