import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'clear' | 'removeItem'> }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

import { DAY_LOG_KEY, markStoppedToday, markWrapUpShown, noteBasket, noteBonus, noteFinished, noteRest, readDayLog, stoppedToday, uniqueLessons, wrapUpDue, wrapUpLine } from './dayLog';
import { SAVE_KEY } from '../../services/storage/gameSave';
import { LESSONS } from '../../data/math/lessons';

const day = new Date(2026, 11, 17, 10);
const LESSON_IDS = LESSONS.map((l) => l.id);
const nextDay = new Date(2026, 11, 18, 10);

describe('오늘의 모험 끝 (마무리 장면)', () => {
  beforeEach(() => localStorage.clear());

  it('처음에는 빈 기록이고 마무리 장면이 없다', () => {
    const log = readDayLog(day);
    expect(log.lessons).toEqual([]);
    expect(wrapUpDue(log)).toBe(false);
  });

  it('놀이를 3개 끝내면 마무리 장면, 보여 준 뒤 다음 3개까지는 다시 나오지 않는다', () => {
    noteFinished('counting1', 'apple', day);
    expect(wrapUpDue(noteFinished('comparing1', null, day))).toBe(false);
    expect(wrapUpDue(noteFinished('counting1', 'acorn', day))).toBe(true);
    markWrapUpShown(day);
    expect(wrapUpDue(readDayLog(day))).toBe(false);
    noteFinished('addition1', null, day);
    expect(wrapUpDue(noteFinished('addition1', null, day))).toBe(false);
    expect(wrapUpDue(noteFinished('subtraction1', null, day))).toBe(true);
  });

  it('쉬어 가기 알림 뒤에는 놀이 하나만 끝내도 마무리 장면', () => {
    noteFinished('counting1', null, day);
    noteRest(day);
    expect(wrapUpDue(readDayLog(day))).toBe(false); // 알림 뒤에 끝낸 놀이가 있어야
    expect(wrapUpDue(noteFinished('comparing1', null, day))).toBe(true);
    markWrapUpShown(day);
    expect(readDayLog(day).restAt).toBeNull();
  });

  it('오늘 한 놀이는 한 번씩만 보여 주고, 받은 스티커를 모은다', () => {
    noteFinished('counting1', 'apple', day);
    noteFinished('comparing1', null, day);
    const log = noteFinished('counting1', 'acorn', day);
    expect(uniqueLessons(log)).toEqual(['counting1', 'comparing1']);
    expect(log.stickers).toEqual(['apple', 'acorn']);
  });

  it('덤 놀이는 한 번씩만 적고, 마무리 장면을 띄우는 수에는 세지 않는다', () => {
    noteFinished('counting1', null, day);
    noteBonus('balance', day);
    noteBonus('quick', day);
    noteBonus('balance', day);
    const log = noteFinished('comparing1', null, day);
    expect(log.bonus).toEqual(['balance', 'quick']);
    expect(wrapUpDue(log)).toBe(false);
    expect(readDayLog(nextDay).bonus).toEqual([]);
    localStorage.setItem(DAY_LOG_KEY, JSON.stringify({ date: '2026-12-17', lessons: ['counting1'], stickers: [], shownAt: 0, restAt: null })); // 옛 기록
    expect(readDayLog(day)).toMatchObject({ lessons: ['counting1'], bonus: [] });
    localStorage.setItem(DAY_LOG_KEY, JSON.stringify({ date: '2026-12-17', lessons: [], stickers: [], bonus: ['nope', 'quick', 'quick', 3] }));
    expect(readDayLog(day).bonus).toEqual(['quick']);
  });

  it('쉬어 가기 알림 뒤에 덤 놀이를 끝까지 하면 마무리 장면, 알림 앞에 한 것은 세지 않는다', () => {
    noteBonus('quick', day);
    noteRest(day);
    expect(wrapUpDue(readDayLog(day))).toBe(false);
    noteBonus('quick', day); // 앞에 했던 놀이를 또 해도
    expect(readDayLog(day)).toMatchObject({ restBonus: true, bonus: ['quick'] });
    expect(wrapUpDue(readDayLog(day))).toBe(true);
    markWrapUpShown(day);
    expect(wrapUpDue(readDayLog(day))).toBe(false);
    noteBonus('quick', day);
    expect(wrapUpDue(readDayLog(day))).toBe(false);
  });

  it('날이 바뀌면 새 기록', () => {
    noteFinished('counting1', 'apple', day);
    expect(readDayLog(nextDay).lessons).toEqual([]);
  });

  it('망가진 기록이나 없는 놀이 이름은 버린다', () => {
    localStorage.setItem(DAY_LOG_KEY, '{oops');
    expect(readDayLog(day).lessons).toEqual([]);
    localStorage.setItem(DAY_LOG_KEY, JSON.stringify({ date: '2026-12-17', lessons: ['counting1', 'nope', 3], stickers: [1, 'apple'], shownAt: 99, restAt: 'yes' }));
    const log = readDayLog(day);
    expect(log.lessons).toEqual(['counting1']);
    expect(log.stickers).toEqual(['apple']);
    expect(log.shownAt).toBe(1);
    expect(log.restAt).toBeNull();
  });

  it('진행 저장(mathTown.save)은 건드리지 않는다', () => {
    localStorage.setItem(SAVE_KEY, 'keep');
    noteFinished('counting1', 'apple', day);
    noteRest(day);
    markWrapUpShown(day);
    expect(localStorage.getItem(SAVE_KEY)).toBe('keep');
  });

  it('골고루 바구니를 채우면 섞인 놀이를 오늘 한 놀이로 적는다', () => {
    noteFinished('counting1', null, day);
    const ids = LESSON_IDS.slice(0, 3);
    const log = noteBasket(ids, day);
    expect(log.lessons.slice(-3)).toEqual(ids);
    expect(wrapUpDue(log)).toBe(true);
  });

  it("'오늘은 여기까지'를 고른 날만 기억한다", () => {
    expect(stoppedToday(day)).toBe(false);
    markStoppedToday(day);
    expect(stoppedToday(day)).toBe(true);
    expect(stoppedToday(nextDay)).toBe(false);
  });
});

describe('마무리 장면 루루의 말', () => {
  it('낮에는 간식 먹고 쉬러 가고, 저녁·밤에만 잘 시간', () => {
    expect(wrapUpLine(new Date(2026, 11, 20, 10))).toEqual({ key: 'wrapUp.bubbleDay', sleepy: false });
    expect(wrapUpLine(new Date(2026, 11, 20, 18))).toEqual({ key: 'wrapUp.bubble', sleepy: true });
    expect(wrapUpLine(new Date(2026, 11, 20, 22))).toEqual({ key: 'wrapUp.bubble', sleepy: true });
  });
});
