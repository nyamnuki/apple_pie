import { FURNITURE, getFurniture } from '../../data/furniture/furniture';
import { RESOURCES } from '../../data/resources/resources';
import { LESSONS } from '../../data/math/lessons';
import { getSticker } from '../../data/stickers/stickers';
import { PLAY_DAYS_KEPT, createInitialGameState, type GameState } from '../../app/gameState';
import { expectedBead, isBead, LEDGER_KEPT, type LedgerBlock } from '../../features/ledger/necklace';
import { DEFAULT_LAYOUT } from '../../features/room/roomState';
import { canPlace, canPlaceWall } from '../../features/room/placement';
import { isTint } from '../../features/room/tints';
import { canWear } from '../../features/outfits/outfits';
import { DATE_KEY } from '../../utils/dates';
import type { PlacedFurniture, RoomLayout, WallItem } from '../../types/furniture';
import { REGIONS } from '../../data/regions/regions';
import type { RegionId, ResourceBundle } from '../../types/resources';
import type { LessonId } from '../../types/math';
import { MAX_BOOST, MIN_BOOST, RECENT_KEPT, STREAK_TO_LEVEL_UP } from '../../features/math/variation';

// ===== 저장 데이터 검사 =====
// 저장본의 일부가 이상해도(없는 가구, 음수, 방 밖 위치 등) 그 부분만 버리고 나머지는 살린다.

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
// 0 이상 정수만 개수로 인정
const toCount = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 99999 ? v : 0);

export function sanitizeGame(raw: unknown): GameState {
  const base = createInitialGameState();
  if (!isObject(raw)) return base;

  const rawResources = isObject(raw.resources) ? raw.resources : {};
  const resources: ResourceBundle = {};
  for (const r of RESOURCES) {
    const n = toCount(rawResources[r.id]);
    if (n > 0) resources[r.id] = n;
  }

  const rawFurniture = isObject(raw.furniture) ? raw.furniture : {};
  const furniture: Record<string, number> = {};
  for (const f of FURNITURE) {
    // 처음부터 가진 가구는 최소 1개
    const n = Math.max(toCount(rawFurniture[f.id]), base.furniture[f.id] ?? 0);
    if (n > 0) furniture[f.id] = n;
  }

  const knownLessons = new Set<string>(LESSONS.map((l) => l.id));
  const completedLessons = Array.isArray(raw.completedLessons)
    ? [...new Set(raw.completedLessons.filter((id): id is LessonId => typeof id === 'string' && knownLessons.has(id)))]
    : [];

  // 놀이 기록 (없거나 이상하면 그 놀이만 버린다. 예전 저장본에는 없다)
  const rawStats = isObject(raw.lessonStats) ? raw.lessonStats : {};
  const lessonStats: GameState['lessonStats'] = {};
  for (const id of knownLessons as Set<LessonId>) {
    const s = rawStats[id];
    if (!isObject(s) || typeof s.lastPlayed !== 'string' || Number.isNaN(Date.parse(s.lastPlayed))) continue;
    const plays = toCount(s.plays);
    if (plays === 0) continue;
    // 도전 단계는 예전 저장본에 없다 (없으면 0). 천천히 단계는 -1
    const boost = s.boost === MIN_BOOST ? MIN_BOOST : Math.min(toCount(s.boost), MAX_BOOST);
    // 연달아 한 번에 맞힌 판 수 (예전 저장본에는 없다)
    const streak = Math.min(toCount(s.streak), STREAK_TO_LEVEL_UP);
    // 최근에 낸 문제 표시 ('p:…' / 'a:…' 짧은 글자만, 최근 것만)
    const recent = Array.isArray(s.recent) ? s.recent.filter((m): m is string => typeof m === 'string' && /^[pa]:[0-9a-z]{1,12}$/.test(m)).slice(-RECENT_KEPT) : [];
    lessonStats[id] = { plays, firstTry: Math.min(toCount(s.firstTry), plays), hints: Math.min(toCount(s.hints), plays * 3), lastPlayed: s.lastPlayed, ...(boost ? { boost } : {}), ...(streak ? { streak } : {}), ...(recent.length ? { recent } : {}) };
  }

  // 스티커 (예전 저장본에는 없다): 아는 스티커만, 겹치지 않게
  const stickers = Array.isArray(raw.stickers) ? [...new Set(raw.stickers.filter((id): id is string => typeof id === 'string' && Boolean(getSticker(id))))] : [];

  // 오늘의 문제 도장 (날짜 글자만, 겹치지 않게)
  // 도장 수가 그대로 화면의 개수와 황금 도토리 계산에 쓰이므로 넉넉히 남긴다 (이상하게 큰 파일만 막는다)
  const dailyDone = Array.isArray(raw.dailyDone) ? [...new Set(raw.dailyDone.filter((d): d is string => typeof d === 'string' && DATE_KEY.test(d)))].slice(-20000) : [];

  // 루루 옷 (예전 저장본에는 없다): 모은 스티커로 열린 옷만
  const rawOutfit = isObject(raw.outfit) ? raw.outfit : {};
  const outfit = {
    hat: canWear('hat', rawOutfit.hat, stickers.length) ? rawOutfit.hat : null,
    scarf: canWear('scarf', rawOutfit.scarf, stickers.length) ? rawOutfit.scarf : null,
  };

  // 날짜별 끝낸 놀이 수 (예전 저장본에는 없다): 날짜 글자와 1 이상 수만, 최근 60일
  const rawDays = isObject(raw.playDays) ? raw.playDays : {};
  const playDays: Record<string, number> = {};
  for (const day of Object.keys(rawDays).filter((d) => DATE_KEY.test(d)).sort().slice(-PLAY_DAYS_KEPT)) {
    const n = toCount(rawDays[day]);
    if (n > 0) playDays[day] = n;
  }

  // 보물 상자 (예전 저장본에는 없다). 모양이 깨진 칸만 버리고, 구슬이 재료와 어긋난 상자는 남긴다.
  // (앞 상자를 바꾸면 목걸이가 안 맞는 모습을 나중에 보여 주어야 하므로, 있는 구슬은 다시 계산해 고치지 않는다.)
  // 구슬이 없는 칸(버전 5 전의 도장 저장본)만 받은 재료로 구슬을 꿴다: gameSave.ts 의 4 → 5 이전.
  const ledger: LedgerBlock[] = [];
  if (Array.isArray(raw.ledger)) {
    for (const item of raw.ledger) {
      if (!isObject(item)) continue;
      const index = toCount(item.index);
      if (index < 1 || typeof item.date !== 'string' || !DATE_KEY.test(item.date)) continue;
      if (typeof item.lessonId !== 'string' || !knownLessons.has(item.lessonId)) continue;
      const rawMat = isObject(item.materials) ? item.materials : {};
      const materials: ResourceBundle = {};
      for (const r of RESOURCES) {
        const n = toCount(rawMat[r.id]);
        if (n > 0) materials[r.id] = n;
      }
      const lessonId = item.lessonId as LessonId;
      if (item.bead !== undefined && !isBead(item.bead)) continue;
      const bead = isBead(item.bead) ? item.bead : expectedBead({ materials, lessonId });
      ledger.push({ index, date: item.date, lessonId, materials, bead });
      if (ledger.length >= LEDGER_KEPT) break; // 목걸이의 시작을 남긴다
    }
  }

  const startRegion = typeof raw.startRegion === 'string' && REGIONS.some((r) => r.id === raw.startRegion) ? (raw.startRegion as RegionId) : null;

  // 천하제일 수학대회 메달 (버전 6부터): 아는 마을만, 겹치지 않게, 마을 순서대로
  const medalList = Array.isArray(raw.festivalMedals) ? raw.festivalMedals : [];
  const festivalMedals = REGIONS.map((r) => r.id).filter((id) => medalList.includes(id));

  return { resources, furniture, completedLessons, lessonStats, stickers, dailyDone, outfit, playDays, ledger, startRegion, festivalMedals };
}

export function sanitizeRoom(raw: unknown, game: GameState): RoomLayout {
  const source = isObject(raw) && Array.isArray(raw.placed) ? raw : DEFAULT_LAYOUT;
  const placed: PlacedFurniture[] = [];
  const usedUids = new Set<string>();

  for (const item of source.placed as unknown[]) {
    if (!isObject(item)) continue;
    const { uid, furnitureId, gx, gy, rotation, tint } = item;
    if (typeof uid !== 'string' || usedUids.has(uid) || typeof furnitureId !== 'string') continue;
    if (!Number.isInteger(gx) || !Number.isInteger(gy) || (rotation !== 0 && rotation !== 1)) continue;
    const def = getFurniture(furnitureId);
    if (!def || def.category === 'wallpaper') continue;
    // 가진 개수보다 많이 놓을 수 없다
    if (placed.filter((p) => p.furnitureId === furnitureId).length >= (game.furniture[furnitureId] ?? 0)) continue;
    // 방 밖이거나 다른 가구와 겹치면 뺀다
    if (!canPlace(placed, furnitureId, rotation, gx as number, gy as number)) continue;
    placed.push({ uid, furnitureId, gx: gx as number, gy: gy as number, rotation, ...(isTint(tint) ? { tint } : {}) });
    usedUids.add(uid);
  }

  // 벽 장식: 벽 이름·칸이 맞고, 가진 수 안에서, 겹치지 않는 것만
  const wallItems: WallItem[] = [];
  const rawWall = isObject(raw) && Array.isArray(raw.wallItems) ? (raw.wallItems as unknown[]) : [];
  for (const item of rawWall) {
    if (!isObject(item)) continue;
    const { uid, furnitureId, wall, slot } = item;
    if (typeof uid !== 'string' || usedUids.has(uid) || typeof furnitureId !== 'string') continue;
    if ((wall !== 'left' && wall !== 'right') || !Number.isInteger(slot)) continue;
    if (wallItems.filter((w) => w.furnitureId === furnitureId).length >= (game.furniture[furnitureId] ?? 0)) continue;
    if (!canPlaceWall(wallItems, furnitureId, wall, slot as number)) continue;
    wallItems.push({ uid, furnitureId, wall, slot: slot as number });
    usedUids.add(uid);
  }

  const wp = source.wallpaperId;
  const wallpaperId = typeof wp === 'string' && getFurniture(wp)?.category === 'wallpaper' && (game.furniture[wp] ?? 0) > 0 ? wp : null;
  return { placed, wallItems, wallpaperId };
}
