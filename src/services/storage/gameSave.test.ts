import { beforeEach, describe, expect, it } from 'vitest';
import { BACKUP_APP, BACKUP_KEY, SAVE_KEY, SCHEMA_VERSION, backupText, loadGame, parseSave, readSavedAt, saveGame } from './gameSave';
import { createInitialGameState } from '../../app/gameState';
import { LEDGER_KEPT, nextLedgerBlock, verifyLedger, type LedgerBlock } from '../../features/ledger/necklace';
import { STICKERS } from '../../data/stickers/stickers';
import { DEFAULT_LAYOUT } from '../../features/room/roomState';

// 저장·불러오기·복구·버전 변환. 브라우저 저장소(localStorage)를 메모리로 흉내 낸다.
class MemoryStorage {
  data = new Map<string, string>();
  blocked = false;
  getItem(k: string) {
    if (this.blocked) throw new Error('blocked');
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.blocked) throw new DOMException('blocked', 'SecurityError');
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}
let store: MemoryStorage;
beforeEach(() => {
  store = new MemoryStorage();
  (globalThis as unknown as { localStorage: MemoryStorage }).localStorage = store;
});
const put = (value: unknown) => store.data.set(SAVE_KEY, typeof value === 'string' ? value : JSON.stringify(value));
const v1Save = {
  schemaVersion: 1,
  savedAt: '2026-01-01T00:00:00Z',
  game: { resources: { acorn: 4 }, furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1 }, completedLessons: ['counting1'] },
  room: { placed: [{ uid: 'b', furnitureId: 'leafBed', gx: 0, gy: 0, rotation: 0 }, { uid: 't', furnitureId: 'toyChest', gx: 3, gy: 3, rotation: 0 }], wallpaperId: null },
};

describe('정상', () => {
  it('저장본이 없으면 처음 상태 (new)', () => {
    expect(loadGame()).toEqual({ game: createInitialGameState(), room: DEFAULT_LAYOUT, status: 'new' });
  });

  it('저장한 것을 그대로 불러온다', () => {
    const game = { ...createInitialGameState(), resources: { acorn: 2, goldenAcorn: 1 }, completedLessons: ['counting1' as const] };
    const room = { ...DEFAULT_LAYOUT, wallItems: [{ uid: 'f', furnitureId: 'leafFrame', wall: 'left' as const, slot: 1 }] };
    game.furniture = { ...game.furniture, leafFrame: 1 };
    expect(saveGame(game, room)).toBe(true);
    const saved = JSON.parse(store.data.get(SAVE_KEY)!);
    expect(saved.schemaVersion).toBe(SCHEMA_VERSION);
    expect(readSavedAt()).toBeInstanceOf(Date);
    expect(loadGame()).toEqual({ game, room, status: 'loaded' });
  });
});

describe('버전 변환', () => {
  it('버전 1 저장본은 벽 장식을 빈 목록으로 채워 그대로 살린다', () => {
    put(v1Save);
    const r = loadGame();
    expect(r.status).toBe('loaded');
    expect(r.room.wallItems).toEqual([]);
    expect(r.room.placed.map((p) => p.uid)).toEqual(['b', 't']);
    expect(r.game.resources).toEqual({ acorn: 4 });
    expect(r.game.completedLessons).toEqual(['counting1']);
    expect(r.game.ledger).toEqual([]);
  });

  it('버전 2 저장본은 빈 도토리 장부를 달고 진행 상황을 살린다', () => {
    put({
      schemaVersion: 2,
      savedAt: 'x',
      game: { resources: { acorn: 4 }, furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1 }, completedLessons: ['counting1'] },
      room: { placed: [], wallItems: [], wallpaperId: null },
    });
    const r = loadGame();
    expect(r.status).toBe('loaded');
    expect(r.game.ledger).toEqual([]);
    expect(r.game.resources).toEqual({ acorn: 4 });
    expect(r.game.completedLessons).toEqual(['counting1']);
  });

  it('모르는(더 새로운) 버전은 새로 시작하고 원래 내용을 보관한다', () => {
    put({ ...v1Save, schemaVersion: 99 });
    expect(loadGame().status).toBe('recovered');
    expect(store.data.get(BACKUP_KEY)).toContain('"schemaVersion":99');
  });
});

describe('손상 데이터 복구', () => {
  it.each([['깨진 글자', '{oops'], ['객체가 아님', '42'], ['null', 'null'], ['버전 없음', '{"game":{}}']])('%s → 새로 시작 + 보관', (_, raw) => {
    put(raw);
    const r = loadGame();
    expect(r.status).toBe('recovered');
    expect(r.game).toEqual(createInitialGameState());
    expect(store.data.get(BACKUP_KEY)).toBe(raw);
  });

  it('일부만 이상하면 그 부분만 버린다', () => {
    put({
      schemaVersion: 2,
      savedAt: 'x',
      game: { resources: { acorn: -5, apple: 3.5, goldenAcorn: 2, fake: 9 }, furniture: { toyChest: 2, unknownThing: 3, leafBed: 0, leafFrame: 1 }, completedLessons: ['counting1', 'nope', 'counting1'] },
      room: {
        placed: [
          { uid: 'b', furnitureId: 'leafBed', gx: 0, gy: 0, rotation: 0 },
          { uid: 't1', furnitureId: 'toyChest', gx: 9, gy: 9, rotation: 0 },
          { uid: 't2', furnitureId: 'toyChest', gx: 3, gy: 3, rotation: 0 },
          { uid: 't3', furnitureId: 'toyChest', gx: 4, gy: 4, rotation: 0 },
          { uid: 't4', furnitureId: 'toyChest', gx: 5, gy: 5, rotation: 0 },
          { uid: 'f', furnitureId: 'flowerPot', gx: 1, gy: 1, rotation: 0 },
          { uid: 'r', furnitureId: 'mushroomLamp', gx: 2, gy: 0, rotation: 7 },
        ],
        wallItems: [
          { uid: 'w1', furnitureId: 'leafFrame', wall: 'right', slot: 2 }, // 창문 자리
          { uid: 'w2', furnitureId: 'leafFrame', wall: 'left', slot: 1 },
          { uid: 'w3', furnitureId: 'leafFrame', wall: 'left', slot: 3 }, // 가진 수(1) 초과
          { uid: 'b', furnitureId: 'acornGarland', wall: 'up', slot: 0 }, // 잘못된 벽
        ],
        wallpaperId: 'woodlandWallpaper', // 갖지 않음
      },
    });
    const r = loadGame();
    expect(r.status).toBe('loaded');
    expect(r.game.resources).toEqual({ goldenAcorn: 2 });
    expect(r.game.furniture).toEqual({ leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 2, leafFrame: 1 });
    expect(r.game.completedLessons).toEqual(['counting1']);
    expect(r.room.placed.map((p) => p.uid)).toEqual(['b', 't2', 't3']);
    expect(r.room.wallItems.map((w) => w.uid)).toEqual(['w2']);
    expect(r.room.wallpaperId).toBeNull();
  });
});

describe('놀이 기록', () => {
  const at = '2026-10-25T09:00:00.000Z';
  it('예전 저장본(기록 없음)은 빈 기록으로 불러온다', () => {
    put(v1Save);
    expect(loadGame().game.lessonStats).toEqual({});
  });

  it('맞는 기록은 살리고, 이상한 기록은 그 놀이만 버린다', () => {
    put({
      schemaVersion: SCHEMA_VERSION,
      savedAt: at,
      game: {
        ...createInitialGameState(),
        lessonStats: {
          counting1: { plays: 3, firstTry: 2, hints: 1, lastPlayed: at, boost: 1, streak: 1 },
          addition1: { plays: 2, firstTry: 9, hints: 99, lastPlayed: at, streak: 7 }, // 횟수보다 많으면 줄인다, 연달아 맞힌 수는 2까지
          comparing1: { plays: -1, firstTry: 0, hints: 0, lastPlayed: at }, // 음수
          difference1: { plays: 2, firstTry: 0, hints: 4, lastPlayed: at, boost: -1 }, // 천천히 단계
          patterns1: { plays: 2, firstTry: 0, hints: 4, lastPlayed: at, boost: -7 }, // 이상한 도전 단계는 0
          subtraction1: { plays: 1, firstTry: 0, hints: 0, lastPlayed: 'yesterday' }, // 날짜가 아님
          noSuchLesson: { plays: 1, firstTry: 0, hints: 0, lastPlayed: at },
        },
      },
      room: DEFAULT_LAYOUT,
    });
    expect(loadGame().game.lessonStats).toEqual({
      counting1: { plays: 3, firstTry: 2, hints: 1, lastPlayed: at, boost: 1, streak: 1 },
      addition1: { plays: 2, firstTry: 2, hints: 6, lastPlayed: at, streak: 2 },
      difference1: { plays: 2, firstTry: 0, hints: 4, lastPlayed: at, boost: -1 },
      patterns1: { plays: 2, firstTry: 0, hints: 4, lastPlayed: at },
    });
  });
});

describe('스티커', () => {
  it('예전 저장본은 빈 도감, 모르는 스티커·겹친 스티커는 버린다', () => {
    put(v1Save);
    expect(loadGame().game.stickers).toEqual([]);
    put({ schemaVersion: SCHEMA_VERSION, savedAt: 'x', game: { ...createInitialGameState(), stickers: ['apple', 'apple', 'dragon', 7, 'moon'] }, room: DEFAULT_LAYOUT });
    expect(loadGame().game.stickers).toEqual(['apple', 'moon']);
  });
});

describe('루루 옷', () => {
  it('예전 저장본은 아무것도 안 입음, 안 열린 옷·모르는 옷은 벗긴다', () => {
    put(v1Save);
    expect(loadGame().game.outfit).toEqual({ hat: null, scarf: null });
    const stickers = ['apple', 'acorn', 'flower', 'ladybug'];
    put({ schemaVersion: SCHEMA_VERSION, savedAt: 'x', game: { ...createInitialGameState(), stickers, outfit: { hat: 'acornCap', scarf: 'berryScarf' } }, room: DEFAULT_LAYOUT });
    expect(loadGame().game.outfit).toEqual({ hat: 'acornCap', scarf: null });
    put({ schemaVersion: SCHEMA_VERSION, savedAt: 'x', game: { ...createInitialGameState(), stickers, outfit: { hat: 'cape', scarf: 3 } }, room: DEFAULT_LAYOUT });
    expect(loadGame().game.outfit).toEqual({ hat: null, scarf: null });
  });
});

describe('가구 색', () => {
  it('색 1·2 는 남기고, 이상한 값은 원래 색으로 (예전 저장본은 그대로)', () => {
    put(v1Save);
    expect(loadGame().room.placed.every((p) => p.tint === undefined)).toBe(true);
    const placed = [
      { uid: 'b', furnitureId: 'leafBed', gx: 0, gy: 0, rotation: 0, tint: 2 },
      { uid: 'r', furnitureId: 'petalRug', gx: 2, gy: 2, rotation: 0, tint: 7 },
      { uid: 'l', furnitureId: 'mushroomLamp', gx: 2, gy: 0, rotation: 0, tint: '1' },
    ];
    put({ schemaVersion: SCHEMA_VERSION, savedAt: 'x', game: createInitialGameState(), room: { ...DEFAULT_LAYOUT, placed } });
    const loaded = loadGame().room.placed;
    expect(loaded.find((p) => p.uid === 'b')?.tint).toBe(2);
    expect(loaded.find((p) => p.uid === 'r')).not.toHaveProperty('tint');
    expect(loaded.find((p) => p.uid === 'l')).not.toHaveProperty('tint');
  });
});

describe('도토리 장부 저장', () => {
  const grown = () => {
    let ledger: LedgerBlock[] = [];
    ledger = [...ledger, nextLedgerBlock(ledger, { date: '2026-10-26', lessonId: 'counting1', materials: { acorn: 3, apple: 1 } })];
    ledger = [...ledger, nextLedgerBlock(ledger, { date: '2026-10-27', lessonId: 'addition1', materials: { apple: 1, acorn: 2 } })];
    return ledger;
  };

  it('이어 붙인 상자를 저장하면 같은 목걸이가 돌아온다', () => {
    const ledger = grown();
    const game = { ...createInitialGameState(), ledger };
    expect(saveGame(game, DEFAULT_LAYOUT)).toBe(true);
    expect(loadGame().game.ledger).toEqual(ledger);
    expect(verifyLedger(loadGame().game.ledger)).toEqual([]);
  });

  it('구슬이 어긋난 상자는 지우지 않고 다시 꿰지도 않으며, 깨진 칸만 버린다', () => {
    const [block] = grown();
    const tampered = { ...block, materials: { apple: 9 } };
    put({
      schemaVersion: SCHEMA_VERSION,
      savedAt: 'x',
      game: {
        ...createInitialGameState(),
        ledger: [tampered, { index: 'no' }, null, { ...block, lessonId: 'nope', index: 9 }, { ...block, index: 2, bead: 'not-a-bead' }],
      },
      room: DEFAULT_LAYOUT,
    });
    const loaded = loadGame().game.ledger;
    expect(loaded).toEqual([tampered]);
    expect(loaded[0].bead).toBe('acorn'); // 꿰어 둔 구슬 그대로 (재료는 사과로 바뀜)
    expect(verifyLedger(loaded)).toEqual([1]);
  });

  it('버전 4 저장본의 도장 상자는 받은 재료로 구슬을 다시 꿰고, 상자·날짜·재료는 그대로 남는다', () => {
    const old = [
      { index: 1, date: '2026-10-26', lessonId: 'counting1', materials: { acorn: 3, apple: 1, goldenAcorn: 1 }, prevStamp: '1L1L1L1L', stamp: '2A7D4R1L' },
      { index: 2, date: '2026-10-27', lessonId: 'patterns1', materials: { glowBranch: 2, moonDew: 1 }, prevStamp: '2A7D4R1L', stamp: '6L5P2A7D' },
      { index: 3, date: '2026-10-27', lessonId: 'counting1', materials: {}, prevStamp: '6L5P2A7D', stamp: '1L1L1L1L' },
    ];
    put({ schemaVersion: 4, savedAt: 'x', game: { ...createInitialGameState(), ledger: old }, room: DEFAULT_LAYOUT });
    const r = loadGame();
    expect(r.status).toBe('loaded');
    expect(r.game.ledger).toEqual([
      { index: 1, date: '2026-10-26', lessonId: 'counting1', materials: { acorn: 3, apple: 1, goldenAcorn: 1 }, bead: 'acorn' },
      { index: 2, date: '2026-10-27', lessonId: 'patterns1', materials: { glowBranch: 2, moonDew: 1 }, bead: 'glowBranch' },
      { index: 3, date: '2026-10-27', lessonId: 'counting1', materials: {}, bead: 'acorn' }, // 재료가 없던 칸은 그 마을 첫 재료
    ]);
    expect(verifyLedger(r.game.ledger)).toEqual([]);
    expect(JSON.stringify(r.game.ledger)).not.toContain('stamp');
  });

  // 보물 상자 화면을 뺀 뒤에도(2026-12-28) 상자가 든 예전 저장본과 백업 파일에서 아무것도 사라지지 않는다
  it('상자가 든 저장본과 백업을 불러와도 재료·가구·스티커·끝낸 놀이·장부가 그대로다', () => {
    const old = {
      ...createInitialGameState(),
      resources: { acorn: 5, apple: 1, goldenAcorn: 2 },
      furniture: { ...createInitialGameState().furniture, toyChest: 1 },
      completedLessons: ['counting1' as const, 'addition1' as const],
      stickers: STICKERS.slice(0, 3).map((s) => s.id),
      dailyDone: ['2026-10-26'],
      playDays: { '2026-10-26': 1, '2026-10-27': 1 },
      ledger: grown(),
    };
    const file = { savedAt: 'x', game: old, room: DEFAULT_LAYOUT };
    for (const schemaVersion of [5, SCHEMA_VERSION]) {
      put({ ...file, schemaVersion });
      expect(loadGame()).toEqual({ game: old, room: DEFAULT_LAYOUT, status: 'loaded' });
      expect(parseSave(JSON.stringify({ ...file, schemaVersion, app: BACKUP_APP }))).toEqual({ game: old, room: DEFAULT_LAYOUT });
    }
  });

  it('너무 긴 파일은 사슬의 시작 쪽만 남긴다', () => {
    const one = nextLedgerBlock([], { date: '2026-10-26', lessonId: 'counting1', materials: { acorn: 1 } });
    const ledger = Array.from({ length: LEDGER_KEPT + 1 }, (_, i) => ({ ...one, index: i + 1 }));
    put({ schemaVersion: SCHEMA_VERSION, savedAt: 'x', game: { ...createInitialGameState(), ledger }, room: DEFAULT_LAYOUT });
    const loaded = loadGame().game.ledger;
    expect(loaded).toHaveLength(LEDGER_KEPT);
    expect(loaded[0].index).toBe(1);
    expect(loaded[LEDGER_KEPT - 1].index).toBe(LEDGER_KEPT);
  });
});

describe('백업 파일', () => {
  it('백업 글을 다시 읽으면 같은 진행 상황', () => {
    const game = { ...createInitialGameState(), resources: { acorn: 3 }, completedLessons: ['counting1' as const], stickers: ['apple'] };
    const text = backupText(game, DEFAULT_LAYOUT);
    expect(JSON.parse(text)).toMatchObject({ app: 'math-town', schemaVersion: SCHEMA_VERSION });
    expect(parseSave(text)).toEqual({ game, room: DEFAULT_LAYOUT });
  });

  it('옛 버전 백업도 변환해서 읽고, 저장본이 아닌 파일은 거절한다', () => {
    expect(parseSave(JSON.stringify(v1Save))?.game.completedLessons).toEqual(['counting1']);
    for (const bad of ['', 'hello', '[]', '{}', '{"game": 3}', JSON.stringify({ ...v1Save, schemaVersion: 99 })]) expect(parseSave(bad), bad).toBeNull();
    // 다른 앱이 만든 파일은 거절하고, 앱 이름이 없는 기기 저장본은 그대로 읽는다
    expect(parseSave(JSON.stringify({ ...v1Save, app: 'other-game' }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...v1Save, app: BACKUP_APP }))?.game.completedLessons).toEqual(['counting1']);
  });
});

describe('저장이 막힌 브라우저', () => {
  it('처음 상태로 시작하고(unavailable), 저장은 실패를 알려준다', () => {
    store.blocked = true;
    expect(loadGame().status).toBe('unavailable');
    expect(saveGame(createInitialGameState(), DEFAULT_LAYOUT)).toBe(false);
    expect(readSavedAt()).toBeNull();
  });
});

describe('천하제일 수학대회 메달 (버전 6)', () => {
  it('버전 5 저장본은 빈 메달 목록을 달고 진행 상황은 그대로', () => {
    put({ schemaVersion: 5, savedAt: 'x', game: { ...createInitialGameState(), completedLessons: ['counting1', 'comparing1'], festivalMedals: undefined }, room: DEFAULT_LAYOUT });
    const r = loadGame();
    expect(r.status).toBe('loaded');
    expect(r.game.festivalMedals).toEqual([]);
    expect(r.game.completedLessons).toEqual(['counting1', 'comparing1']);
  });

  it('버전 1 저장본도 차례로 바꿔 빈 메달 목록이 된다', () => {
    put(v1Save);
    const r = loadGame();
    expect(r.status).toBe('loaded');
    expect(r.game.festivalMedals).toEqual([]);
  });

  it('받은 메달은 저장했다가 그대로 불러오고, 모르는 마을·겹친 메달은 버리고 마을 순서로', () => {
    saveGame({ ...createInitialGameState(), festivalMedals: ['acornVillage', 'crystalCave'] }, DEFAULT_LAYOUT);
    expect(loadGame().game.festivalMedals).toEqual(['acornVillage', 'crystalCave']);
    put({ schemaVersion: SCHEMA_VERSION, savedAt: 'x', game: { ...createInitialGameState(), festivalMedals: ['crystalCave', 'dragonLand', 'acornVillage', 'crystalCave', 3] }, room: DEFAULT_LAYOUT });
    expect(loadGame().game.festivalMedals).toEqual(['acornVillage', 'crystalCave']);
  });
});
