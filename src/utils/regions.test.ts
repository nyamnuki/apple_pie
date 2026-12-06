import { describe, expect, it } from 'vitest';
import { currentRegion } from './regions';

const ACORN = ['counting1', 'comparing1', 'addition1', 'subtraction1', 'difference1'] as const;

describe('지금 할 마을', () => {
  it('처음에는 도토리 마을', () => {
    expect(currentRegion([])).toBe('acornVillage');
  });

  it('도토리 마을을 모두 끝내면 다음에 열린 마을', () => {
    expect(currentRegion([...ACORN])).toBe('moonlightForest');
  });
});
