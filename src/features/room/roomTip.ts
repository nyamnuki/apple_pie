import { FURNITURE } from '../../data/furniture/furniture';
import { REGIONS } from '../../data/regions/regions';
import { canAfford, lockedRegionOf } from '../../utils/bundles';
import { isRegionOpen, regionProgress } from '../../utils/regions';
import type { RegionId } from '../../types/resources';
import type { GameState } from '../../app/gameState';
import type { RoomLayout } from '../../types/furniture';
import type { TranslationKey } from '../../i18n';

// 방에서 루루가 하는 말: 지금 상황에서 아이가 다음에 하면 좋은 것 하나.
// name / region 은 번역 키 (화면에서 번역해서 문장에 넣는다)
export type RoomTip = { key: TranslationKey; nameKey?: TranslationKey; regionKey?: TranslationKey };

const COZY: TranslationKey[] = ['room.tips.cozy1', 'room.tips.cozy2', 'room.tips.cozy3'];

export function roomTip(game: GameState, layout: RoomLayout, now = new Date(), freshBonus: readonly RegionId[] = [], bonusDays: readonly string[] = []): RoomTip {
  // 1) 아직 놀이를 하나도 안 했다
  if (game.completedLessons.length === 0) return { key: 'room.tips.firstGame' };

  // 1-1) 며칠 만에 돌아왔다: 반갑게 맞는다 (오래 쉬었다고 탓하지 않는다. 놀이를 하나 하면 다음 말로 넘어간다)
  if (daysAway(game, now, bonusDays) >= AWAY_DAYS) return { key: 'room.tips.welcomeBack' };

  // 2) 새로 열렸는데 아직 안 가 본 마을
  const fresh = REGIONS.find((r) => r.unlock.type !== 'always' && isRegionOpen(r.id, game.completedLessons, game.startRegion) && regionProgress(r.id, game.completedLessons).done === 0);
  if (fresh) return { key: 'room.tips.newRegion', regionKey: fresh.nameKey };

  // 3) 가방에 있는데 방에 안 놓은 가구 (벽지 제외)
  const unplaced = FURNITURE.find((f) => leftInBag(game, layout, f.id) > 0);
  if (unplaced) return { key: 'room.tips.place', nameKey: unplaced.nameKey };

  // 4) 지금 재료로 만들 수 있는 가구 (아직 없는 것부터)
  const craftable = craftableNow(game).sort((a, b) => (game.furniture[a.id] ?? 0) - (game.furniture[b.id] ?? 0))[0];
  if (craftable) return { key: 'room.tips.canCraft', nameKey: craftable.nameKey };

  // 5) 그 밖에: 놀이 횟수에 따라 돌아가며 다정한 말.
  //    열린 마을에 아직 안 해 본 보너스 놀이가 있으면 두 번에 한 번은 알려 준다 (늘 조르지는 않게)
  const plays = Object.values(game.lessonStats).reduce((n, s) => n + (s?.plays ?? 0), 0);
  const bonus = REGIONS.find((r) => freshBonus.includes(r.id) && isRegionOpen(r.id, game.completedLessons, game.startRegion));
  if (bonus && plays % 2 === 0) return { key: 'room.tips.bonus', regionKey: bonus.nameKey };
  return { key: COZY[plays % COZY.length] };
}

// 마지막으로 놀이를 한 날부터 오늘까지 며칠 (기록이 없으면 0).
// 놀이 기록, 오늘의 문제 도장, 날마다 끝낸 놀이 수, 덤 놀이를 한 날 가운데 가장 늦은 날 (오늘의 문제나 덤 놀이만 한 날도 왔던 날이다)
export const AWAY_DAYS = 3;
export function daysAway(game: Pick<GameState, 'lessonStats'> & Partial<Pick<GameState, 'dailyDone' | 'playDays'>>, now: Date, bonusDays: readonly string[] = []): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const fromKey = (k: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
  };
  const days = [
    ...Object.values(game.lessonStats).map((s) => (s ? Date.parse(s.lastPlayed) : NaN)).filter(Number.isFinite).map((t) => day(new Date(t))),
    ...(game.dailyDone ?? []).map(fromKey),
    ...bonusDays.map(fromKey),
    ...Object.entries(game.playDays ?? {}).filter(([, n]) => n > 0).map(([k]) => fromKey(k)),
  ].filter(Number.isFinite);
  if (days.length === 0) return 0;
  return Math.max(0, Math.round((day(now) - Math.max(...days)) / 86_400_000));
}

// 가방에 있는데 방에 안 놓은 그 가구 수 (벽지 제외)
function leftInBag(game: GameState, layout: RoomLayout, id: string): number {
  const f = FURNITURE.find((x) => x.id === id);
  if (!f || f.category === 'wallpaper') return 0;
  const inRoom = (f.category === 'wall' ? layout.wallItems : layout.placed).filter((p) => p.furnitureId === f.id).length;
  return Math.max(0, (game.furniture[f.id] ?? 0) - inRoom);
}

// 지금 재료로 만들 수 있는 가구 (잠긴 마을 재료가 필요한 것은 빼고)
function craftableNow(game: GameState) {
  return FURNITURE.filter(
    (f) => f.unlockCondition.type === 'recipe' && canAfford(game.resources, f.unlockCondition.cost) && !lockedRegionOf(f.unlockCondition.cost, game.completedLessons, game.startRegion),
  );
}

// ===== 방 메뉴 단추의 작은 수 표시 =====
// 아이 게임에서 흔한 '할 수 있는 것이 생겼어요' 표시. 루루의 말(위)은 한 가지만 말하므로, 단추에도 수를 붙인다.
// 방 꾸미기: 가방에 있는데 아직 방에 안 놓은 가구 수 (놓으면 줄어든다)
export function unplacedCount(game: GameState, layout: RoomLayout): number {
  return FURNITURE.reduce((n, f) => n + leftInBag(game, layout, f.id), 0);
}

// 공방: 지금 재료로 만들 수 있는데 아직 하나도 없는 가구 수 (이미 있는 가구를 또 만들 수 있는 것은 세지 않는다: 늘 떠 있지 않게)
export function newCraftableCount(game: GameState): number {
  return newCraftable(game).length;
}

// 공방 종류 탭의 점: 새로 만들 수 있는 가구 목록 (위 수와 같은 기준)
export function newCraftable(game: GameState) {
  return craftableNow(game).filter((f) => (game.furniture[f.id] ?? 0) === 0);
}
