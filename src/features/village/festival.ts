import { LESSONS } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import type { GameState } from '../../app/gameState';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';

// ===== 천하제일 수학대회 =====
// 시험이 아니라 축제: 마을마다 무대 하나(모두 7개). 무대에 오르면 그 마을 놀이 하나를 평소와 똑같이
// (6단계·힌트 순서·틀려도 벌점 없음·3번 틀리면 함께 찾기) 끝까지 하고, 끝내면 그 마을 메달을 받는다.
// 맞고 틀림, 걸린 시간, 점수는 따지지 않는다. 메달은 마을마다 한 번만, 다시 해도 된다.

export const FESTIVAL_STAGES: readonly RegionId[] = REGIONS.map((r) => r.id);

// 그 무대에서 오늘 할 놀이: 그 마을 놀이 가운데 가장 적게 해 본 것 (같으면 앞 순서).
// 늘 같은 놀이만 하지 않고 여러 놀이를 고루 만나게 한다.
// (기록이 없는 옛 저장은 끝낸 놀이를 한 번 한 것으로 본다)
export function festivalGame(region: RegionId, game: Pick<GameState, 'lessonStats' | 'completedLessons'>): LessonId {
  const plays = (id: LessonId) => game.lessonStats[id]?.plays ?? (game.completedLessons.includes(id) ? 1 : 0);
  const lessons = LESSONS.filter((l) => l.region === region);
  let best = lessons[0];
  for (const l of lessons) if (plays(l.id) < plays(best.id)) best = l;
  return best.id;
}

export const allMedals = (medals: readonly RegionId[]) => FESTIVAL_STAGES.every((r) => medals.includes(r));
