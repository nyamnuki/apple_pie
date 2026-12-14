import { describe, expect, it } from 'vitest';
import { currentRegion, isRegionOpen, raisedStart } from './regions';

const ACORN = ['counting1', 'comparing1', 'addition1', 'subtraction1', 'difference1'] as const;

describe('지금 할 마을', () => {
  it('처음에는 도토리 마을', () => {
    expect(currentRegion([])).toBe('acornVillage');
  });

  it('도토리 마을을 모두 끝내면 다음에 열린 마을', () => {
    expect(currentRegion([...ACORN])).toBe('moonlightForest');
  });

  it('고른 시작 마을까지 열리고, 되돌리면 놀이로 연 곳만 남는다', () => {
    expect(isRegionOpen('moonlightForest', [])).toBe(false);
    expect(isRegionOpen('moonlightForest', [], 'moonlightForest')).toBe(true);
    expect(isRegionOpen('crystalCave', [], 'moonlightForest')).toBe(false);
    expect(isRegionOpen('moonlightForest', ['counting1', 'comparing1'], null)).toBe(true);
    expect(raisedStart('crystalCave', 'moonlightForest')).toBe('crystalCave');
    expect(raisedStart(null, 'moonlightForest')).toBe('moonlightForest');
  });
});
