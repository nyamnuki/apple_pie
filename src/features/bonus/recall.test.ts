import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BONUS_MISSED_KEY, MAX_BACK, recallMissed, rememberMissed, sameShape } from './missed';
import type { BonusScreen } from '../../app/screens';
import { graphRounds } from '../graph/graph';
import { starTargets } from '../starLine/starLine';
import { boardRounds } from '../numberBoard/numberBoard';
import { basketRounds } from '../fillBaskets/fillBaskets';
import { frogRounds } from '../frog/frog';
import { balanceRounds } from '../balance/balance';
import { quickRounds } from '../quick/quick';
import { coinRounds } from '../coins/coins';
import { coverRounds } from '../cover/cover';
import { blockRounds } from '../blocks/blocks';
import { clockRounds } from '../setClock/setClock';
import { pondRounds } from '../evenPonds/evenPonds';
import { sizeRounds } from '../sizes/sizes';
import { cubeRounds } from '../cubes/cubes';
import { cardsRounds } from '../cards/cards';
import { trainRounds } from '../train/train';
import { rulerRounds } from '../ruler/ruler';
import { pieRounds } from '../pie/pie';
import { pieceRounds } from '../piece/piece';
import { tableRounds } from '../table/table';
import { wingRounds } from '../butterfly/butterfly';
import { hearRounds } from '../hearNumber/hearNumber';
import { walkRounds } from '../duckWalk/duckWalk';
import { solidRounds } from '../solids/solids';
import { storyRounds } from '../story/story';

const box = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) });

const GAMES: Partial<Record<BonusScreen, (stage: number) => readonly unknown[]>> = {
  graph: graphRounds,
  starLine: starTargets,
  numberBoard: boardRounds,
  fillBaskets: basketRounds,
  frog: frogRounds,
  balance: balanceRounds,
  quick: quickRounds,
  coins: coinRounds,
  cover: coverRounds,
  blocks: blockRounds,
  setClock: clockRounds,
  evenPonds: pondRounds,
  sizes: sizeRounds,
  story: storyRounds,
  cubes: cubeRounds,
  solids: solidRounds,
  duckWalk: walkRounds,
  hearNumber: hearRounds,
  butterfly: wingRounds,
  table: tableRounds,
  piece: pieceRounds,
  pie: pieRounds,
  ruler: rulerRounds,
  train: trainRounds,
  cards: cardsRounds,
};

describe('못 맞힌 문제를 다음에 열 때까지 기억하기', () => {
  beforeEach(() => box.clear());

  it.each(Object.entries(GAMES))('%s: 못 맞힌 문제를 적어 두고, 다음에 열 때 그대로 한 번만 꺼낸다', (id, make) => {
    const screen = id as BonusScreen;
    for (const stage of [0, 1, 2]) {
      const set = make(stage);
      rememberMissed(screen, stage, set);
      expect(recallMissed(screen, stage, set)).toEqual(JSON.parse(JSON.stringify(set.slice(0, MAX_BACK))));
      expect(recallMissed(screen, stage, set)).toEqual([]);
    }
  });

  it('단계가 달라졌거나 다 맞혔으면 내지 않고, 놀이마다 따로 기억한다', () => {
    const set = coverRounds(1);
    rememberMissed('cover', 1, set);
    rememberMissed('coins', 0, coinRounds(0));
    expect(recallMissed('cover', 2, coverRounds(2))).toEqual([]);
    rememberMissed('coins', 0, []);
    expect(box.get(BONUS_MISSED_KEY)).toBe('{}');
  });

  it('망가진 값이나 생김새가 다른 옛 문제는 버린다', () => {
    const fresh = coverRounds(0);
    for (const text of ['x', '3', '[]', '{"cover":3}', '{"cover":{"stage":0}}', '{"cover":{"stage":0,"list":[null,5,"a",{"total":"7"},{}]}}']) {
      box.set(BONUS_MISSED_KEY, text);
      expect(recallMissed('cover', 0, fresh)).toEqual([]);
    }
    expect(sameShape({ a: 1, b: [1] }, { b: [2], a: 3 })).toBe(true);
    expect(sameShape({ a: 1 }, { a: '1' })).toBe(false);
    expect(sameShape([1], [1, 2])).toBe(false);
  });
});
