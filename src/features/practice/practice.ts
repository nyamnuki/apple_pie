import { LESSONS, getLesson } from '../../data/math/lessons';
import { SKILL_GROUPS, type SkillId } from '../settings/skills';
import { mixKinds } from '../basket/basket';
import { lessonForSeed } from '../math/variation';
import type { Level } from '../../data/math/sceneRules';
import type { LessonId, MathArea, MathLesson } from '../../types/math';

// ===== 마음껏 풀기 =====
// 끝낸 놀이의 '해 보기' 문제만 끝없이 푼다. 종류를 하나 고르거나 골고루 섞는다.
//  - 아직 안 끝낸 놀이는 나오지 않는다 (배우지 않은 것을 찍지 않게)
//  - 재료·스티커·점수·시간 제한 없음. 진행 저장도 바꾸지 않는다 (쉬운 문제만 되풀이해 모으지 않게)
//  - 고른 놀이를 한 바퀴 다 낸 뒤에 다시 섞는다. 섞을 때 같은 종류가 잇달아 나오지 않게
//  - 최근에 나온 문제와 똑같은 문제는 되도록 피한다 (문제 수가 적은 놀이는 가장 오래된 것부터)

export const REST_EVERY = 20; // 몇 문제마다 '더 할까요, 쉴까요?' 를 물어보는지
const SEEN_MAX = 60;
const TRIES = 16;

export type PracticeKind = SkillId | 'mix';
export interface PracticeGroup {
  id: SkillId;
  lessons: LessonId[];
}

// 고를 수 있는 종류: 끝낸 놀이가 있는 것만. 구슬 목걸이는 상자를 직접 바꾸어 보는 놀이라 뺀다 (바구니와 같음)
export function practiceGroups(completed: readonly LessonId[]): PracticeGroup[] {
  return SKILL_GROUPS.filter((g) => g.id !== 'chain')
    .map((g) => ({ id: g.id, lessons: LESSONS.filter((l) => (g.areas as readonly MathArea[]).includes(l.area) && completed.includes(l.id)).map((l) => l.id) }))
    .filter((g) => g.lessons.length > 0);
}

export const practiceReady = (completed: readonly LessonId[]) => practiceGroups(completed).length > 0;

export const poolOf = (groups: readonly PracticeGroup[], kind: PracticeKind): LessonId[] => groups.filter((g) => kind === 'mix' || g.id === kind).flatMap((g) => g.lessons);

export interface Deck {
  pool: LessonId[];
  queue: LessonId[]; // 이번 바퀴에 남은 놀이
  last: LessonId | null;
  seen: string[]; // 최근 문제 (오래된 것부터)
}
export const newDeck = (pool: LessonId[]): Deck => ({ pool, queue: [], last: null, seen: [] });

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function refill(deck: Deck, rand: () => number): LessonId[] {
  const list = shuffled(deck.pool, rand).map(getLesson);
  // 앞 바퀴의 마지막 문제와도 다른 종류로 시작한다. 한 종류뿐이면 적어도 다른 놀이로
  const last = deck.last ? getLesson(deck.last) : null;
  let first = last ? list.findIndex((l) => l.area !== last.area) : 0;
  if (first < 0) first = Math.max(0, list.findIndex((l) => l.id !== last?.id));
  const [head] = list.splice(first, 1);
  return mixKinds([head, ...list]).map((l) => l.id);
}

// 다음 문제 하나. pool 이 비어 있으면 안 된다 (practiceReady 로 먼저 본다)
export function nextProblem(deck: Deck, level: Level = 'normal', boostOf: (id: LessonId) => number = () => 0, rand: () => number = Math.random): { deck: Deck; lesson: MathLesson } {
  const queue = deck.queue.length > 0 ? deck.queue : refill(deck, rand);
  const [id, ...rest] = queue;
  let best: { lesson: MathLesson; key: string; at: number } | null = null;
  for (let i = 0; i < TRIES; i++) {
    const lesson = lessonForSeed(getLesson(id), Math.floor(rand() * 1_000_000), level, boostOf(id));
    const key = `${id}:${JSON.stringify(lesson.apply)}`;
    const at = deck.seen.lastIndexOf(key);
    if (!best || at < best.at) best = { lesson, key, at };
    if (at < 0) break;
  }
  return { deck: { pool: deck.pool, queue: rest, last: id, seen: [...deck.seen, best!.key].slice(-SEEN_MAX) }, lesson: best!.lesson };
}
