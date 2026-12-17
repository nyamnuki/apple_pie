import { LESSONS } from '../../data/math/lessons';
import { lessonForSeed } from '../math/variation';
import { dateKey } from '../../utils/dates';
import type { Level } from '../../data/math/sceneRules';
import type { LessonId, MathLesson } from '../../types/math';

// 오늘의 문제를 고를 때 보는 기록. 힌트를 많이 봤거나 오래 안 한 놀이를 먼저.
export type DailyStat = { hints?: number; plays?: number; lastPlayed?: string };

// ===== 오늘의 문제 =====
// 하루에 한 번, 끝낸 놀이 가운데 하나에서 '해 보기' 한 문제. 날짜마다 놀이와 수가 바뀐다 (기기 날짜).

// 날짜를 하루 단위 번호로 (같은 날이면 같은 문제)
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

const DAY_MS = 86_400_000;

// 기록이 없으면 모두 같은 점수라, 날짜로 돌아가며 고른다 (예전과 같음).
export function reviewScore(stat: DailyStat | undefined, today: Date): number {
  const plays = stat?.plays ?? 0;
  const hints = stat?.hints ?? 0;
  const hintRate = plays > 0 ? hints / plays : 0;
  let age = 60;
  if (stat?.lastPlayed) {
    const then = new Date(stat.lastPlayed);
    if (!Number.isNaN(then.getTime())) {
      const thenDay = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
      const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
      age = Math.max(0, Math.round((todayDay - thenDay) / DAY_MS));
    }
  }
  return hintRate * 20 + Math.min(age, 60);
}

// keep: 오늘 이미 보여 준 놀이 (DailyScreen 이 기억해 둔다). 그날 놀이를 더 끝내도 문제가 바뀌지 않게 한다.
// boostOf: 놀이마다 도전 단계 (놀이 기록, 없으면 0)
// stats: 힌트·마지막으로 한 때. 점수가 같으면 날짜로 고른다.
export function dailyLesson(
  date: Date,
  completed: LessonId[],
  keep?: LessonId | null,
  level: Level = 'normal',
  boostOf: (id: LessonId) => number = () => 0,
  stats: Partial<Record<LessonId, DailyStat>> = {},
): MathLesson | null {
  const done = LESSONS.filter((l) => completed.includes(l.id));
  if (done.length === 0) return null;
  const n = dayNumber(date);
  const kept = keep ? done.find((l) => l.id === keep) : undefined;
  const scored = done.map((l) => ({ l, score: reviewScore(stats[l.id], date) }));
  const best = Math.max(...scored.map((s) => s.score));
  const top = scored.filter((s) => s.score === best).map((s) => s.l);
  const lesson = kept ?? top[n % top.length];
  return lessonForSeed(lesson, n, level, boostOf(lesson.id));
}

// 며칠 연속으로 풀었는지: 오늘(아직 안 풀었으면 어제)부터 거꾸로 하루씩. 끊기면 0 (혼내지 않고 그냥 안 보여 준다)
export function streak(done: readonly string[], today: Date): number {
  const days = new Set(done);
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days.has(dateKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dateKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
