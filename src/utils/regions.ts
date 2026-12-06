import { REGIONS, getRegion } from '../data/regions/regions';
import { LESSONS } from '../data/math/lessons';
import type { LessonId } from '../types/math';
import type { RegionId } from '../types/resources';

// 마을에서 끝낸 놀이 수 / 전체 놀이 수
export function regionProgress(regionId: RegionId, completed: LessonId[]) {
  const lessons = LESSONS.filter((l) => l.region === regionId);
  return { done: lessons.filter((l) => completed.includes(l.id)).length, total: lessons.length };
}

// 마을이 지금 열려 있는지 (끝낸 놀이로 계산)
export function isRegionOpen(regionId: RegionId, completed: LessonId[]): boolean {
  const { unlock } = getRegion(regionId);
  if (unlock.type === 'always') return true;
  return regionProgress(unlock.region, completed).done >= unlock.count;
}

// 지금 이어서 할 마을: 열린 마을 가운데 아직 끝나지 않은 첫 마을.
// 열린 마을을 모두 끝냈으면 마지막으로 열린 마을.
export function currentRegion(completed: LessonId[]): RegionId {
  const open = REGIONS.filter((r) => isRegionOpen(r.id, completed));
  const next = open.find((r) => {
    const { done, total } = regionProgress(r.id, completed);
    return done < total;
  });
  return (next ?? open[open.length - 1]).id;
}
