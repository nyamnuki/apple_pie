import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { BLOCKS, BONUS_OF, BUTTERFLY, CARDS, TRAIN, RULER, PIE, PIECE, TABLE, COINS, COVER, CUBES, DOTS, DUCK_WALK, FROG, GRAPH, HEAR_NUMBER, SET_CLOCK, SIZES, SOLIDS, STORY, TRACE, bonusesIn, bonusFromBackup, bonusPlayed, bonusStage, bonusStages, clearBonus, freshBonusRegions, restoreBonus } from './bonus';
import { QUICK_KEY, writeStage as writeQuick } from '../quick/quick';
import { TEN_PAIRS_KEY, writeStage as writeTen } from '../tenPairs/tenPairs';
import { NUMBER_BOARD_KEY, writeStage as writeBoard } from '../numberBoard/numberBoard';
import { EVEN_PONDS_KEY, writeStage as writePonds } from '../evenPonds/evenPonds';
import { FILL_BASKETS_KEY, writeStage as writeFill } from '../fillBaskets/fillBaskets';
import { BALANCE_KEY, writeStage as writeBalance } from '../balance/balance';
import { REGIONS } from '../../data/regions/regions';
import { TRACE_KEY, writeStage as writeTrace } from '../trace/trace';
import { DOTS_KEY, writeStage as writeDots } from '../dots/dots';
import { COVER_KEY, writeStage as writeCover } from '../cover/cover';
import { COINS_KEY, writeStage as writeCoins } from '../coins/coins';
import { FROG_KEY, writeStage as writeFrog } from '../frog/frog';
import { SET_CLOCK_KEY, writeStage as writeClock } from '../setClock/setClock';
import { GRAPH_KEY, writeStage as writeGraph } from '../graph/graph';
import { SIZES_KEY, writeStage as writeSizes } from '../sizes/sizes';
import { BLOCKS_KEY, writeStage as writeBlocks } from '../blocks/blocks';
import { CUBES_KEY, writeStage as writeCubes } from '../cubes/cubes';
import { DUCK_WALK_KEY, writeStage as writeDuckWalk } from '../duckWalk/duckWalk';
import { CARDS_KEY, writeStage as writeCards } from '../cards/cards';
import { TRAIN_KEY, writeStage as writeTrain } from '../train/train';
import { RULER_KEY, writeStage as writeRuler } from '../ruler/ruler';
import { PIE_KEY, writeStage as writePie } from '../pie/pie';
import { PIECE_KEY, writeStage as writePiece } from '../piece/piece';
import { TABLE_KEY, writeStage as writeTable } from '../table/table';
import { BUTTERFLY_KEY, writeStage as writeButterfly } from '../butterfly/butterfly';
import { HEAR_NUMBER_KEY, writeStage as writeHearNumber } from '../hearNumber/hearNumber';
import { SOLIDS_KEY, writeStage as writeSolids } from '../solids/solids';
import { STORY_KEY, writeStage as writeStory } from '../story/story';
import { STAR_LINE_KEY, writeStage as writeStar } from '../starLine/starLine';

describe('보너스 놀이', () => {
  beforeEach(() => store.clear());

  it('기억 칸 이름이 놀이마다 쓰는 이름과 같다', () => {
    expect(BONUS_OF.acornVillage?.key).toBe(QUICK_KEY);
    expect(BONUS_OF.sunnyMeadow?.key).toBe(TEN_PAIRS_KEY);
    expect(BONUS_OF.moonlightForest?.key).toBe(STAR_LINE_KEY);
    expect(BONUS_OF.crystalCave?.key).toBe(BALANCE_KEY);
    expect(BONUS_OF.windyHill?.key).toBe(NUMBER_BOARD_KEY);
    expect(BONUS_OF.rainbowLake?.key).toBe(EVEN_PONDS_KEY);
    expect(BONUS_OF.appleOrchard?.key).toBe(FILL_BASKETS_KEY);
    expect(Object.keys(BONUS_OF)).toHaveLength(REGIONS.length); // 마을마다 하나씩
    expect(TRACE.key).toBe(TRACE_KEY);
    expect(DOTS.key).toBe(DOTS_KEY);
    expect(COVER.key).toBe(COVER_KEY);
    expect(COINS.key).toBe(COINS_KEY);
    expect(FROG.key).toBe(FROG_KEY);
    expect(SET_CLOCK.key).toBe(SET_CLOCK_KEY);
    expect(GRAPH.key).toBe(GRAPH_KEY);
    expect(SIZES.key).toBe(SIZES_KEY);
    expect(BLOCKS.key).toBe(BLOCKS_KEY);
    expect(STORY.key).toBe(STORY_KEY);
    expect(CUBES.key).toBe(CUBES_KEY);
    expect(SOLIDS.key).toBe(SOLIDS_KEY);
    expect(DUCK_WALK.key).toBe(DUCK_WALK_KEY);
    expect(HEAR_NUMBER.key).toBe(HEAR_NUMBER_KEY);
    expect(BUTTERFLY.key).toBe(BUTTERFLY_KEY);
    expect(TABLE.key).toBe(TABLE_KEY);
    expect(PIECE.key).toBe(PIECE_KEY);
    expect(PIE.key).toBe(PIE_KEY);
    expect(RULER.key).toBe(RULER_KEY);
    expect(TRAIN.key).toBe(TRAIN_KEY);
    expect(CARDS.key).toBe(CARDS_KEY);
    expect(REGIONS.map((r) => bonusesIn(r.id).length)).toEqual([4, 4, 4, 4, 4, 4, 4]); // 도토리 마을에는 '숫자 따라 그리기'와 '데굴데굴 모양', 달빛 숲에는 '바구니 속 도토리'와 '나비 날개 똑같이', 수정 동굴에는 '동전으로 딱 맞게', 햇살 들판에는 '개구리 입은 어느 쪽?'과 '블록 더미 세기', 무지개 호수에는 '시계 맞추기'와 '아기 오리 길 찾기', 사과 과수원에는 '과수원 그래프'와 '번호 사과 따기', 바람 언덕에는 '점 이어 그림 그리기'와 '이야기 셈'이 더 있다
  });

  it('어른 화면의 단계는 1부터, 안 해 봤거나 망가진 값은 없음', () => {
    expect(bonusStage('crystalCave')).toBeNull();
    writeBalance(0);
    expect(bonusStage('crystalCave')).toBe(1);
    writeBalance(2);
    expect(bonusStage('crystalCave')).toBe(3);
    localStorage.setItem(BALANCE_KEY, 'oops');
    expect(bonusStage('crystalCave')).toBeNull();
    expect(bonusStage('rainbowLake')).toBeNull();
  });

  it('끝까지 한 번 하면 해 본 놀이가 되고, 지우면 다시 처음으로', () => {
    expect(freshBonusRegions()).toEqual(['acornVillage', 'moonlightForest', 'crystalCave', 'sunnyMeadow', 'windyHill', 'rainbowLake', 'appleOrchard']);
    writeStar(0);
    expect(bonusPlayed('moonlightForest')).toBe(true);
    expect(bonusPlayed('rainbowLake')).toBe(false);
    writeQuick(1);
    writeTen(2);
    writeBalance(1);
    writeBoard(0);
    writePonds(0);
    writeFill(0);
    // 덤 놀이가 하나 더 있는 마을은 그것까지 해 봐야 빠진다
    expect(freshBonusRegions()).toEqual(['acornVillage', 'moonlightForest', 'crystalCave', 'sunnyMeadow', 'windyHill', 'rainbowLake', 'appleOrchard']);
    localStorage.setItem('mathTown.save', 'keep');
    writeTrace(2);
    writeDots(1);
    writeCover(1);
    writeCoins(1);
    writeFrog(1);
    writeClock(1);
    writeGraph(1);
    writeSizes(1);
    writeBlocks(1);
    writeStory(1);
    writeCubes(1);
    writeSolids(1);
    writeDuckWalk(1);
    writeHearNumber(1);
    writeButterfly(1);
    writeTable(1);
    writePiece(1);
    writePie(1);
    writeRuler(1);
    writeTrain(1);
    writeCards(1);
    expect(freshBonusRegions()).toEqual([]);
    clearBonus();
    expect(localStorage.getItem(TRACE_KEY)).toBeNull();
    expect(localStorage.getItem(DOTS_KEY)).toBeNull();
    expect(localStorage.getItem(COVER_KEY)).toBeNull();
    expect(localStorage.getItem(COINS_KEY)).toBeNull();
    expect(localStorage.getItem(FROG_KEY)).toBeNull();
    expect(localStorage.getItem(SET_CLOCK_KEY)).toBeNull();
    expect(localStorage.getItem(GRAPH_KEY)).toBeNull();
    expect(localStorage.getItem(SIZES_KEY)).toBeNull();
    expect(localStorage.getItem(BLOCKS_KEY)).toBeNull();
    expect(localStorage.getItem(STORY_KEY)).toBeNull();
    expect(localStorage.getItem(CUBES_KEY)).toBeNull();
    expect(localStorage.getItem(SOLIDS_KEY)).toBeNull();
    expect(localStorage.getItem(DUCK_WALK_KEY)).toBeNull();
    expect(localStorage.getItem(HEAR_NUMBER_KEY)).toBeNull();
    expect(localStorage.getItem(BUTTERFLY_KEY)).toBeNull();
    expect(localStorage.getItem(TABLE_KEY)).toBeNull();
    expect(localStorage.getItem(PIECE_KEY)).toBeNull();
    expect(localStorage.getItem(PIE_KEY)).toBeNull();
    expect(localStorage.getItem(RULER_KEY)).toBeNull();
    expect(localStorage.getItem(TRAIN_KEY)).toBeNull();
    expect(localStorage.getItem(CARDS_KEY)).toBeNull();
    expect(freshBonusRegions()).toHaveLength(7);
    expect(localStorage.getItem('mathTown.save')).toBe('keep');
  });

  it('백업 파일에 단계를 담고, 다른 기기에서 그대로 되살린다', () => {
    writeQuick(2);
    writeStar(0);
    writeTrace(1);
    writeDots(3);
    const file = JSON.stringify({ app: 'math-town', bonus: bonusStages() });
    expect(JSON.parse(file).bonus).toEqual({ acornVillage: 2, moonlightForest: 0, trace: 1, dots: 3 });
    store.clear();
    writeBalance(1); // 새 기기에서 잠깐 해 본 것은 파일의 기록으로 바뀐다
    restoreBonus(bonusFromBackup(file));
    expect(bonusStages()).toEqual({ acornVillage: 2, moonlightForest: 0, trace: 1, dots: 3 });
  });

  it('단계가 없는 옛 백업이면 이 기기의 단계를 그대로 두고, 이상한 값은 버린다', () => {
    writeQuick(1);
    for (const old of ['{"game":{}}', 'oops', 'null', '{"bonus":[1]}', '{"bonus":3}']) {
      expect(bonusFromBackup(old), old).toBeNull();
      restoreBonus(bonusFromBackup(old));
    }
    expect(bonusStages()).toEqual({ acornVillage: 1 });
    expect(bonusFromBackup('{"bonus":{"acornVillage":-1,"crystalCave":1.5,"windyHill":"2","rainbowLake":99,"nowhere":1,"appleOrchard":1}}')).toEqual({ appleOrchard: 1 });
  });
});
