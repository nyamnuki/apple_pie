import { readString, writeString } from '../../services/storage/localStore';

// ===== 시계 맞추기 =====
// 적힌 시각이 되게 바늘을 직접 돌린다. 앱의 시계 놀이는 시계를 보고 시각을 고르기만 했고, 시각을 시계에 나타내는 놀이는 없었다.
// 짧은바늘과 '몇 시', 긴바늘과 '몇 분'이 같은 색이라 글을 못 읽어도 어느 바늘을 볼지 안다.
//  - 한 번에 5판. 점수·시간 제한·벌칙 없음. 바늘을 손가락으로 돌리거나 단추로 돌린다
//  - 짧은바늘은 긴바늘을 따라 조금씩 움직인다 (3시 30분이면 3과 4 사이)
//  - 틀리면 어느 바늘을 다시 볼지 알려 주고, 두 번 틀리면 바늘을 맞춰 보여 주며 같이 찾는다
//  - 마지막 단계는 '30분 뒤, 1시간 뒤': 시계가 지금 시각에서 출발하고, 긴바늘이 12를 지나면 진짜 시계처럼 짧은바늘도 따라간다
//  - 단계 0~3 은 따로 된 칸(mathTown.setClock)에만 둔다: 게임 저장(mathTown.save) 형식은 바꾸지 않는다

export const ROUNDS = 5;
export const MAX_STAGE = 3;
export const SET_CLOCK_KEY = 'mathTown.setClock';

export interface Time {
  hour: number; // 1~12
  minute: number; // 0~55
  after?: number; // 마지막 단계: 지금 시각에서 몇 분 뒤인지. hour·minute 는 맞출 시각
}
export const START: Time = { hour: 12, minute: 0 }; // 바늘은 늘 12시에서 출발한다
export const sameTime = (a: Time, b: Time) => a.hour === b.hour && a.minute === b.minute;
export const timeValue = (t: Time) => t.hour * 60 + t.minute;
// 시계가 출발하는 시각
export function startOf(want: Time): Time {
  if (!want.after) return START;
  const at = ((want.hour % 12) * 60 + want.minute - want.after + 720) % 720;
  return { hour: Math.floor(at / 60) || 12, minute: at % 60 };
}

const clampStage = (s: number) => Math.max(0, Math.min(MAX_STAGE, Math.round(s)));
// 긴바늘이 한 번에 움직이는 만큼. 0: 정각만 맞추는 단계라 긴바늘은 12에 그대로
export const minuteStep = (stage: number) => [0, 15, 5, 15][clampStage(stage)];

export function turnHour(t: Time, d: number): Time {
  return { ...t, hour: ((t.hour - 1 + d + 24) % 12) + 1 };
}
// 긴바늘이 12를 지나도 몇 시는 그대로 둔다: 두 바늘을 따로 맞추는 놀이라서
// linked: '몇 분 뒤' 단계에서는 진짜 시계처럼, 12를 지나면 몇 시도 바뀐다
export function turnMinute(t: Time, d: number, linked = false): Time {
  const next = { ...t, minute: (t.minute + d + 60) % 60 };
  return linked ? turnHour(next, Math.floor((t.minute + d) / 60)) : next;
}

// 바늘 각도 (12시 방향이 0도, 시계 방향)
export const hourAngle = (t: Time) => (t.hour % 12) * 30 + t.minute / 2;
export const minuteAngle = (t: Time) => t.minute * 6;
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

export type Hand = 'hour' | 'minute';
// 손가락이 닿은 곳에서 가까운 바늘. 두 바늘이 거의 겹쳤으면 안쪽은 짧은바늘, 바깥쪽은 긴바늘 (far: 짧은바늘 끝보다 먼지)
export function nearestHand(t: Time, angle: number, far: boolean, step: number): Hand {
  if (step === 0) return 'hour';
  const h = apart(angle, hourAngle(t));
  const m = apart(angle, minuteAngle(t));
  if (Math.abs(h - m) < 12) return far ? 'minute' : 'hour';
  return h < m ? 'hour' : 'minute';
}
// 바늘을 손가락 쪽으로: 짧은바늘은 숫자마다, 긴바늘은 step 분마다 멈춘다
export function pointHand(t: Time, hand: Hand, angle: number, step: number, linked = false): Time {
  if (hand === 'hour') {
    const n = (Math.round((angle - t.minute / 2) / 30) + 12) % 12;
    return { ...t, hour: n === 0 ? 12 : n };
  }
  const minute = (Math.round(angle / 6 / step) * step) % 60;
  // 가까운 쪽으로 돌린 것으로 본다: 45분에서 0분으로 가면 12를 지난 것. 딱 반 바퀴면 앞으로 (30분에서 12를 콕 누르면 30분 뒤)
  const d = minute - t.minute;
  return linked ? turnMinute(t, d <= -30 ? d + 60 : d > 30 ? d - 60 : d, true) : { ...t, minute };
}

export type Verdict = 'right' | 'swap' | 'hour' | 'minute';
export function judge(now: Time, want: Time): Verdict {
  if (sameTime(now, want)) return 'right';
  if (now.hour === want.hour) return 'minute';
  // 두 바늘을 바꾸어 맞춤 (3시 30분인데 짧은바늘이 6, 긴바늘이 3)
  if (now.hour % 12 === want.minute / 5 && now.minute === (want.hour % 12) * 5) return 'swap';
  return 'hour';
}

export function clockRounds(stage: number, rand: () => number = Math.random): Time[] {
  const s = clampStage(stage);
  const pick = <T>(list: T[]) => list.splice(Math.floor(rand() * list.length), 1)[0];
  // 정각 단계에는 12시를 내지 않는다: 바늘이 처음부터 거기 있다
  const hours = Array.from({ length: s === 0 ? 11 : 12 }, (_, i) => i + 1);
  if (s === 3) {
    const waits = [30, 30, 60, 60, 120];
    return Array.from({ length: ROUNDS }, () => ({ hour: pick(hours), minute: rand() < 0.5 ? 0 : 30, after: pick(waits) }));
  }
  const minutes = s === 0 ? [0, 0, 0, 0, 0] : s === 1 ? [30, 30, 30, 30, 0] : [5, 10, 15, 20, 25, 35, 40, 45, 50, 55];
  return Array.from({ length: ROUNDS }, () => {
    const minute = pick(minutes);
    const open = hours.filter((h) => !(h === 12 && minute === 0));
    const hour = open[Math.floor(rand() * open.length)];
    hours.splice(hours.indexOf(hour), 1);
    return { hour, minute };
  });
}

export function nextStage(stage: number, firstTries: number): number {
  if (firstTries >= ROUNDS - 1) return clampStage(stage + 1);
  if (firstTries <= 1) return clampStage(stage - 1);
  return clampStage(stage);
}
export function parseStage(text: string | null): number {
  try {
    const s = (JSON.parse(text ?? 'null') as { stage?: unknown } | null)?.stage;
    return typeof s === 'number' && Number.isFinite(s) ? clampStage(s) : 0;
  } catch {
    return 0;
  }
}
export const readStage = () => parseStage(readString(SET_CLOCK_KEY));
export const writeStage = (stage: number) => writeString(SET_CLOCK_KEY, JSON.stringify({ stage: clampStage(stage) }));
