import { describe, expect, it } from 'vitest';
import { levelSuggestion, practiceSuggestions, skippedLessons } from './practice';

const s = (plays: number, firstTry: number, hints: number) => ({ plays, firstTry, hints, lastPlayed: '2026-10-26T09:00:00Z' });

describe('함께 해 보면 좋은 놀이', () => {
  it('힌트를 많이 본 놀이, 또는 여러 번 해도 한 번에 못 맞힌 놀이를 많이 본 순서로 3개까지', () => {
    expect(practiceSuggestions({})).toEqual([]);
    expect(practiceSuggestions({ counting1: s(3, 3, 0), addition1: s(2, 1, 2) })).toEqual([]); // 잘하고 있음
    const list = practiceSuggestions({ counting1: s(2, 0, 2), addition1: s(1, 0, 3), clock1: s(2, 0, 4), tens1: s(4, 1, 6), shapes1: s(1, 0, 2) });
    expect(list.map((l) => l.id)).toEqual(['addition1', 'shapes1', 'clock1']); // 3개, 같으면 목록 순서
  });
});

describe('아직 안 해 본 놀이', () => {
  it('뒤 마을 놀이를 끝냈을 때 앞 마을에서 안 한 놀이를 앞 마을부터 3개까지', () => {
    expect(skippedLessons([])).toEqual([]);
    expect(skippedLessons(['counting1', 'comparing1'])).toEqual([]); // 아직 첫 마을: 건너뛴 것 없음
    const list = skippedLessons(['counting1', 'comparing1', 'patterns1']).map((l) => l.id);
    expect(list).toEqual(['addition1', 'subtraction1', 'difference1']);
  });

  it('앞 마을을 모두 끝냈으면 없다', () => {
    expect(skippedLessons(['counting1', 'comparing1', 'addition1', 'subtraction1', 'difference1', 'patterns1'])).toEqual([]);
  });
});

describe('수의 크기 제안', () => {
  const now = new Date('2026-10-30T09:00:00Z'); // s() 의 마지막 시각은 나흘 전
  it('보통에서 거의 다 한 번에 맞히면 어려움, 어려움에서 힌트가 많으면 보통', () => {
    const good = { counting1: s(3, 3, 0), addition1: s(2, 2, 1), clock1: s(2, 2, 0) };
    expect(levelSuggestion(good, 'normal', now)).toBe('harder');
    expect(levelSuggestion(good, 'hard', now)).toBeNull(); // 이미 어려움
    const hard = { counting1: s(3, 1, 5), addition1: s(2, 0, 4), clock1: s(2, 1, 3) };
    expect(levelSuggestion(hard, 'hard', now)).toBe('easier');
    expect(levelSuggestion(hard, 'normal', now)).toBeNull(); // 보통에서는 더 내릴 곳이 없음 (함께 해 보면 좋은 놀이가 따로 알려 준다)
  });

  it('놀이가 적거나 2주보다 오래된 기록이면 제안하지 않는다', () => {
    expect(levelSuggestion({ counting1: s(6, 6, 0), addition1: s(2, 2, 0) }, 'normal', now)).toBeNull(); // 놀이 2개뿐
    expect(levelSuggestion({ counting1: s(1, 1, 0), addition1: s(1, 1, 0), clock1: s(1, 1, 0) }, 'normal', now)).toBeNull(); // 3판뿐
    const good = { counting1: s(3, 3, 0), addition1: s(2, 2, 1), clock1: s(2, 2, 0) };
    expect(levelSuggestion(good, 'normal', new Date('2026-11-20T09:00:00Z'))).toBeNull(); // 3주 넘게 지난 기록
  });
});
