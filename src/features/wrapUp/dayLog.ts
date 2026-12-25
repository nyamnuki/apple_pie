import { dateKey } from '../../utils/dates';
import { readString, removeKey, writeString } from '../../services/storage/localStore';
import { LESSONS } from '../../data/math/lessons';
import type { LessonId } from '../../types/math';
import { timeOfDay } from '../room/timeOfDay';
import type { BonusScreen } from '../../app/screens';
import { BLOCKS, BONUS_OF, COINS, COVER, DOTS, FROG, GRAPH, SET_CLOCK, SIZES, TRACE } from '../bonus/bonus';
import { addBonusDay } from '../bonus/bonusDays';

// ===== 오늘의 모험 끝: 마무리 장면 (개선 프롬프트 3-1) =====
// 오늘 끝낸 놀이와 받은 스티커를 따로 된 칸(mathTown.dayLog)에 적어 둔다. 진행 저장 형식은 그대로다.
// 마무리 장면은 놀이를 3개 끝낼 때마다, 또는 쉬어 가기 알림이 뜬 뒤 놀이를 하나 끝냈을 때 보상 화면 다음에 한 번 나온다.
// 연속 일수·점수·시간 제한은 쓰지 않는다. '더 하기'를 고르면 다음 3개를 끝낼 때까지 다시 나오지 않는다.

export const DAY_LOG_KEY = 'mathTown.dayLog';
export const WRAP_EVERY = 3; // 놀이 몇 개마다 마무리 장면

export interface DayLog {
  date: string; // 기기 날짜 '2026-12-17'
  lessons: LessonId[]; // 오늘 끝낸 놀이 (끝낸 순서, 같은 놀이를 다시 하면 또 적힌다)
  stickers: string[]; // 오늘 받은 스티커
  bonus: BonusScreen[]; // 오늘 끝까지 한 덤 놀이 (한 번씩만). 마무리 장면을 언제 띄울지에는 세지 않는다
  shownAt: number; // 마무리 장면을 마지막으로 보여 줬을 때 끝낸 놀이 수
  restAt: number | null; // 쉬어 가기 알림이 떴을 때 끝낸 놀이 수 (마지막 마무리 장면 뒤에 뜬 것만, 없으면 null)
  restBonus: boolean; // 그 알림 뒤에 덤 놀이를 끝까지 했는지 (놀이 목록으로 돌아갈 때 마무리 장면)
}

const LESSON_IDS = new Set<string>(LESSONS.map((l) => l.id));
const BONUS_IDS = new Set<string>([...Object.values(BONUS_OF), TRACE, DOTS, COVER, COINS, FROG, SET_CLOCK, GRAPH, SIZES, BLOCKS].map((b) => b.screen));
const empty = (date: string): DayLog => ({ date, lessons: [], stickers: [], bonus: [], shownAt: 0, restAt: null, restBonus: false });

// 오늘 기록 읽기. 다른 날 기록이거나 망가졌으면 빈 기록.
export function readDayLog(now = new Date()): DayLog {
  const today = dateKey(now);
  try {
    const v = JSON.parse(readString(DAY_LOG_KEY) ?? 'null') as Partial<DayLog> | null;
    if (!v || typeof v !== 'object' || v.date !== today) return empty(today);
    const lessons = Array.isArray(v.lessons) ? v.lessons.filter((id): id is LessonId => typeof id === 'string' && LESSON_IDS.has(id)).slice(-60) : [];
    const stickers = Array.isArray(v.stickers) ? v.stickers.filter((s): s is string => typeof s === 'string').slice(-60) : [];
    const bonus = Array.isArray(v.bonus) ? [...new Set(v.bonus.filter((b): b is BonusScreen => typeof b === 'string' && BONUS_IDS.has(b)))] : [];
    const shownAt = typeof v.shownAt === 'number' && Number.isInteger(v.shownAt) && v.shownAt >= 0 ? Math.min(v.shownAt, lessons.length) : 0;
    const restAt = typeof v.restAt === 'number' && Number.isInteger(v.restAt) && v.restAt >= 0 ? Math.min(v.restAt, lessons.length) : null;
    return { date: today, lessons, stickers, bonus, shownAt, restAt, restBonus: restAt !== null && v.restBonus === true };
  } catch {
    return empty(today);
  }
}

const write = (log: DayLog) => writeString(DAY_LOG_KEY, JSON.stringify(log));
// 어른 설정의 '진행 상황 지우기': 지운 놀이가 오늘의 마무리 장면에 남지 않게
// ('오늘은 여기까지'도 지운다: 새로 시작한 아이에게 오늘의 놀이가 숨겨진 채 남지 않게)
export const clearDayLog = () => [DAY_LOG_KEY, WRAP_STOP_KEY].forEach(removeKey);

// 놀이를 끝냈을 때 (보상 화면이 뜰 때)
export function noteFinished(lessonId: LessonId, sticker: string | null, now = new Date()): DayLog {
  const log = readDayLog(now);
  const next = { ...log, lessons: [...log.lessons, lessonId], stickers: sticker ? [...log.stickers, sticker] : log.stickers };
  write(next);
  return next;
}

// 골고루 바구니를 다 채웠을 때: 바구니에 섞인 놀이를 오늘 한 놀이로 적는다 (마무리 장면에 함께 보인다)
export function noteBasket(lessonIds: readonly LessonId[], now = new Date()): DayLog {
  const log = readDayLog(now);
  const next = { ...log, lessons: [...log.lessons, ...lessonIds].slice(-60) };
  write(next);
  return next;
}

// 덤 놀이를 끝까지 했을 때
export function noteBonus(screen: BonusScreen, now = new Date()): void {
  const log = readDayLog(now);
  write({ ...log, bonus: log.bonus.includes(screen) ? log.bonus : [...log.bonus, screen], restBonus: log.restAt !== null });
  addBonusDay(now); // 어른 화면 '이번 주 놀이'
}

// '오늘은 여기까지'를 고른 날: 처음 화면의 오늘의 놀이 버튼을 그날은 숨긴다 (따로 된 칸)
export const WRAP_STOP_KEY = 'mathTown.wrapStop';
export const markStoppedToday = (now = new Date()) => writeString(WRAP_STOP_KEY, dateKey(now));
export const stoppedToday = (now = new Date()) => readString(WRAP_STOP_KEY) === dateKey(now);

// 쉬어 가기 알림이 떴을 때
export function noteRest(now = new Date()): void {
  const log = readDayLog(now);
  if (log.restAt === null) write({ ...log, restAt: log.lessons.length });
}

// 지금 마무리 장면을 보여 줄 때인지
export function wrapUpDue(log: DayLog): boolean {
  const since = log.lessons.length - log.shownAt;
  return since >= WRAP_EVERY || (log.restAt !== null && log.lessons.length > log.restAt) || log.restBonus;
}

// 마무리 장면을 보여 줬다고 적기 ('더 하기'를 고르면 다음 3개 뒤에 다시)
export function markWrapUpShown(now = new Date()): DayLog {
  const log = readDayLog(now);
  const next = { ...log, shownAt: log.lessons.length, restAt: null, restBonus: false };
  write(next);
  return next;
}

// 장면에 보여 줄 놀이: 같은 놀이는 한 번만, 끝낸 순서대로
export const uniqueLessons = (log: DayLog): LessonId[] => [...new Set(log.lessons)];

// 마무리 장면에서 루루가 하는 말: 낮에는 간식 먹고 쉬러 가고, 저녁·밤에만 잘 시간이라고 한다
// (아침에 '이제 잘 시간'이라고 하면 아이가 헷갈린다)
export function wrapUpLine(now: Date): { key: 'wrapUp.bubble' | 'wrapUp.bubbleDay'; sleepy: boolean } {
  return timeOfDay(now) === 'day' ? { key: 'wrapUp.bubbleDay', sleepy: false } : { key: 'wrapUp.bubble', sleepy: true };
}
