import { dateKey } from '../../utils/dates';
import { RESOURCES } from '../../data/resources/resources';
import { readString, removeKey, writeString } from '../../services/storage/localStore';
import type { BonusScreen } from '../../app/screens';
import type { RegionId, ResourceId } from '../../types/resources';
import { SCREENS, bonusesIn } from './bonus';

// ===== 보너스 놀이의 작은 선물 =====
// 수업은 끝날 때마다 재료를 주는데 보너스 놀이는 아무것도 주지 않아서, 방을 꾸미는 재미와 이어지지 않았다.
// 끝까지 하면 그 마을에서 흔히 나는 재료 하나를 준다. 놀이마다 하루에 한 번: 여러 놀이를 골고루 할수록 좋고, 쉬운 놀이 하나만 되풀이해 모으지는 않게.
//  - 맞힌 수와 상관없다 (수업의 재료와 같다)
//  - 오늘 선물을 준 놀이는 따로 된 칸(mathTown.bonusGift)에 적는다. 게임 저장에는 재료의 수만 늘어난다 (형식은 그대로)
export const BONUS_GIFT_KEY = 'mathTown.bonusGift';

export function giftFor(screen: BonusScreen): ResourceId | null {
  const region = [...new Set(RESOURCES.map((r): RegionId => r.region))].find((r) => bonusesIn(r).some((b) => b.screen === screen));
  return RESOURCES.find((r) => r.region === region && !r.rare)?.id ?? null;
}

// 오늘 선물을 준 놀이
export function giftedToday(now = new Date()): BonusScreen[] {
  try {
    const v = JSON.parse(readString(BONUS_GIFT_KEY) ?? 'null') as { date?: unknown; screens?: unknown } | null;
    if (v?.date !== dateKey(now) || !Array.isArray(v.screens)) return [];
    return v.screens.filter((s): s is BonusScreen => typeof s === 'string' && SCREENS.has(s));
  } catch {
    return [];
  }
}

// 오늘 처음이면 적고 true. 두 번 부르면 두 번째는 false (적지 못하는 기기에서는 주지 않는다: 끝없이 줄 수 있어서)
export function takeGift(screen: BonusScreen, now = new Date()): boolean {
  const given = giftedToday(now);
  if (given.includes(screen)) return false;
  return writeString(BONUS_GIFT_KEY, JSON.stringify({ date: dateKey(now), screens: [...given, screen] }));
}

export const clearBonusGift = () => removeKey(BONUS_GIFT_KEY);
