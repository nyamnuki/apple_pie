import { DATE_KEY, dateKey } from '../../utils/dates';
import { readString, removeKey, writeString } from '../../services/storage/localStore';

// ===== 날마다 보너스 놀이를 몇 번 끝까지 했는지 =====
// 어른 화면 '이번 주 놀이' 막대에만 쓴다 (보너스 놀이만 한 날도 논 날로 보이게). 놀이 수·보상과는 관계없다.
// 게임 저장과 다른 칸(mathTown.bonusDays)에 '2026-12-24' → 횟수로 두고, 두 주가 지난 날은 지운다.

export const BONUS_DAYS_KEY = 'mathTown.bonusDays';
const KEEP_DAYS = 14;

export function readBonusDays(): Record<string, number> {
  try {
    const v = JSON.parse(readString(BONUS_DAYS_KEY) ?? 'null') as unknown;
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([day, n]) => DATE_KEY.test(day) && typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 1000)) as Record<string, number>;
  } catch {
    return {};
  }
}

export function addBonusDay(now = new Date()): void {
  const today = dateKey(now);
  const oldest = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEEP_DAYS + 1));
  const days = Object.fromEntries(Object.entries(readBonusDays()).filter(([day]) => day >= oldest));
  writeString(BONUS_DAYS_KEY, JSON.stringify({ ...days, [today]: (days[today] ?? 0) + 1 }));
}

export const clearBonusDays = () => removeKey(BONUS_DAYS_KEY);
