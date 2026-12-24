import { LESSONS, getLesson } from '../../data/math/lessons';
import { reviewScore, type DailyStat } from '../daily/daily';
import { missedLately, readMistakes } from '../settings/mistakes';
import { lessonForSeed } from '../math/variation';
import { dateKey } from '../../utils/dates';
import { readString, removeKey, writeString } from '../../services/storage/localStore';
import type { Level } from '../../data/math/sceneRules';
import type { LessonId, MathLesson } from '../../types/math';

// ===== 복습 바구니 =====
// 끝낸 놀이에서 '해 보기' 문제를 3~5개 섞어 푼다 (개선 프롬프트 2-3).
//  - 하루 넘게 안 한 놀이, 힌트를 많이 본 놀이를 먼저 (오늘의 문제와 같은 점수: daily.ts reviewScore)
//  - 요 며칠 처음 답을 틀린 놀이는 그보다도 먼저, 둘까지만 (어려운 것만 모이지 않게: settings/mistakes.ts missedLately)
//  - 같은 종류(영역)가 잇달아 나오지 않게 섞는다 (피할 수 없을 때만 잇단다)
//  - 하루 동안은 같은 바구니 (따로 된 칸 mathTown.basket 에 기억. 저장 형식은 바꾸지 않는다)
// 점수·시간 제한·벌칙은 없다. 끝내면 '바구니를 다 채웠어요'만.

export const BASKET_KEY = 'mathTown.basket';
export const BASKET_DONE_KEY = 'mathTown.basketDone';
export const BASKET_MIN = 3;
export const BASKET_MAX = 5;
const MISSED_MAX = 2;

// 도장 사슬(장부) 놀이는 장부 화면과 이어져 있어 바구니에 넣지 않는다
const reviewable = (completed: readonly LessonId[]) => LESSONS.filter((l) => completed.includes(l.id) && l.area !== 'chain');

const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

// 끝낸 놀이가 3개보다 적으면 바구니는 없다 (빈 배열)
export function chooseBasket(completed: readonly LessonId[], stats: Partial<Record<LessonId, DailyStat>>, today: Date, missed: readonly LessonId[] = []): LessonId[] {
  const done = reviewable(completed);
  if (done.length < BASKET_MIN) return [];
  const n = dayNumber(today);
  const again = missed.filter((id) => done.some((l) => l.id === id)).slice(0, MISSED_MAX);
  // 다시 만날 놀이, 그다음은 점수가 높은 것부터. 같은 점수면 날짜마다 돌아가며 (매일 같은 놀이만 나오지 않게)
  const ranked = done
    .map((l, i) => ({ l, score: reviewScore(stats[l.id], today), turn: (i + n) % done.length }))
    .sort((a, b) => Number(again.includes(b.l.id)) - Number(again.includes(a.l.id)) || b.score - a.score || a.turn - b.turn)
    .map((x) => x.l)
    .slice(0, Math.min(BASKET_MAX, done.length));
  return mixKinds(ranked).map((l) => l.id);
}

// 같은 영역이 잇달아 나오지 않게: 순서대로 보며, 바로 앞과 다른 영역 가운데 가장 앞의 것을 고른다
export function mixKinds<T extends { area: string }>(list: readonly T[]): T[] {
  const left = [...list];
  const out: T[] = [];
  while (left.length > 0) {
    const last = out[out.length - 1];
    let i = last ? left.findIndex((x) => x.area !== last.area) : 0;
    if (i < 0) i = 0;
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}

// 바구니의 문제들 (그날 수가 정해진다: 같은 날 다시 열어도 같은 문제)
export function basketLessons(ids: readonly LessonId[], today: Date, level: Level = 'normal', boostOf: (id: LessonId) => number = () => 0): MathLesson[] {
  const n = dayNumber(today);
  return ids.map((id, i) => lessonForSeed(getLesson(id), n * 7 + i + 3, level, boostOf(id)));
}

// 기억한 바구니: 같은 날이고 모두 끝낸 놀이면 그대로
export function parseBasket(text: string | null, date: string, completed: readonly LessonId[]): LessonId[] | null {
  if (!text) return null;
  try {
    const memo = JSON.parse(text) as { date?: unknown; ids?: unknown };
    if (memo.date !== date || !Array.isArray(memo.ids)) return null;
    const ids = memo.ids.filter((id): id is LessonId => typeof id === 'string' && reviewable(completed).some((l) => l.id === id));
    if (ids.length < BASKET_MIN || ids.length !== memo.ids.length || ids.length > BASKET_MAX) return null;
    return ids;
  } catch {
    return null;
  }
}

export function rememberedBasket(completed: readonly LessonId[], stats: Partial<Record<LessonId, DailyStat>>, today: Date = new Date()): LessonId[] {
  const date = dateKey(today);
  const kept = parseBasket(readString(BASKET_KEY), date, completed);
  if (kept) return kept;
  const ids = chooseBasket(completed, stats, today, missedLately(readMistakes(), today));
  if (ids.length > 0) writeString(BASKET_KEY, JSON.stringify({ date, ids }));
  return ids;
}

// 푸는 중에 나갔다가 같은 날 다시 열면 풀던 문제부터: 몇 문제를 풀었는지 같은 칸에 적어 둔다.
// 기억한 바구니와 문제가 다르거나 망가졌으면 처음(0)부터
export function readBasketAt(ids: readonly LessonId[], today: Date = new Date()): number {
  try {
    const memo = JSON.parse(readString(BASKET_KEY) ?? 'null') as { date?: unknown; ids?: unknown; at?: unknown } | null;
    if (memo?.date !== dateKey(today) || JSON.stringify(memo.ids) !== JSON.stringify(ids)) return 0;
    return typeof memo.at === 'number' && Number.isInteger(memo.at) && memo.at > 0 && memo.at < ids.length ? memo.at : 0;
  } catch {
    return 0;
  }
}
// 다 풀면(at 이 문제 수와 같으면) 0 으로: 다시 열면 처음부터 한 번 더 할 수 있다
export const writeBasketAt = (ids: readonly LessonId[], at: number, today: Date = new Date()) =>
  writeString(BASKET_KEY, JSON.stringify({ date: dateKey(today), ids, at: at < ids.length ? at : 0 }));

export const basketReady = (completed: readonly LessonId[]) => reviewable(completed).length >= BASKET_MIN;
export const basketDoneToday = (today: Date = new Date()) => readString(BASKET_DONE_KEY) === dateKey(today);
// 어른 설정의 '진행 상황 지우기': 오늘 바구니와 '오늘 채웠다'는 표시까지
export const clearBasket = () => [BASKET_KEY, BASKET_DONE_KEY].forEach(removeKey);
export const markBasketDone = (today: Date = new Date()) => writeString(BASKET_DONE_KEY, dateKey(today));

// 오늘의 놀이가 바구니인 날: 모두 해 본 아이(다시 해 보기)이고, 바구니가 있고, 오늘 아직 안 채웠을 때.
// 오늘의 놀이 버튼·큰 지도 화살표·마을 안 '여기부터' 가 모두 이것 하나로 정한다 (서로 다른 곳을 가리키지 않게).
// 바구니를 다 채운 날은 오늘의 놀이가 그 다시 해 보기 놀이로 넘어간다.
export const isBasketDay = (pick: { kind: 'new' | 'review' } | null, completed: readonly LessonId[], today: Date = new Date()) =>
  pick?.kind === 'review' && basketReady(completed) && !basketDoneToday(today);
