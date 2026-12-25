import type { BonusScreen } from '../../app/screens';
import { REGIONS } from '../../data/regions/regions';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';
import { isRegionOpen } from '../../utils/regions';
import { againIn, readBonusLast } from './again';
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

// 내 방에서 바로 여는 덤 놀이 하나: 위와 같은 차례로 고르고, 모두 해 봤으면 가장 오래전에 한 것 (언제 했는지 모르면 더 오래전으로 본다)
export function roomBonus(region: RegionId, completed: LessonId[], start: RegionId | null, now = new Date()): { region: RegionId; screen: BonusScreen } | null {
  const next = nextBonus(region, completed, start, now);
  if (next) return next;
  const last = readBonusLast();
  const open = REGIONS.filter((r) => isRegionOpen(r.id, completed, start)).flatMap((r) => bonusesIn(r.id).map((b) => ({ region: r.id, screen: b.screen, day: last[b.screen] ?? '' })));
  open.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return open[0] ? { region: open[0].region, screen: open[0].screen } : null;
}
