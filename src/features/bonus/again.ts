import { DATE_KEY, dateKey } from '../../utils/dates';
import { readString, removeKey, writeString } from '../../services/storage/localStore';
import type { BonusScreen } from '../../app/screens';
import type { RegionId } from '../../types/resources';
import { SCREENS, bonusesIn } from './bonus';

// ===== 오랜만에 다시 해 볼 덤 놀이 =====
// 배운 것은 며칠 띄어 다시 해 볼 때 오래 남는다. 수업은 복습 바구니가 챙기지만 덤 놀이는 한 번 하고 잊기 쉬웠다.
// 덤 놀이마다 마지막으로 끝까지 한 날을 따로 된 칸(mathTown.bonusLast)에 적어 두고,
// 마을마다 가장 오래된 하나에만 '다시 해 봐요'를 붙인다 (여러 개에 붙어 숙제처럼 보이지 않게).

export const BONUS_LAST_KEY = 'mathTown.bonusLast';
export const AGAIN_DAYS = 7;

export function readBonusLast(): Partial<Record<BonusScreen, string>> {
  try {
    const v = JSON.parse(readString(BONUS_LAST_KEY) ?? 'null') as unknown;
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([screen, day]) => SCREENS.has(screen) && typeof day === 'string' && DATE_KEY.test(day)));
  } catch {
    return {};
  }
}

export const noteBonusLast = (screen: BonusScreen, now = new Date()) => writeString(BONUS_LAST_KEY, JSON.stringify({ ...readBonusLast(), [screen]: dateKey(now) }));

// 이 마을에서 다시 해 볼 덤 놀이 하나. 언제 했는지 모르는 것(이 칸이 생기기 전에 한 것)은 부르지 않는다
export function againIn(region: RegionId, now = new Date()): BonusScreen | null {
  const last = readBonusLast();
  const line = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - AGAIN_DAYS));
  const old = bonusesIn(region)
    .map((b) => ({ screen: b.screen, day: last[b.screen] }))
    .filter((b): b is { screen: BonusScreen; day: string } => b.day !== undefined && b.day <= line)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return old[0]?.screen ?? null;
}

export const clearBonusLast = () => removeKey(BONUS_LAST_KEY);
