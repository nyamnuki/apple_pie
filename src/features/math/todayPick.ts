import { LESSONS } from '../../data/math/lessons';
import { reviewScore, type DailyStat } from '../daily/daily';
import { currentRegion, isRegionOpen } from '../../utils/regions';
import { dateKey } from '../../utils/dates';
import { readString, writeString } from '../../services/storage/localStore';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';

// ===== 오늘의 놀이 =====
// 다시 온 아이가 타이틀(또는 방)에서 한 번 눌러 바로 첫 문제로 들어가는 놀이.
// 고르는 차례 (개선 프롬프트 1-1):
//  1. 지금 마을에서 아직 안 한 놀이 (다음 마을을 여는 놀이도 여기에 든다: 지금 마을 = 열린 마을 가운데 안 끝난 첫 마을)
//  2. 열린 다른 마을에서 아직 안 한 놀이
//  3. 모두 해 봤으면 다시 해 보기: 힌트를 많이 봤거나 오래 안 한 놀이 (오늘의 문제와 같은 점수)
// 하루 동안은 같은 놀이 (그날 처음 고른 것을 기억). 새 놀이를 그날 끝냈으면 다음 놀이로 넘어간다.
// 저장 형식은 바꾸지 않는다: 기억은 따로 된 칸(mathTown.todayPick)에, 진행 기록은 읽기만 한다.

export type TodayKind = 'new' | 'review';
export type TodayPick = { lessonId: LessonId; kind: TodayKind };
export type TodayMemo = { date: string; lessonId: LessonId; kind: TodayKind };

export const TODAY_KEY = 'mathTown.todayPick';

const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

// 기억 없이 새로 고르기. 아직 놀이를 하나도 끝내지 않은 아이는 null (시작하기가 바로 첫 놀이로 간다)
export function chooseToday(completed: readonly LessonId[], stats: Partial<Record<LessonId, DailyStat>>, start: RegionId | null, today: Date): TodayPick | null {
  if (completed.length === 0) return null;
  const done = [...completed];
  const region = currentRegion(done, start);
  const todo = LESSONS.filter((l) => !completed.includes(l.id) && isRegionOpen(l.region, done, start));
  const fresh = todo.find((l) => l.region === region) ?? todo[0];
  if (fresh) return { lessonId: fresh.id, kind: 'new' };
  const played = LESSONS.filter((l) => completed.includes(l.id));
  const scored = played.map((l) => ({ id: l.id, score: reviewScore(stats[l.id], today) }));
  const best = Math.max(...scored.map((s) => s.score));
  const top = scored.filter((s) => s.score === best);
  return { lessonId: top[dayNumber(today) % top.length].id, kind: 'review' };
}

// 오늘 기억해 둔 놀이를 그대로 쓸 수 있는지
function stillGood(memo: TodayMemo | null, completed: readonly LessonId[], start: RegionId | null, today: Date): memo is TodayMemo {
  if (!memo || memo.date !== dateKey(today)) return false;
  const lesson = LESSONS.find((l) => l.id === memo.lessonId);
  if (!lesson || !isRegionOpen(lesson.region, [...completed], start)) return false;
  if (memo.kind === 'new') return !completed.includes(lesson.id); // 끝낸 새 놀이는 다음 놀이로
  return completed.includes(lesson.id);
}

// 기억을 함께 보는 순수한 고르기 (시험하기 쉬움)
export function todayLesson(memo: TodayMemo | null, completed: readonly LessonId[], stats: Partial<Record<LessonId, DailyStat>>, start: RegionId | null, today: Date): TodayPick | null {
  if (completed.length === 0) return null;
  if (stillGood(memo, completed, start, today)) return { lessonId: memo.lessonId, kind: memo.kind };
  return chooseToday(completed, stats, start, today);
}

export function parseMemo(text: string | null): TodayMemo | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text) as Partial<TodayMemo>;
    if (typeof v.date !== 'string' || typeof v.lessonId !== 'string' || (v.kind !== 'new' && v.kind !== 'review')) return null;
    return { date: v.date, lessonId: v.lessonId as LessonId, kind: v.kind };
  } catch {
    return null;
  }
}

// 화면에서 쓰는 것: 기억을 읽고, 고른 것을 다시 적어 둔다 (저장이 막혀 있어도 그날 화면은 그대로)
export function rememberedToday(completed: readonly LessonId[], stats: Partial<Record<LessonId, DailyStat>>, start: RegionId | null, today = new Date()): TodayPick | null {
  const pick = todayLesson(parseMemo(readString(TODAY_KEY)), completed, stats, start, today);
  if (pick) writeString(TODAY_KEY, JSON.stringify({ date: dateKey(today), ...pick } satisfies TodayMemo));
  return pick;
}
