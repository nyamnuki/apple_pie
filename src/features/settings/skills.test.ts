import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../data/math/lessons';
import { ko } from '../../i18n/locales/ko';
import type { LessonStats } from '../../app/gameState';
import { homeTipOf, skillMap, weeklySuggestion } from './skills';

const stat = (hints: number): LessonStats => ({ plays: 2, firstTry: 0, hints, lastPlayed: '2026-12-01T00:00:00Z' });

describe('기능 지도와 이번 주 제안', () => {
  it('기록이 없으면 모두 아직이고, 이번 주는 첫 놀이', () => {
    expect(skillMap([], {}).every((s) => s.status === 'later')).toBe(true);
    expect(weeklySuggestion([], {})).toEqual({ lessonId: 'counting1', reason: 'next' });
  });

  it('일부만 끝나면 그 기능은 연습 중', () => {
    const map = skillMap(['counting1'], {});
    expect(map.find((s) => s.id === 'counting')?.status).toBe('practicing');
    expect(map.find((s) => s.id === 'clock')?.status).toBe('later');
    expect(weeklySuggestion(['counting1'], {}).lessonId).toBe('comparing1');
  });

  it('한 기능의 놀이를 모두 끝내면 익힘', () => {
    const counting = LESSONS.filter((l) => l.area === 'counting' || l.area === 'skipCounting' || l.area === 'placeValue' || l.area === 'ordinal').map((l) => l.id);
    const map = skillMap(counting, {});
    expect(map.find((s) => s.id === 'counting')?.status).toBe('done');
    expect(map.find((s) => s.id === 'addition')?.status).toBe('later');
  });

  it('힌트를 많이 본 놀이가 이번 주 제안이고, 다 끝나면 제안이 없다', () => {
    expect(weeklySuggestion(['counting1'], { counting1: stat(6) })).toEqual({ lessonId: 'counting1', reason: 'hints' });
    expect(weeklySuggestion(LESSONS.map((l) => l.id), {})).toEqual({ lessonId: null, reason: 'enjoy' });
  });

  it('모든 놀이에 집에서 해 볼 것이 하나씩 있다', () => {
    for (const l of LESSONS) {
      const tip = homeTipOf(l.id);
      expect(tip, l.id).not.toBeNull();
      expect(ko.parent.home[tip!], l.id).toBeTruthy();
    }
    expect(homeTipOf('counting1')).toBe('counting');
    expect(homeTipOf('evenOdd1')).toBe('evenOdd');
  });
});
