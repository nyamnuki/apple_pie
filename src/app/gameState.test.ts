import { sceneMark } from '../features/math/variation';
import { necklaceOf, verifyLedger } from '../features/ledger/necklace';
import { dateKey } from '../utils/dates';
import { describe, expect, it } from 'vitest';
import { createInitialGameState, gameReducer, rewardFor, type GameState, nextBoost, nextChallenge } from './gameState';
import { getLesson } from '../data/math/lessons';
import type { MathLesson } from '../types/math';

// 보상과 가구 만들기 규칙
const counting = getLesson('counting1'); // 보상: 도토리 3 + 사과 1, 처음 보너스: 황금 도토리 1
const patterns = getLesson('patterns1'); // 달빛 숲 레슨
const AT = '2026-10-25T09:00:00.000Z';
const finish = (lesson: MathLesson, wrongTries = 0, at = AT) => ({ type: 'completeLesson' as const, lesson, wrongTries, at });

describe('처음 상태', () => {
  it('재료 없음, 처음부터 가진 가구 4개, 끝낸 놀이 없음', () => {
    const s = createInitialGameState();
    expect(s.resources).toEqual({});
    expect(s.furniture).toEqual({ leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1 });
    expect(s.completedLessons).toEqual([]);
    expect(s.ledger).toEqual([]);
  });
});

describe('보상 정책', () => {
  it('처음 끝내면 기본 보상 + 처음 보너스, 다시 하면 기본 보상만', () => {
    let s = createInitialGameState();
    expect(rewardFor(counting, s)).toEqual({ rewards: { acorn: 3, apple: 1 }, bonus: { goldenAcorn: 1 }, sticker: 'apple' });
    s = gameReducer(s, finish(counting));
    expect(s.resources).toEqual({ acorn: 3, apple: 1, goldenAcorn: 1 });
    expect(rewardFor(counting, s)).toEqual({ rewards: { acorn: 3, apple: 1 }, bonus: {}, sticker: 'acorn' });
    s = gameReducer(s, finish(counting));
    expect(s.resources).toEqual({ acorn: 6, apple: 2, goldenAcorn: 1 });
    expect(s.completedLessons).toEqual(['counting1']); // 같은 놀이는 한 번만 기록
  });

  it('놀이마다 처음 보너스는 따로 받는다', () => {
    let s = gameReducer(createInitialGameState(), finish(counting));
    s = gameReducer(s, finish(getLesson('addition1')));
    expect(s.resources.goldenAcorn).toBe(2);
  });
});

describe('스티커 도감', () => {
  it('끝낼 때마다 그 마을의 다음 스티커를 한 장씩, 다 모으면 더 주지 않는다', () => {
    let s = createInitialGameState();
    for (let i = 0; i < 8; i++) s = gameReducer(s, finish(counting));
    expect(s.stickers).toEqual(['apple', 'acorn', 'flower', 'ladybug', 'butterfly', 'frog']);
    expect(rewardFor(counting, s).sticker).toBeNull();
  });

  it('마을마다 따로 모은다', () => {
    let s = gameReducer(createInitialGameState(), finish(counting));
    s = gameReducer(s, finish(patterns));
    expect(s.stickers).toEqual(['apple', 'moon']);
  });
});

describe('오늘의 문제 도장', () => {
  it('같은 날은 한 번, 도장 3개마다 황금 도토리 1개', () => {
    let s = createInitialGameState();
    for (const d of ['2026-10-01', '2026-10-02', '2026-10-02', '2026-10-03']) s = gameReducer(s, { type: 'dailyDone', date: d });
    expect(s.dailyDone).toHaveLength(3);
    expect(s.resources.goldenAcorn).toBe(1);
    for (const d of ['2026-10-04', '2026-10-05']) s = gameReducer(s, { type: 'dailyDone', date: d });
    expect(s.resources.goldenAcorn).toBe(1);
    s = gameReducer(s, { type: 'dailyDone', date: '2026-10-06' });
    expect(s.resources.goldenAcorn).toBe(2);
  });
});

describe('루루 옷장', () => {
  const withStickers = (n: number): GameState => ({ ...createInitialGameState(), stickers: Array.from({ length: n }, (_, i) => `s${i}`) });

  it('처음에는 아무것도 입지 않는다', () => {
    expect(createInitialGameState().outfit).toEqual({ hat: null, scarf: null });
  });

  it('스티커로 열린 옷만, 맞는 자리에만 입는다', () => {
    const s = withStickers(7);
    expect(gameReducer(s, { type: 'wear', slot: 'hat', id: 'acornCap' }).outfit).toEqual({ hat: 'acornCap', scarf: null });
    expect(gameReducer(s, { type: 'wear', slot: 'scarf', id: 'berryScarf' }).outfit.scarf).toBe('berryScarf');
    expect(gameReducer(s, { type: 'wear', slot: 'hat', id: 'flowerCrown' })).toBe(s); // 11장 필요
    expect(gameReducer(s, { type: 'wear', slot: 'scarf', id: 'acornCap' })).toBe(s); // 모자는 목에 안 된다
    expect(gameReducer(s, { type: 'wear', slot: 'hat', id: 'crown' })).toBe(s);
    const worn = gameReducer(s, { type: 'wear', slot: 'hat', id: 'acornCap' });
    expect(gameReducer(worn, { type: 'wear', slot: 'hat', id: null }).outfit.hat).toBeNull();
  });
});

describe('놀이 기록 (부모 화면)', () => {
  it('끝낼 때마다 횟수·한 번에 맞힘·본 힌트·마지막 시각을 쌓는다', () => {
    let s = gameReducer(createInitialGameState(), finish(counting, 0, AT));
    // 한 판 한 번에 맞힌 것만으로는 도전 단계가 오르지 않는다 (연달아 맞힌 수만 1)
    expect(s.lessonStats.counting1).toMatchObject({ plays: 1, firstTry: 1, hints: 0, lastPlayed: AT, boost: 0, streak: 1 });
    expect(s.lessonStats.counting1?.recent).toEqual([sceneMark('p', counting.predict), sceneMark('a', counting.apply)]);
    s = gameReducer(s, finish(counting, 2, '2026-10-26T10:00:00.000Z'));
    expect(s.lessonStats.counting1).toMatchObject({ plays: 2, firstTry: 1, hints: 2, lastPlayed: '2026-10-26T10:00:00.000Z', boost: -1 });
    expect(s.lessonStats.counting1?.streak).toBeUndefined();
    // 힌트는 3단계까지만 있으므로 한 판에 3개까지만 센다
    s = gameReducer(s, finish(counting, 5));
    expect(s.lessonStats.counting1?.hints).toBe(5);
    expect(s.lessonStats.addition1).toBeUndefined();
  });

  it('도전 단계: 두 판 연달아 한 번에 맞히면 +1 (3까지), 한 번 틀리면 그대로, 두 번 이상 틀리면 -1 (천천히 단계 -1 까지)', () => {
    let s = createInitialGameState();
    const boost = () => s.lessonStats.counting1?.boost;
    // [틀린 횟수, 그 판 뒤의 도전 단계]
    for (const [wrong, want] of [[0, 0], [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3], [0, 3], [1, 3], [0, 3], [2, 2], [3, 1], [5, 0], [2, -1], [2, -1], [0, -1], [0, 0]] as const) {
      s = gameReducer(s, finish(counting, wrong, AT));
      expect(boost()).toBe(want);
    }
    expect(nextBoost(undefined, 0)).toBe(0);
    expect(nextBoost(undefined, 0, 1)).toBe(1);
  });

  it('도전 단계: 한 번에 맞힌 판 사이에 틀린 판이 끼면 처음부터 다시 센다 (찍어서 한 번 맞혀도 오르지 않는다)', () => {
    expect(nextChallenge({}, 0)).toEqual({ boost: 0, streak: 1 });
    expect(nextChallenge({ boost: 0, streak: 1 }, 0)).toEqual({ boost: 1, streak: 0 });
    expect(nextChallenge({ boost: 1, streak: 1 }, 1)).toEqual({ boost: 1, streak: 0 });
    expect(nextChallenge({ boost: 1, streak: 1 }, 2)).toEqual({ boost: 0, streak: 0 });
    expect(nextChallenge({ boost: 3, streak: 1 }, 0)).toEqual({ boost: 3, streak: 2 });
    // 0 에서 두 번 이상 못 맞히면 (틀린 답 + 힌트 단추) 천천히 단계로, 거기서 두 판 연달아 맞히면 다시 0
    expect(nextChallenge({ boost: 0 }, 2)).toEqual({ boost: -1, streak: 0 });
    expect(nextChallenge({ boost: -1 }, 3)).toEqual({ boost: -1, streak: 0 });
    expect(nextChallenge({ boost: -1, streak: 1 }, 0)).toEqual({ boost: 0, streak: 0 });
    // 맞힘 → 틀림 → 맞힘 은 오르지 않는다
    let c = nextChallenge({}, 0);
    c = nextChallenge(c, 1);
    c = nextChallenge(c, 0);
    expect(c).toEqual({ boost: 0, streak: 1 });
  });

  it('날짜별 끝낸 놀이 수 (기기 날짜), 최근 60일만', () => {
    let s = gameReducer(createInitialGameState(), finish(counting, 0, new Date(2026, 9, 26, 9).toISOString()));
    s = gameReducer(s, finish(counting, 0, new Date(2026, 9, 26, 20).toISOString()));
    s = gameReducer(s, finish(counting, 0, new Date(2026, 9, 27, 8).toISOString()));
    expect(s.playDays).toEqual({ '2026-10-26': 2, '2026-10-27': 1 });
    for (let d = 1; d <= 70; d++) s = gameReducer(s, finish(counting, 0, new Date(2027, 0, d, 12).toISOString()));
    expect(Object.keys(s.playDays)).toHaveLength(60);
    expect(s.playDays['2026-10-26']).toBeUndefined();
  });

  it('지우기 하면 기록도 사라진다', () => {
    const s = gameReducer(gameReducer(createInitialGameState(), finish(counting)), { type: 'reset' });
    expect(s.lessonStats).toEqual({});
  });
});

describe('도토리 장부', () => {
  it('놀이를 끝내면 보물 상자 하나가 붙고 목걸이에 구슬 하나가 늘며, 다시 하면 그 뒤에 이어진다', () => {
    const s = gameReducer(createInitialGameState(), finish(counting));
    expect(s.ledger).toHaveLength(1);
    expect(s.ledger[0]).toMatchObject({
      index: 1,
      date: dateKey(new Date(AT)),
      lessonId: 'counting1',
      materials: { acorn: 3, apple: 1, goldenAcorn: 1 },
      bead: 'acorn',
    });
    expect(verifyLedger(s.ledger)).toEqual([]);
    const again = gameReducer(s, finish(counting));
    expect(again.ledger).toHaveLength(2);
    expect(again.ledger[1]).toMatchObject({ index: 2, lessonId: 'counting1', materials: { acorn: 3, apple: 1 }, bead: 'acorn' });
    expect(necklaceOf(again.ledger, 2)).toEqual(['acorn', 'acorn']);
    expect(verifyLedger(again.ledger)).toEqual([]);
  });

  it('오늘의 문제 도장과 가구 만들기는 상자를 늘리지 않는다', () => {
    let s = gameReducer(createInitialGameState(), finish(counting));
    s = gameReducer(s, finish(counting));
    s = gameReducer(s, { type: 'dailyDone', date: '2026-10-26' });
    s = gameReducer(s, { type: 'craft', furnitureId: 'forestBookshelf' });
    expect(s.furniture.forestBookshelf).toBe(1);
    expect(s.ledger).toHaveLength(2);
  });
});

describe('가구 만들기', () => {
  const withResources = (resources: GameState['resources'], completedLessons: GameState['completedLessons'] = []): GameState => ({
    ...createInitialGameState(),
    resources,
    completedLessons,
  });

  it('재료가 충분하면 재료가 줄고 가구가 1개 늘어난다', () => {
    const s = gameReducer(withResources({ acorn: 5, apple: 2 }), { type: 'craft', furnitureId: 'forestBookshelf' });
    expect(s.resources).toEqual({ acorn: 1, apple: 0 });
    expect(s.furniture.forestBookshelf).toBe(1);
  });

  it('재료가 모자라면 아무것도 바뀌지 않는다 (같은 상태)', () => {
    const before = withResources({ acorn: 3, apple: 2 });
    expect(gameReducer(before, { type: 'craft', furnitureId: 'forestBookshelf' })).toBe(before);
  });

  it('아직 열리지 않은 마을의 재료가 필요하면 재료가 있어도 만들 수 없다', () => {
    const locked = withResources({ glowBranch: 5, moonDew: 5, acorn: 5 }, ['counting1']);
    expect(gameReducer(locked, { type: 'craft', furnitureId: 'moonLantern' })).toBe(locked);
    const open = withResources({ glowBranch: 5, moonDew: 5 }, ['counting1', 'comparing1']);
    expect(gameReducer(open, { type: 'craft', furnitureId: 'moonLantern' }).furniture.moonLantern).toBe(1);
  });

  it('처음부터 가진 가구나 없는 가구는 만들 수 없다', () => {
    const s = withResources({ acorn: 99, apple: 99 });
    expect(gameReducer(s, { type: 'craft', furnitureId: 'leafBed' })).toBe(s);
    expect(gameReducer(s, { type: 'craft', furnitureId: 'ghostSofa' })).toBe(s);
  });

  it('지우기는 처음 상태로', () => {
    const s = gameReducer(withResources({ acorn: 5 }, ['counting1']), { type: 'reset' });
    expect(s).toEqual(createInitialGameState());
  });

  it('달빛 숲 레슨 보상은 달빛 숲 재료', () => {
    expect(rewardFor(patterns, createInitialGameState())).toEqual({ rewards: { glowBranch: 2 }, bonus: { moonDew: 1 }, sticker: 'moon' });
  });
});

describe('천하제일 수학대회 메달', () => {
  it('무대를 끝내면 그 마을 메달 하나, 다시 해도 하나, 마을 순서대로', () => {
    let s = createInitialGameState();
    s = gameReducer(s, { type: 'festivalMedal', region: 'crystalCave' });
    s = gameReducer(s, { type: 'festivalMedal', region: 'acornVillage' });
    const again = gameReducer(s, { type: 'festivalMedal', region: 'acornVillage' });
    expect(again).toBe(s);
    expect(s.festivalMedals).toEqual(['acornVillage', 'crystalCave']);
    // 재료·놀이 기록은 바뀌지 않는다 (메달은 보상과 따로)
    expect(s.resources).toEqual({});
    expect(s.completedLessons).toEqual([]);
  });
});
