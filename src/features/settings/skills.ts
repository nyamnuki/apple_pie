import { LESSONS, getLesson } from '../../data/math/lessons';
import { isRegionOpen } from '../../utils/regions';
import type { LessonStats } from '../../app/gameState';
import type { LessonId, MathArea } from '../../types/math';
import { practiceSuggestions } from './practice';

// 어른 화면 맨 위의 기능 지도. 놀이 영역을 부모가 알아보는 묶음으로 모은다.
export const SKILL_GROUPS = [
  { id: 'counting', areas: ['counting', 'skipCounting', 'placeValue', 'ordinal'] },
  { id: 'comparing', areas: ['comparing'] },
  { id: 'addition', areas: ['addition', 'makingTen', 'doubling', 'numberLine'] },
  { id: 'subtraction', areas: ['subtraction'] },
  { id: 'patterns', areas: ['patterns'] },
  { id: 'shapes', areas: ['shapes'] },
  { id: 'measuring', areas: ['measuring', 'evenOdd'] },
  { id: 'clock', areas: ['clock'] },
  { id: 'sharing', areas: ['sharing', 'equalGroups'] },
  { id: 'multiplying', areas: ['arrays', 'multiplying'] },
  { id: 'chain', areas: ['chain'] },
] as const satisfies readonly { id: string; areas: readonly MathArea[] }[];

export type SkillId = (typeof SKILL_GROUPS)[number]['id'];
export type SkillStatus = 'done' | 'practicing' | 'later';

// 화면 밖에서 같이 해 볼 것 (문구: parent.home). 놀이가 든 묶음마다 하나, 짝수와 홀수는 길이와 달라 따로 둔다
export type HomeTip = SkillId | 'evenOdd';
export function homeTipOf(id: LessonId): HomeTip | null {
  const area = getLesson(id).area;
  if (area === 'evenOdd') return 'evenOdd';
  return SKILL_GROUPS.find((g) => (g.areas as readonly MathArea[]).includes(area))?.id ?? null;
}

export function skillMap(completed: readonly LessonId[], stats: Partial<Record<LessonId, LessonStats>>): { id: SkillId; status: SkillStatus }[] {
  return SKILL_GROUPS.map((group) => {
    const lessons = LESSONS.filter((l) => (group.areas as readonly MathArea[]).includes(l.area));
    const done = lessons.filter((l) => completed.includes(l.id)).length;
    const played = lessons.some((l) => (stats[l.id]?.plays ?? 0) > 0);
    const status: SkillStatus = lessons.length > 0 && done === lessons.length ? 'done' : done > 0 || played ? 'practicing' : 'later';
    return { id: group.id, status };
  });
}

// 이번 주에 같이 해 볼 것 하나. 힌트를 많이 본 놀이, 없으면 열린 마을의 다음 놀이, 모두 끝났으면 없음.
export function weeklySuggestion(completed: readonly LessonId[], stats: Partial<Record<LessonId, LessonStats>>, start: import('../../types/resources').RegionId | null = null): { lessonId: LessonId | null; reason: 'hints' | 'next' | 'enjoy' } {
  const hinted = practiceSuggestions(stats)[0];
  if (hinted) return { lessonId: hinted.id, reason: 'hints' };
  const next = LESSONS.find((l) => !completed.includes(l.id) && isRegionOpen(l.region, [...completed], start));
  if (next) return { lessonId: next.id, reason: 'next' };
  return { lessonId: null, reason: 'enjoy' };
}
