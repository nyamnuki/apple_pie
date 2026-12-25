import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../data/math/lessons';
import type { LessonStats } from '../../app/gameState';
import type { LedgerBlock } from '../ledger/necklace';
import type { LessonId } from '../../types/math';
import { weekGlance } from './weekGlance';

const today = new Date(2026, 11, 17, 18);
const at = (y: number, m: number, d: number) => new Date(y, m, d, 10).toISOString();
const block = (lessonId: LessonId, date: string, index: number): LedgerBlock => ({ index, date, lessonId, materials: {}, bead: 'acorn' as LedgerBlock['bead'] });
const comparing = LESSONS.filter((l) => l.area === 'comparing').map((l) => l.id);
const empty = { playDays: {}, completedLessons: [] as LessonId[], lessonStats: {}, ledger: [] as LedgerBlock[] };

describe('어른 화면 이번 주 한눈에', () => {
  it('기록이 없으면 모두 0', () => {
    expect(weekGlance(empty, today)).toEqual({ days: 0, games: 0, newSkills: [], hintSkills: [], playedSkill: null });
  });

  it('지난 7일의 놀이한 날과 끝낸 놀이 수 (8일 전은 빼고)', () => {
    const g = weekGlance({ ...empty, playDays: { '2026-12-17': 2, '2026-12-15': 3, '2026-12-11': 1, '2026-12-10': 4 } }, today);
    expect(g.days).toBe(3);
    expect(g.games).toBe(6);
  });

  it('오늘의 문제만 푼 날도 놀이한 날 (놀이 수는 그대로)', () => {
    const g = weekGlance({ ...empty, playDays: { '2026-12-17': 2 }, dailyDone: ['2026-12-16', '2026-12-17', '2026-12-01'] }, today);
    expect(g.days).toBe(2);
    expect(g.games).toBe(2);
  });

  it('덤 놀이만 한 날도 놀이한 날 (놀이 수는 그대로)', () => {
    const g = weekGlance({ ...empty, playDays: { '2026-12-17': 2 } }, today, ['2026-12-15', '2026-12-17', '2026-12-01']);
    expect(g.days).toBe(2);
    expect(g.games).toBe(2);
  });

  it('그 기능의 놀이를 이번 주에 모두 처음 끝냈으면 새로 익힌 것', () => {
    const ledger = comparing.map((id, i) => block(id, '2026-12-16', i + 1));
    const g = weekGlance({ ...empty, completedLessons: comparing, ledger }, today);
    expect(g.newSkills).toEqual(['comparing']);
  });

  it('지난주에 익힌 기능이나 날짜를 모르는 놀이는 새로 익힌 것이 아니다', () => {
    const old = comparing.map((id, i) => block(id, '2026-12-01', i + 1));
    expect(weekGlance({ ...empty, completedLessons: comparing, ledger: old }, today).newSkills).toEqual([]);
    expect(weekGlance({ ...empty, completedLessons: comparing }, today).newSkills).toEqual([]);
  });

  it('이번 주에 힌트를 많이 본 기능만, 많이 본 순서로', () => {
    const lessonStats: Partial<Record<LessonId, LessonStats>> = {
      counting1: { plays: 2, firstTry: 0, hints: 6, lastPlayed: at(2026, 11, 16) },
      [comparing[0]]: { plays: 1, firstTry: 0, hints: 2, lastPlayed: at(2026, 11, 15) },
      addition1: { plays: 1, firstTry: 0, hints: 3, lastPlayed: at(2026, 10, 1) }, // 오래전
      subtraction1: { plays: 3, firstTry: 3, hints: 0, lastPlayed: at(2026, 11, 17) }, // 힌트 없음
    };
    expect(weekGlance({ ...empty, lessonStats }, today).hintSkills).toEqual(['counting', 'comparing']);
  });

  it('이번 주에 가장 최근에 한 기능 (지난 일은 빼고)', () => {
    const lessonStats: Partial<Record<LessonId, LessonStats>> = {
      counting1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: at(2026, 11, 14) },
      subtraction1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: at(2026, 11, 16) },
      addition1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: at(2026, 11, 1) }, // 지난달
    };
    expect(weekGlance({ ...empty, lessonStats }, today).playedSkill).toBe('subtraction');
    expect(weekGlance({ ...empty, lessonStats: { addition1: lessonStats.addition1 } }, today).playedSkill).toBeNull();
  });
});
