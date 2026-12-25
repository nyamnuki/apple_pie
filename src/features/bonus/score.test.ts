import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BONUS_SCORE_KEY, clearBonusScores, hardestBonus, noteBonusScore, readBonusScores } from './score';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});

describe('덤 놀이를 지난번에 어떻게 했는지', () => {
  it('놀이마다 마지막 판만 기억하고, 지우면 남지 않는다', () => {
    expect(readBonusScores()).toEqual({});
    noteBonusScore('coins', 2, 5);
    noteBonusScore('graph', 4, 4);
    noteBonusScore('coins', 5, 5);
    expect(readBonusScores()).toEqual({ coins: { first: 5, of: 5 }, graph: { first: 4, of: 4 } });
    clearBonusScores();
    expect(store.size).toBe(0);
  });

  it('가장 어려워한 놀이: 반도 못 맞힌 것 가운데 가장 적게 맞힌 것, 해 본 놀이만', () => {
    const yes = () => true;
    noteBonusScore('coins', 3, 5);
    expect(hardestBonus(yes)).toBeNull();
    noteBonusScore('graph', 1, 4);
    noteBonusScore('frog', 1, 6);
    expect(hardestBonus(yes)).toBe('frog');
    expect(hardestBonus((s) => s !== 'frog')).toBe('graph');
  });

  it('망가진 값은 버린다', () => {
    for (const bad of ['', 'x', '[]', '5', 'null']) {
      store.set(BONUS_SCORE_KEY, bad);
      expect(readBonusScores()).toEqual({});
    }
    store.set(BONUS_SCORE_KEY, '{"coins":{"first":6,"of":5},"frog":{"first":-1,"of":6},"dots":3,"blocks":null,"sizes":{"first":"2","of":5},"nowhere":{"first":1,"of":5},"cover":{"first":0,"of":5}}');
    expect(readBonusScores()).toEqual({ cover: { first: 0, of: 5 } });
  });
});
