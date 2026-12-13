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
