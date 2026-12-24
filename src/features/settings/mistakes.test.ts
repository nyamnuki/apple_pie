import { beforeEach, describe, expect, it } from 'vitest';
import { clearMistakes, missedLately, mistakeOf, MISTAKES, MISTAKES_KEY, noteMistake, oftenMistakes, readMistakes, type MistakeNote } from './mistakes';
import { LESSONS } from '../../data/math/lessons';
import { lessonForPlay } from '../math/variation';
import { answerOf } from '../math/answers';
import { en } from '../../i18n/locales/en';
import type { MathScene } from '../../types/math';

const day = new Date(2026, 11, 25);

describe('틀린 답이 어떤 실수인지', () => {
  it.each<[string, MathScene, Parameters<typeof mistakeOf>[1], ReturnType<typeof mistakeOf>]>([
    ['하나 덜 셈', { kind: 'count', item: 'apple', total: 14 }, 13, 'offByOne'],
    ['맞은 답', { kind: 'count', item: 'apple', total: 14 }, 14, null],
    ['빼기인데 더함', { kind: 'subtract', item: 'apple', start: 13, remove: 5 }, 18, 'opposite'],
    ['처음 수 그대로', { kind: 'subtract', item: 'apple', start: 13, remove: 5 }, 13, 'givenNumber'],
    ['10을 빠뜨림', { kind: 'add', item: 'apple', start: 9, add: 6 }, 5, 'lostTen'],
    ['자리를 바꿈', { kind: 'groups', item: 'gem', size: 10, groups: 3, ones: 5 }, 53, 'digits'],
    ['반대쪽으로 뜀', { kind: 'hops', start: 12, hop: -5 }, 17, 'opposite'],
    ['그냥 더함', { kind: 'times', item: 'apple', groups: 4, size: 5 }, 9, 'justAdded'],
    ['두 가지로 읽힘 (하나 덜 셈, 그냥 더함)', { kind: 'times', item: 'apple', groups: 3, size: 2 }, 5, null],
    ['뒤에서 셈', { kind: 'ordinal', items: ['owl', 'frog', 'bee', 'bird', 'bat'], position: 2 }, 'bird', 'otherEnd'],
    ['긴바늘을 읽음', { kind: 'clock', hour: 8, half: true }, '6:00', 'clockHands'],
    ['정각으로 읽음', { kind: 'clock', hour: 8, half: true }, '8:00', 'clockHands'],
    ['한 시간 차이는 세지 않는다', { kind: 'clock', hour: 11, half: false }, '12:00', null],
    ['어느 쪽이 많은지', { kind: 'compare', itemA: 'apple', itemB: 'pear', a: 5, b: 7 }, 'a', null],
  ])('%s', (_, scene, answer, kind) => expect(mistakeOf(scene, answer)).toBe(kind));

  it('맞은 답은 언제나 실수가 아니고, 실제로 나오는 선택지에서 모든 실수가 나온다', () => {
    const seen = new Set<string>();
    for (const lesson of LESSONS)
      for (let p = 0; p < 40; p++) {
        const v = lessonForPlay(lesson, p, p % 2 ? 'hard' : 'normal');
        expect(mistakeOf(v.apply, answerOf(v.apply))).toBeNull();
        for (const c of v.applyChoices) seen.add(mistakeOf(v.apply, c) ?? '');
      }
    for (const kind of MISTAKES) expect([...seen], kind).toContain(kind);
  });

  it('실수마다 어른에게 보여 줄 말이 있다', () => {
    for (const kind of MISTAKES) expect(en.parent.mistakes[kind].tip.length).toBeGreaterThan(10);
  });
});

describe('적어 두기와 보여 주기', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  });
  const scene: MathScene = { kind: 'count', item: 'apple', total: 14 };

  it('한 문제에서 처음 고른 틀린 답만 적고, 60개까지만 둔다', () => {
    noteMistake('counting1', scene, 13, 0, day);
    noteMistake('counting1', scene, 15, 1, day);
    noteMistake('counting1', scene, 14, 0, day);
    expect(readMistakes()).toEqual([{ kind: 'offByOne', lesson: 'counting1', day: '2026-12-25' }]);
    for (let i = 0; i < 80; i++) noteMistake('counting1', scene, 13, 0, day);
    expect(readMistakes()).toHaveLength(60);
    clearMistakes();
    expect(readMistakes()).toEqual([]);
  });

  it('망가진 기록은 버린다', () => {
    for (const bad of ['{', '{}', '[1,null,{"kind":"x"}]']) {
      store.set(MISTAKES_KEY, bad);
      expect(readMistakes()).toEqual([]);
    }
  });

  it('30일 안에 세 번 나온 것만, 많은 순서로 둘까지', () => {
    const note = (kind: MistakeNote['kind'], lesson: MistakeNote['lesson'], n: number, d = '2026-12-20'): MistakeNote[] => Array.from({ length: n }, () => ({ kind, lesson, day: d }));
    expect(oftenMistakes(note('offByOne', 'counting1', 2), day)).toEqual([]);
    expect(oftenMistakes(note('offByOne', 'counting1', 9, '2026-11-01'), day)).toEqual([]);
    const list = [...note('offByOne', 'measure1', 2), ...note('offByOne', 'counting1', 1), ...note('opposite', 'subtraction1', 5), ...note('digits', 'tens1', 4)];
    expect(oftenMistakes(list, day)).toEqual([{ kind: 'opposite', lessons: ['subtraction1'] }, { kind: 'digits', lessons: ['tens1'] }]);
    expect(oftenMistakes(list.slice(0, 3), day)).toEqual([{ kind: 'offByOne', lessons: ['counting1', 'measure1'] }]);
  });
});

describe('며칠 안에 틀린 놀이', () => {
  const note = (lesson: MistakeNote['lesson'], day: string): MistakeNote => ({ kind: 'offByOne', lesson, day });
  it('어제부터 사흘 전까지, 최근 것부터, 놀이마다 한 번', () => {
    const notes = [note('counting1', '2026-12-20'), note('addition1', '2026-12-22'), note('counting1', '2026-12-23'), note('subtraction1', '2026-12-24'), note('addition1', '2026-12-24'), note('comparing1', '2026-12-25')];
    // 나흘 넘은 것과 오늘 것은 빠진다
    expect(missedLately(notes, new Date(2026, 11, 25, 9))).toEqual(['subtraction1', 'addition1', 'counting1']);
    expect(missedLately(notes, new Date(2027, 0, 5))).toEqual([]);
    expect(missedLately([], new Date(2026, 11, 25))).toEqual([]);
  });
});
