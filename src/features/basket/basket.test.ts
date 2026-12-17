import { describe, expect, it } from 'vitest';
import { basketLessons, chooseBasket, mixKinds, parseBasket } from './basket';
import { LESSONS, getLesson } from '../../data/math/lessons';
import type { LessonId } from '../../types/math';

const today = new Date(2026, 11, 17, 10);
const ids = LESSONS.filter((l) => l.area !== 'chain').map((l) => l.id);

describe('복습 바구니 고르기', () => {
  it('끝낸 놀이가 3개보다 적으면 바구니가 없다', () => {
    expect(chooseBasket([], {}, today)).toEqual([]);
    expect(chooseBasket(ids.slice(0, 2), {}, today)).toEqual([]);
  });

  it('끝낸 놀이에서만 3~5개를 고른다', () => {
    expect(chooseBasket(ids.slice(0, 3), {}, today)).toHaveLength(3);
    const many = ids.slice(0, 12);
    const got = chooseBasket(many, {}, today);
    expect(got).toHaveLength(5);
    got.forEach((id) => expect(many).toContain(id));
    expect(new Set(got).size).toBe(got.length);
  });

  it('같은 날이면 같은 바구니', () => {
    const many = ids.slice(0, 12);
    expect(chooseBasket(many, {}, today)).toEqual(chooseBasket(many, {}, new Date(2026, 11, 17, 20)));
  });

  it('하루 넘게 안 한 놀이와 힌트를 많이 본 놀이를 먼저, 오늘 한 놀이는 나중에', () => {
    const done = ids.slice(0, 8);
    const stats = Object.fromEntries(done.map((id) => [id, { plays: 1, hints: 0, lastPlayed: '2026-12-17T01:00:00Z' }])) as Record<LessonId, { plays: number; hints: number; lastPlayed: string }>;
    stats[done[6]] = { plays: 2, hints: 6, lastPlayed: '2026-12-17T01:00:00Z' }; // 힌트를 많이 봄
    stats[done[7]] = { plays: 1, hints: 0, lastPlayed: '2026-12-10T01:00:00Z' }; // 일주일 전
    const got = chooseBasket(done, stats, today);
    expect(got).toContain(done[6]);
    expect(got).toContain(done[7]);
  });

  it('같은 종류가 잇달아 나오지 않게 섞는다 (피할 수 있을 때)', () => {
    const got = chooseBasket(ids, {}, today).map((id) => getLesson(id).area);
    for (let i = 1; i < got.length; i++) expect(got[i]).not.toBe(got[i - 1]);
  });

  it('섞기: 피할 수 없을 때만 잇단다', () => {
    const list = [{ area: 'a' }, { area: 'a' }, { area: 'b' }, { area: 'a' }];
    expect(mixKinds(list).map((x) => x.area)).toEqual(['a', 'b', 'a', 'a']);
  });

  it('도장 사슬 놀이는 넣지 않는다', () => {
    const all = LESSONS.map((l) => l.id);
    chooseBasket(all, {}, today).forEach((id) => expect(getLesson(id).area).not.toBe('chain'));
  });

  it('바구니 문제는 그날 수가 정해진다', () => {
    const pick = ids.slice(0, 3);
    expect(basketLessons(pick, today)).toEqual(basketLessons(pick, new Date(2026, 11, 17, 22)));
    expect(basketLessons(pick, today).map((l) => l.id)).toEqual(pick);
  });

  it('기억은 같은 날, 끝낸 놀이로만 된 3~5개일 때만 쓴다', () => {
    const pick = ids.slice(0, 3);
    const memo = JSON.stringify({ date: '2026-12-17', ids: pick });
    expect(parseBasket(memo, '2026-12-17', ids)).toEqual(pick);
    expect(parseBasket(memo, '2026-12-18', ids)).toBeNull();
    expect(parseBasket(memo, '2026-12-17', ids.slice(0, 2))).toBeNull();
    expect(parseBasket('{망가짐', '2026-12-17', ids)).toBeNull();
    expect(parseBasket(null, '2026-12-17', ids)).toBeNull();
    expect(parseBasket(JSON.stringify({ date: '2026-12-17', ids: ['nope', ...pick] }), '2026-12-17', ids)).toBeNull();
  });
});
