import type { BonusScreen } from '../../app/screens';
import { REGIONS } from '../../data/regions/regions';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';
import { isRegionOpen } from '../../utils/regions';
import { againIn } from './again';
import { bonusesIn, playedAt } from './bonus';

// 보상 화면 '다음 놀이': 안 끝낸 수업이 없을 때 권할 덤 놀이 하나.
// 이 마을의 안 해 본 것 → 이 마을의 오랜만인 것(again.ts) → 열린 다른 마을의 안 해 본 것. 없으면 null (버튼을 보여 주지 않는다)
export function nextBonus(region: RegionId, completed: LessonId[], start: RegionId | null, now = new Date()): { region: RegionId; screen: BonusScreen } | null {
  const fresh = (r: RegionId) => bonusesIn(r).find((b) => !playedAt(b.key))?.screen;
  const here = fresh(region) ?? againIn(region, now);
  if (here) return { region, screen: here };
  for (const r of REGIONS) {
    const screen = isRegionOpen(r.id, completed, start) ? fresh(r.id) : undefined;
    if (screen) return { region: r.id, screen };
  }
  return null;
}
