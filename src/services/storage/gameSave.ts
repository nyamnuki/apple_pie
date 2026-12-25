import { readString, writeString, isStorageAvailable } from './localStore';
import { sanitizeGame, sanitizeRoom } from './sanitize';
import { createInitialGameState, type GameState } from '../../app/gameState';
import { DEFAULT_LAYOUT } from '../../features/room/roomState';
import type { RoomLayout } from '../../types/furniture';
import type { ResourceBundle } from '../../types/resources';
import { beadOf } from '../../features/ledger/necklace';

// ===== 게임 저장 =====
// 언어 설정(mathTown.locale)과는 다른 칸에 저장한다.
export const SAVE_KEY = 'mathTown.save';
export const BACKUP_KEY = 'mathTown.save.backup'; // 읽을 수 없던 저장본을 버리지 않고 보관하는 칸
export const SCHEMA_VERSION = 6;
export const BACKUP_APP = 'math-town'; // 백업 파일에만 붙는 앱 이름 (기기 저장본에는 없다)

// 저장 데이터의 모양 (schemaVersion 이 바뀌면 아래 MIGRATIONS 에 변환 방법을 추가한다)
export interface SaveData {
  schemaVersion: number;
  savedAt: string; // 저장 시각 (ISO 형식)
  game: GameState;
  room: RoomLayout;
}

// 옛 버전 저장본을 다음 버전 모양으로 바꾸는 방법.
// 버전을 올릴 때마다 '이전 번호: 변환 방법' 을 한 줄씩 추가한다.
type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migration> = {
  // 1 → 2: 벽 장식(wallItems)이 생겼다. 옛 저장본에는 벽 장식이 없으므로 빈 목록으로.
  1: (data) => {
    const room = typeof data.room === 'object' && data.room !== null ? data.room : {};
    return { ...data, schemaVersion: 2, room: { ...room, wallItems: [] } };
  },
  // 2 → 3: 도토리 사슬 장부(ledger)가 생겼다. 옛 저장본에는 상자가 없으므로 빈 목록으로.
  2: (data) => {
    const game = typeof data.game === 'object' && data.game !== null ? data.game : {};
    const ledger = Array.isArray((game as { ledger?: unknown }).ledger) ? (game as { ledger: unknown[] }).ledger : [];
    return { ...data, schemaVersion: 3, game: { ...game, ledger } };
  },
  // 3 → 4: 시작할 마을. 옛 저장본은 놀이로만 연다.
  3: (data) => {
    const game = typeof data.game === 'object' && data.game !== null ? data.game : {};
    const startRegion = (game as { startRegion?: unknown }).startRegion ?? null;
    return { ...data, schemaVersion: 4, game: { ...game, startRegion } };
  },
  // 4 → 5: 상자 도장(숨은 계산으로 만든 구슬 4개 그림)이 구슬 목걸이로 바뀌었다.
  // 옛 도장 그림은 목걸이 구슬로 바꿀 수 없으므로 버리고, 상자마다 저장된 '받은 재료'로 구슬을 다시 꿴다
  // (가장 많이 받은 재료: features/ledger/necklace.ts beadOf). 상자 수·날짜·놀이·재료는 그대로 남는다.
  // 재료가 이상한 칸은 여기서 구슬을 정하지 않고 sanitize 가 고르거나 버린다.
  4: (data) => {
    const game = typeof data.game === 'object' && data.game !== null ? (data.game as Record<string, unknown>) : {};
    const ledger = Array.isArray(game.ledger)
      ? game.ledger.map((item) => {
          if (typeof item !== 'object' || item === null || Array.isArray(item)) return item;
          const { prevStamp: _prev, stamp: _stamp, ...rest } = item as Record<string, unknown>;
          const materials = typeof rest.materials === 'object' && rest.materials !== null ? (rest.materials as ResourceBundle) : {};
          const bead = beadOf(Object.fromEntries(Object.entries(materials).filter(([, n]) => typeof n === 'number' && Number.isFinite(n))) as ResourceBundle);
          return bead ? { ...rest, bead } : rest;
        })
      : [];
    return { ...data, schemaVersion: 5, game: { ...game, ledger } };
  },
  // 5 → 6: 천하제일 수학대회 메달(festivalMedals)이 생겼다. 옛 저장본은 아직 받은 메달이 없으므로 빈 목록으로.
  5: (data) => {
    const game = typeof data.game === 'object' && data.game !== null ? (data.game as Record<string, unknown>) : {};
    const festivalMedals = Array.isArray(game.festivalMedals) ? game.festivalMedals : [];
    return { ...data, schemaVersion: 6, game: { ...game, festivalMedals } };
  },
};

// 불러온 결과: loaded(정상) / new(처음) / recovered(망가져서 새로 시작) / unavailable(저장 불가 브라우저)
export type LoadStatus = 'loaded' | 'new' | 'recovered' | 'unavailable';

export interface LoadResult {
  game: GameState;
  room: RoomLayout;
  status: LoadStatus;
}

const fresh = (status: LoadStatus): LoadResult => ({ game: createInitialGameState(), room: DEFAULT_LAYOUT, status });

function migrate(data: Record<string, unknown>): Record<string, unknown> | null {
  let current = data;
  while (typeof current.schemaVersion === 'number' && current.schemaVersion < SCHEMA_VERSION) {
    const step = MIGRATIONS[current.schemaVersion];
    if (!step) return null;
    current = step(current);
  }
  return current.schemaVersion === SCHEMA_VERSION ? current : null; // 모르는(더 새로운) 버전은 읽지 않는다
}

export function loadGame(): LoadResult {
  if (!isStorageAvailable()) return fresh('unavailable');
  const text = readString(SAVE_KEY);
  if (text === null) return fresh('new');

  try {
    const parsed = parseSave(text);
    if (!parsed) throw new Error('unreadable');
    return { ...parsed, status: 'loaded' };
  } catch {
    // 읽을 수 없는 저장본: 지우지 않고 보관해 둔 뒤 새로 시작한다
    writeString(BACKUP_KEY, text);
    return fresh('recovered');
  }
}

// 저장 글(JSON)을 읽어 검사한다: 버전 변환 → 이상한 부분 버리기. 읽을 수 없으면 null.
// 기기 안 저장본과 백업 파일이 같은 규칙을 쓴다.
export function parseSave(text: string): { game: GameState; room: RoomLayout } | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.game !== 'object' || record.game === null) return null;
    // 기기 저장본에는 app 이 없다. 백업 파일에 다른 앱 이름이 있으면 거절한다.
    if (record.app !== undefined && record.app !== BACKUP_APP) return null;
    const data = migrate(record);
    if (!data) return null;
    const game = sanitizeGame(data.game);
    return { game, room: sanitizeRoom(data.room, game) };
  } catch {
    return null;
  }
}

// 백업 파일 내용 (어른 설정 → 파일로 저장). 서버로 보내지 않고 기기에 파일로만 내려받는다.
// bonus: 보너스 놀이의 단계 (features/bonus/bonus.ts). 게임 저장과 다른 칸이라 파일에만 덧붙인다. 옛 버전 앱은 모르는 칸이라 그냥 지나친다
export function backupText(game: GameState, room: RoomLayout, bonus?: Record<string, number>, records?: Record<string, string>): string {
  return JSON.stringify({ app: BACKUP_APP, schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), game, room, bonus, records }, null, 2);
}

export function saveGame(game: GameState, room: RoomLayout): boolean {
  const data: SaveData = { schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), game, room };
  return writeString(SAVE_KEY, JSON.stringify(data));
}

// 마지막 저장 시각 (설정 화면 표시용). 없으면 null
export function readSavedAt(): Date | null {
  try {
    const savedAt = JSON.parse(readString(SAVE_KEY) ?? 'null')?.savedAt;
    const date = typeof savedAt === 'string' ? new Date(savedAt) : null;
    return date && !Number.isNaN(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}
