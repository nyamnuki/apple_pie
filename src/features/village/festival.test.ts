import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../app/gameState';
import { REGIONS } from '../../data/regions/regions';
import { allMedals, FESTIVAL_STAGES, festivalGame } from './festival';

describe('천하제일 수학대회 무대 놀이', () => {
  it('마을마다 무대 하나', () => {
    expect(FESTIVAL_STAGES).toEqual(REGIONS.map((r) => r.id));
  });

  it('그 마을 놀이 중 가장 적게 해 본 것 (같으면 앞 순서)', () => {
    const g = createInitialGameState();
    expect(festivalGame('acornVillage', g)).toBe('counting1');
    const at = '2026-12-16T00:00:00Z';
    g.lessonStats = { counting1: { plays: 2, firstTry: 0, hints: 0, lastPlayed: at }, comparing1: { plays: 1, firstTry: 0, hints: 0, lastPlayed: at } };
    expect(festivalGame('acornVillage', g)).toBe('addition1');
    expect(festivalGame('moonlightForest', g)).toBe('patterns1');
  });

  it('기록 없이 끝낸 놀이만 있는 옛 저장: 끝낸 놀이는 한 번 한 것으로', () => {
    const g = { ...createInitialGameState(), completedLessons: ['counting1' as const] };
    expect(festivalGame('acornVillage', g)).toBe('comparing1');
  });

  it('메달 7개를 모두 모았는지', () => {
    expect(allMedals([])).toBe(false);
    expect(allMedals(REGIONS.map((r) => r.id))).toBe(true);
  });
});
