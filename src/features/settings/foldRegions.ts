import { LESSONS } from '../../data/math/lessons';
import type { LessonId } from '../../types/math';
import type { RegionId } from '../../types/resources';
import type { LessonStats } from '../../app/gameState';
import { readBonusLast } from '../bonus/again';
import { bonusesIn, playedAt } from '../bonus/bonus';
import { isScored, readBonusScores, struggled } from '../bonus/score';

// 어른 화면의 놀이별 기록은 놀이가 마흔 개가 넘는다. 마을마다 접어 두고, 지금 볼 만한 마을만 펴 둔다:
//  - 가장 최근에 논 마을 (아직 아무것도 안 했으면 첫 마을)
//  - 집에서 같이 해 볼 것이 적힌 마을
export interface RegionFold {
  open: boolean;
  done: number; // 한 번이라도 해 본 놀이 (수업과 보너스 놀이)
  total: number;
}

const lessonsIn = (region: RegionId) => LESSONS.filter((l) => l.region === region);

export function foldRegions(regions: readonly RegionId[], stats: Partial<Record<LessonId, LessonStats>>): Record<RegionId, RegionFold> {
  const last = readBonusLast();
  const scores = readBonusScores();
  const day = (region: RegionId) => Math.max(0, ...lessonsIn(region).map((l) => Date.parse(stats[l.id]?.lastPlayed ?? '') || 0), ...bonusesIn(region).map((b) => Date.parse(`${last[b.screen] ?? ''}T00:00`) || 0));
  const latest = regions.reduce((a, b) => (day(b) > day(a) ? b : a));
  return Object.fromEntries(
    regions.map((region) => {
      const bonuses = bonusesIn(region);
      const tip = bonuses.some((b) => {
        const score = playedAt(b.key) ? scores[b.screen] : undefined;
        return score !== undefined && isScored(b.screen) && struggled(score);
      });
      const done = lessonsIn(region).filter((l) => stats[l.id]).length + bonuses.filter((b) => playedAt(b.key)).length;
      return [region, { open: region === latest || tip, done, total: lessonsIn(region).length + bonuses.length }];
    }),
  ) as Record<RegionId, RegionFold>;
}
