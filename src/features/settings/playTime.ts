import { dateKey, DATE_KEY } from '../../utils/dates';
import { readString, writeString } from '../../services/storage/localStore';

// ===== 어른 화면: 놀이 시간 =====
// 화면을 보며 노는 동안(최근 2분 안에 누르거나 키를 친 동안)만 초를 세어 날짜별로 따로 된 칸(mathTown.playTime)에 둔다.
// 진행 저장 형식은 그대로다. 아이 화면에는 보이지 않고, 어른 화면 '이번 주 한눈에'에만 나온다.

export const PLAY_TIME_KEY = 'mathTown.playTime';
export const KEEP_DAYS = 14; // 이만큼 지난 날은 지운다
const DAY_MAX = 24 * 60 * 60;

export type PlayTimeLog = Record<string, number>; // '2026-12-18' → 초

// 읽기. 망가진 값은 버린다.
export function readPlayTime(): PlayTimeLog {
  try {
    const v = JSON.parse(readString(PLAY_TIME_KEY) ?? 'null') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: PlayTimeLog = {};
    for (const [k, s] of Object.entries(v as Record<string, unknown>)) {
      if (DATE_KEY.test(k) && typeof s === 'number' && Number.isFinite(s) && s > 0) out[k] = Math.min(Math.floor(s), DAY_MAX);
    }
    return out;
  } catch {
    return {};
  }
}

// 오늘에 초를 더하고, 오래된 날은 지운다
export function addPlayTime(log: PlayTimeLog, seconds: number, now = new Date()): PlayTimeLog {
  if (!(seconds > 0)) return log;
  const today = dateKey(now);
  const next: PlayTimeLog = { ...log, [today]: Math.min((log[today] ?? 0) + Math.floor(seconds), DAY_MAX) };
  const keep = new Set(lastDays(now, KEEP_DAYS));
  for (const k of Object.keys(next)) if (!keep.has(k)) delete next[k];
  return next;
}

export function savePlayTime(seconds: number, now = new Date()): void {
  writeString(PLAY_TIME_KEY, JSON.stringify(addPlayTime(readPlayTime(), seconds, now)));
}

// 오늘부터 거꾸로 n일의 날짜
function lastDays(now: Date, n: number): string[] {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(dateKey(d));
    d.setDate(d.getDate() - 1);
  }
  return out;
}

// 분으로 (조금이라도 놀았으면 1분)
const toMinutes = (s: number) => (s > 0 ? Math.max(1, Math.round(s / 60)) : 0);

// 오늘과 최근 7일(오늘 포함) 놀이 시간, 분
export function playMinutes(log: PlayTimeLog, now = new Date()): { today: number; week: number } {
  const week = lastDays(now, 7).reduce((sum, k) => sum + (log[k] ?? 0), 0);
  return { today: toMinutes(log[dateKey(now)] ?? 0), week: toMinutes(week) };
}

// 어른 화면에서 진행을 모두 지울 때 함께 지운다
export const clearPlayTime = () => writeString(PLAY_TIME_KEY, '{}');
