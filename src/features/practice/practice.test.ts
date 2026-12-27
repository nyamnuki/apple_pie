import { en } from '../../i18n/locales/en';
import { describe, expect, it } from 'vitest';
import { LESSONS, getLesson } from '../../data/math/lessons';
import { answerOf } from '../math/answers';
import type { LessonId } from '../../types/math';
import { newDeck, nextProblem, poolOf, practiceGroups, practiceReady } from './practice';

const ALL = LESSONS.map((l) => l.id);
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function draw(pool: LessonId[], n: number, seed = 7) {
  const rand = seeded(seed);
  let deck = newDeck(pool);
  return Array.from({ length: n }, () => {
    const r = nextProblem(deck, 'normal', () => 0, rand);
    deck = r.deck;
    return r.lesson;
  });
}

describe('마음껏 풀기', () => {
  it('끝낸 놀이가 없거나 구슬 목걸이뿐이면 열리지 않는다', () => {
    expect(practiceReady([])).toBe(false);
    expect(practiceReady(LESSONS.filter((l) => l.area === 'chain').map((l) => l.id))).toBe(false);
    expect(practiceReady(['counting1'])).toBe(true);
  });

  it('끝낸 놀이만 종류별로 모으고, 다 끝내면 구슬 목걸이 말고는 모든 놀이가 한 번씩 들어 있다', () => {
    expect(practiceGroups(['counting1', 'patterns1'])).toEqual([
      { id: 'counting', lessons: ['counting1'] },
      { id: 'patterns', lessons: ['patterns1'] },
    ]);
    const mix = poolOf(practiceGroups(ALL), 'mix');
    expect([...mix].sort()).toEqual(LESSONS.filter((l) => l.area !== 'chain').map((l) => l.id).sort());
  });

  it('섞으면 한 바퀴에 놀이마다 한 번씩 나오고, 같은 종류가 잇달아 나오지 않는다', () => {
    const mix = poolOf(practiceGroups(ALL), 'mix');
    for (let seed = 1; seed <= 20; seed++) {
      const got = draw(mix, mix.length * 2, seed);
      expect(new Set(got.slice(0, mix.length).map((l) => l.id)).size).toBe(mix.length);
      expect(new Set(got.slice(mix.length).map((l) => l.id)).size).toBe(mix.length);
      expect(got[mix.length].area).not.toBe(got[mix.length - 1].area);
    }
  });

  it('문제가 나오는 놀이마다 짧은 질문이 있다', () => {
    expect(Object.keys(en.practice.short).sort()).toEqual([...poolOf(practiceGroups(ALL), 'mix')].sort());
  });

  it('한 종류만 고르면 그 종류만 나온다', () => {
    const groups = practiceGroups(ALL);
    for (const g of groups) for (const l of draw(poolOf(groups, g.id), 12)) expect(g.lessons).toContain(l.id);
  });

  it('놀이 하나로 오래 풀어도 바로 앞과 똑같은 문제가 나오지 않고, 답이 늘 보기 안에 있다', () => {
    for (const id of poolOf(practiceGroups(ALL), 'mix')) {
      const got = draw([id], 40);
      got.forEach((l, i) => {
        expect(l.applyChoices, id).toContain(answerOf(l.apply));
        if (i > 0) expect(JSON.stringify(l.apply), id).not.toBe(JSON.stringify(got[i - 1].apply));
      });
      expect(getLesson(id).id).toBe(id);
    }
  });
});
