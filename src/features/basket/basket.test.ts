import { describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { BASKET_KEY, basketLessons, chooseBasket, mixKinds, parseBasket, readBasketAt, rememberedBasket, writeBasketAt } from './basket';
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

  it('요 며칠 틀린 놀이를 먼저 담되 둘까지만', () => {
    const done = ids.slice(0, 12);
    const plain = chooseBasket(done, {}, today);
    const out = done.filter((id) => !plain.includes(id)); // 그냥은 안 담기는 놀이
    const got = chooseBasket(done, {}, today, out.slice(0, 3));
    expect(got).toHaveLength(5);
    expect(got).toContain(out[0]);
    expect(got).toContain(out[1]);
    expect(got).not.toContain(out[2]);
    // 아직 안 끝낸 놀이는 틀린 적이 있어도 담지 않는다
    expect(chooseBasket(done, {}, today, [ids[13]])).toEqual(plain);
  });

  it('적어 둔 틀린 답을 읽어 다음 날 바구니에 담는다', () => {
    store.clear();
    const done = ids.slice(0, 12);
    const out = done.find((id) => !chooseBasket(done, {}, today).includes(id))!;
    store.set('mathTown.mistakes', JSON.stringify([{ kind: 'offByOne', lesson: out, day: '2026-12-16' }]));
    expect(rememberedBasket(done, {}, today)).toContain(out);
    store.clear();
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

describe('풀던 바구니 이어 하기', () => {
  it('같은 날 같은 바구니면 풀던 문제부터, 다 풀거나 날이 바뀌면 처음부터', () => {
    store.clear();
    const done = ids.slice(0, 5);
    const basket = rememberedBasket(done, {}, today);
    expect(readBasketAt(basket, today)).toBe(0);
    writeBasketAt(basket, 2, today);
    expect(readBasketAt(basket, today)).toBe(2);
    expect(rememberedBasket(done, {}, today)).toEqual(basket); // 바구니 기억은 그대로
    expect(readBasketAt(basket, new Date(2026, 11, 18, 10))).toBe(0);
    expect(readBasketAt([...basket].reverse(), today)).toBe(0); // 다른 바구니
    writeBasketAt(basket, basket.length, today);
    expect(readBasketAt(basket, today)).toBe(0);
    for (const at of [99, -1, 1.5, '2', null]) {
      store.set(BASKET_KEY, JSON.stringify({ date: '2026-12-17', ids: basket, at }));
      expect(readBasketAt(basket, today)).toBe(0);
    }
    store.set(BASKET_KEY, '{oops');
    expect(readBasketAt(basket, today)).toBe(0);
  });
});
