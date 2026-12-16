import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';

// ===== 숲속 학원가 =====
// 마을마다 놀이 고르기 화면이 '학원가 길'이 된다. 길을 따라 놀이마다 작은 교실(배움터)이 있고,
// 길 중간에 간식가게가 하나 있다. 길 끝 갈림길에는 이정표가 있다:
// - 다음 마을로 가는 길 (열렸으면 바로 갈 수 있다)
// - 천하제일 수학대회장으로 가는 길 (2단계에서 연다. 지금은 '곧 열려요' 표지만)
// 평소 연습은 교실에서 하고, 도전 단계 시험은 2단계의 대회장에서 한다.

export type StreetStop = { kind: 'class'; lessonId: LessonId } | { kind: 'snack'; region: RegionId };

// 길 위의 순서: 교실(놀이 순서 그대로) 사이에 간식가게 하나.
// 간식가게는 길 가운데쯤 (교실 절반을 지난 뒤). 마지막 칸은 늘 교실이다 (끝까지 가면 이정표).
export function streetStops(region: RegionId): StreetStop[] {
  const lessons = LESSONS.filter((l) => l.region === region).map((l) => l.id);
  const at = Math.max(1, Math.min(lessons.length - 1, Math.ceil(lessons.length / 2)));
  const stops: StreetStop[] = lessons.map((lessonId) => ({ kind: 'class', lessonId }));
  stops.splice(at, 0, { kind: 'snack', region });
  return stops;
}

// 길 끝 이정표가 가리키는 다음 마을 (마지막 마을이면 없음)
export function nextRegionOf(region: RegionId): RegionId | null {
  const i = REGIONS.findIndex((r) => r.id === region);
  return REGIONS[i + 1]?.id ?? null;
}

// 루루가 서 있을 교실: 아직 안 해 본 첫 놀이. 다 해 봤으면 마지막으로 한 놀이.
export function luluStop(region: RegionId, completed: LessonId[], lastPlayed: Partial<Record<LessonId, string>> = {}): LessonId {
  const lessons = LESSONS.filter((l) => l.region === region).map((l) => l.id);
  const fresh = lessons.find((id) => !completed.includes(id));
  if (fresh) return fresh;
  let best = lessons[0];
  let when = '';
  for (const id of lessons) {
    const at = lastPlayed[id] ?? '';
    if (at > when) {
      when = at;
      best = id;
    }
  }
  return best;
}

// 천하제일 수학대회장 자리 (2단계에서 open 을 켜고 화면을 붙인다)
export const CONTEST_GATE = { id: 'grandContest', open: false } as const;
