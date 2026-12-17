import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../data/math/lessons';
import { chooseToday, parseMemo, todayLesson, type TodayMemo } from './todayPick';
import type { LessonId } from '../../types/math';

const day = new Date(2026, 11, 17, 9);
const ALL = LESSONS.map((l) => l.id);

describe('오늘의 놀이', () => {
  it('아직 끝낸 놀이가 없으면 없음 (시작하기가 바로 첫 놀이)', () => {
    expect(chooseToday([], {}, null, day)).toBeNull();
    expect(todayLesson(null, [], {}, null, day)).toBeNull();
  });

  it('지금 마을에서 아직 안 한 놀이를 먼저 (다음 마을을 여는 놀이)', () => {
    // 도토리 마을 2개를 끝내면 달빛 숲이 열리지만, 도토리 마을에 남은 놀이가 먼저
    expect(chooseToday(['counting1', 'comparing1'], {}, null, day)).toEqual({ lessonId: 'addition1', kind: 'new' });
  });

  it('지금 마을을 다 끝냈으면 열린 다음 마을의 첫 놀이', () => {
    const acorn = LESSONS.filter((l) => l.region === 'acornVillage').map((l) => l.id);
    const first = LESSONS.find((l) => l.region === 'moonlightForest')!.id;
    expect(chooseToday(acorn, {}, null, day)).toEqual({ lessonId: first, kind: 'new' });
  });

  it('고른 시작 마을이 있으면 그 마을까지 열려 있다', () => {
    const pick = chooseToday(['counting1'], {}, 'crystalCave', day)!;
    expect(pick.kind).toBe('new');
    expect(LESSONS.find((l) => l.id === pick.lessonId)!.region).toBe('acornVillage');
  });

  it('모두 해 봤으면 힌트를 많이 봤거나 오래 안 한 놀이를 다시', () => {
    const recent = '2026-12-16T09:00:00Z';
    const stats = Object.fromEntries(ALL.map((id) => [id, { plays: 3, hints: 0, lastPlayed: recent }]));
    stats.tens1 = { plays: 2, hints: 4, lastPlayed: recent };
    expect(chooseToday(ALL, stats, null, day)).toEqual({ lessonId: 'tens1', kind: 'review' });
    stats.shapes1 = { plays: 1, hints: 0, lastPlayed: '2026-09-01T09:00:00Z' }; // 석 달 쉬었다
    expect(chooseToday(ALL, stats, null, day)!.lessonId).toBe('shapes1');
  });

  it('하루 동안은 같은 놀이 (기억), 날이 바뀌면 다시 고른다', () => {
    const memo: TodayMemo = { date: '2026-12-17', lessonId: 'patterns1', kind: 'new' };
    const done: LessonId[] = ['counting1', 'comparing1'];
    expect(todayLesson(memo, done, {}, null, day)).toEqual({ lessonId: 'patterns1', kind: 'new' });
    expect(todayLesson(memo, done, {}, null, new Date(2026, 11, 18, 9))).toEqual({ lessonId: 'addition1', kind: 'new' });
  });

  it('그날 새 놀이를 끝내면 다음 놀이로 넘어간다', () => {
    const memo: TodayMemo = { date: '2026-12-17', lessonId: 'addition1', kind: 'new' };
    expect(todayLesson(memo, ['counting1', 'comparing1', 'addition1'], {}, null, day)).toEqual({ lessonId: 'subtraction1', kind: 'new' });
  });

  it('다시 해 보기는 그날 다시 끝내도 그대로', () => {
    const memo: TodayMemo = { date: '2026-12-17', lessonId: 'tens1', kind: 'review' };
    expect(todayLesson(memo, ALL, {}, null, day)).toEqual({ lessonId: 'tens1', kind: 'review' });
  });

  it('열리지 않은 마을의 놀이나 망가진 기억은 쓰지 않는다', () => {
    const locked: TodayMemo = { date: '2026-12-17', lessonId: 'times1', kind: 'new' };
    expect(todayLesson(locked, ['counting1'], {}, null, day)!.lessonId).not.toBe('times1');
    expect(parseMemo('{"date":"2026-12-17","lessonId":"tens1","kind":"weird"}')).toBeNull();
    expect(parseMemo('not json')).toBeNull();
    expect(parseMemo(null)).toBeNull();
    expect(parseMemo('{"date":"2026-12-17","lessonId":"tens1","kind":"review"}')).toEqual({ date: '2026-12-17', lessonId: 'tens1', kind: 'review' });
  });
});
