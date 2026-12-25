import { LESSONS } from '../../data/math/lessons';
import { dateKey } from '../../utils/dates';
import type { GameState } from '../../app/gameState';
import type { LessonId, MathArea } from '../../types/math';
import { lastWeek } from './WeekChart';
import { practiceSuggestions } from './practice';
import { SKILL_GROUPS, skillMap, type SkillId } from './skills';

// ===== 어른 화면 맨 위 '이번 주 한눈에' (개선 프롬프트 3-2) =====
// 지난 7일(오늘 포함): 놀이한 날 수, 끝낸 놀이 수, 새로 익힌 기능, 힌트를 많이 본 기능.
// 모두 이 기기 저장본에서 계산한다 (보내거나 따로 모으지 않는다).

export interface WeekGlance {
  days: number; // 놀이를 하나라도 끝낸 날 수
  games: number; // 끝낸 놀이 수 (같은 놀이를 다시 한 것도 센다)
  newSkills: SkillId[]; // 이번 주에 처음 모두 익힌 기능
  hintSkills: SkillId[]; // 이번 주에 한 놀이 가운데 힌트를 많이 본 기능 (많이 본 순서, 3개까지)
  playedSkill: SkillId | null; // 이번 주에 가장 최근에 한 기능 (힌트를 많이 본 것이 없을 때 집에서 해 볼 놀이를 고른다)
}

const skillOf = (id: LessonId): SkillId | undefined => {
  const area = LESSONS.find((l) => l.id === id)?.area;
  return area ? SKILL_GROUPS.find((g) => (g.areas as readonly MathArea[]).includes(area))?.id : undefined;
};

export function weekGlance(game: Pick<GameState, 'playDays' | 'completedLessons' | 'lessonStats' | 'ledger'> & Partial<Pick<GameState, 'dailyDone'>>, today: Date, bonusDays: readonly string[] = []): WeekGlance {
  const week = lastWeek(game.playDays, today);
  const from = dateKey(week[0].date); // 지난 7일의 첫날
  const inWeek = (d: string) => d >= from;

  // 놀이마다 처음 끝낸 날 (보물 상자 장부. 장부가 생기기 전에 끝낸 놀이는 날짜를 모르니 지난 일로 본다)
  const firstDone = new Map<LessonId, string>();
  for (const b of game.ledger) if (!firstDone.has(b.lessonId)) firstDone.set(b.lessonId, b.date);

  const newSkills = skillMap(game.completedLessons, game.lessonStats)
    .filter((s) => s.status === 'done')
    .map((s) => s.id)
    .filter((id) => {
      const group = SKILL_GROUPS.find((g) => g.id === id)!;
      const dates = LESSONS.filter((l) => (group.areas as readonly MathArea[]).includes(l.area)).map((l) => firstDone.get(l.id));
      // 그 기능의 마지막 놀이를 이번 주에 처음 끝냈을 때만 '새로'
      if (dates.some((d) => d === undefined)) return false;
      return inWeek(dates.sort().at(-1)!);
    });

  // 이번 주에 한 놀이만 보고, 힌트를 많이 본 순서
  const recent = Object.fromEntries(
    Object.entries(game.lessonStats).filter(([, s]) => s && inWeek(dateKey(new Date(s.lastPlayed)))),
  ) as GameState['lessonStats'];
  const hintSkills = [...new Set(practiceSuggestions(recent).map((l) => skillOf(l.id)).filter((s): s is SkillId => !!s))];

  const latest = Object.entries(recent)
    .filter(([, s]) => !!s)
    .sort(([, a], [, b]) => (b!.lastPlayed > a!.lastPlayed ? 1 : b!.lastPlayed < a!.lastPlayed ? -1 : 0))
    .map(([id]) => skillOf(id as LessonId))
    .find((s): s is SkillId => !!s);

  // 놀이한 날: 놀이를 끝냈거나, 오늘의 문제를 풀었거나, 덤 놀이를 한 날 (그것만 한 날도 논 날이다: 아래 막대와 같게)
  const daily = new Set([...(game.dailyDone ?? []), ...bonusDays]);
  return { days: week.filter((d) => d.n > 0 || daily.has(dateKey(d.date))).length, games: week.reduce((sum, d) => sum + d.n, 0), newSkills, hintSkills, playedSkill: latest ?? null };
}
