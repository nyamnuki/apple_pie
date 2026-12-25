import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import { noteBonusLast } from './again';
import { bonusesIn } from './bonus';
import { nextBonus, roomBonus } from './nextBonus';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
const all = LESSONS.map((l) => l.id);
const now = new Date(2026, 11, 25);
const played = (key: string) => store.set(key, '{"stage":0}');

describe('다 끝낸 뒤의 다음 놀이', () => {
  it('이 마을의 안 해 본 것, 오랜만인 것, 다른 마을의 안 해 본 것 차례로 권한다', () => {
    const here = bonusesIn('crystalCave');
    expect(nextBonus('crystalCave', all, null, now)).toEqual({ region: 'crystalCave', screen: here[0].screen });
    here.forEach((b) => played(b.key));
    noteBonusLast('coins', new Date(2026, 11, 10));
    expect(nextBonus('crystalCave', all, null, now)).toEqual({ region: 'crystalCave', screen: 'coins' });
    noteBonusLast('coins', now);
    expect(nextBonus('crystalCave', all, null, now)?.region).toBe('acornVillage');
    REGIONS.forEach((r) => bonusesIn(r.id).forEach((b) => played(b.key)));
    expect(nextBonus('crystalCave', all, null, now)).toBeNull();
  });

  it('아직 못 가는 마을의 놀이는 권하지 않는다', () => {
    bonusesIn('acornVillage').forEach((b) => played(b.key));
    expect(nextBonus('acornVillage', ['counting1'], null, now)).toBeNull();
  });

  it('내 방: 모두 해 봤으면 가장 오래전에 한 것', () => {
    expect(roomBonus('crystalCave', all, null, now)).toEqual(nextBonus('crystalCave', all, null, now));
    REGIONS.forEach((r) =>
      bonusesIn(r.id).forEach((b) => {
        played(b.key);
        noteBonusLast(b.screen, new Date(2026, 11, 24));
      }),
    );
    noteBonusLast('pie', new Date(2026, 11, 20));
    expect(roomBonus('crystalCave', all, null, now)).toEqual({ region: 'rainbowLake', screen: 'pie' });
    noteBonusLast('pie', now);
    expect(roomBonus('crystalCave', all, null, now)?.screen).not.toBe('pie');
  });
});
