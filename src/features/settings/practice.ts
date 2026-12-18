import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import type { LessonStats } from '../../app/gameState';
import type { LessonId, MathLesson } from '../../types/math';

// 어른 설정 '함께 해 보면 좋은 놀이': 힌트를 많이 본 놀이 (한 판에 평균 1.5개 이상이거나,
// 두 번 넘게 했는데 한 번도 한 번에 맞히지 못한 놀이). 힌트를 많이 본 순서로 3개까지.
export function practiceSuggestions(stats: Partial<Record<LessonId, LessonStats>>): MathLesson[] {
  const hintsPerPlay = (s: LessonStats) => s.hints / s.plays;
  return LESSONS.filter((l) => {
    const s = stats[l.id];
    return s && s.plays > 0 && (hintsPerPlay(s) >= 1.5 || (s.plays >= 2 && s.firstTry === 0));
  })
    .sort((a, b) => hintsPerPlay(stats[b.id]!) - hintsPerPlay(stats[a.id]!))
    .slice(0, 3);
}

// 어른 설정 '아직 안 해 본 놀이': 뒤 마을(지도 순서)에서 놀이를 끝냈는데 앞 마을에 아직 안 한 놀이.
// 마을은 앞 마을 놀이 몇 개만 끝내도 열리므로 빼기 같은 놀이를 건너뛰고 갈 수 있다. 자유롭게 고르는 건 그대로 두고 알려만 준다.
// 앞 마을부터, 마을 안에서는 목록 순서로 3개까지.
export function skippedLessons(completed: readonly LessonId[]): MathLesson[] {
  const order = REGIONS.map((r) => r.id);
  const furthest = Math.max(-1, ...LESSONS.filter((l) => completed.includes(l.id)).map((l) => order.indexOf(l.region)));
  return LESSONS.filter((l) => !completed.includes(l.id) && order.indexOf(l.region) < furthest)
    .sort((a, b) => order.indexOf(a.region) - order.indexOf(b.region))
    .slice(0, 3);
}

// 어른 설정 '수의 크기' 아래 한 줄 제안: 최근 2주에 끝낸 놀이로 본다 (여러 놀이를 고루, 6판 이상일 때만).
// 보통에서 열에 여덟 판 넘게 한 번에 맞히고 힌트를 거의 안 보면 '어려움'을, 어려움에서 힌트가 많거나 한 번에 맞히는 판이 드물면 '보통'을.
// 놀이 안에서도 판마다 수가 조금씩 커지고 작아지지만(도전 단계), 놀이 전체의 수 크기는 어른이 고른다. 바꾸지 않고 알려만 준다.
export type LevelSuggestion = 'harder' | 'easier' | null;
export function levelSuggestion(stats: Partial<Record<LessonId, LessonStats>>, level: 'normal' | 'hard', now: Date = new Date()): LevelSuggestion {
  const since = now.getTime() - 14 * 24 * 60 * 60 * 1000;
  const recent = Object.values(stats).filter((s): s is LessonStats => !!s && s.plays > 0 && Date.parse(s.lastPlayed) >= since);
  const plays = recent.reduce((a, s) => a + s.plays, 0);
  if (recent.length < 3 || plays < 6) return null;
  const firstRate = recent.reduce((a, s) => a + s.firstTry, 0) / plays;
  const hintRate = recent.reduce((a, s) => a + s.hints, 0) / plays;
  if (level === 'normal' && firstRate >= 0.8 && hintRate <= 0.5) return 'harder';
  if (level === 'hard' && (firstRate <= 0.3 || hintRate >= 1.5)) return 'easier';
  return null;
}
