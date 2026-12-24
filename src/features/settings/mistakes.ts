import { DATE_KEY, dateKey } from '../../utils/dates';
import { readString, removeKey, writeString } from '../../services/storage/localStore';
import { LESSONS } from '../../data/math/lessons';
import { answerOf } from '../math/answers';
import type { LessonId, MathAnswer, MathScene } from '../../types/math';

// ===== 자주 하는 실수 (어른 화면에만) =====
// '해 보기'에서 처음 고른 틀린 답이 어떤 실수인지 보고, 같은 실수가 여러 번이면 어른에게 도와줄 말을 알려 준다.
// 선택지가 아이가 하기 쉬운 실수로 만들어져 있어서 (math/variation.ts numberChoices) 무엇을 골랐는지로 알 수 있다.
// 아이 화면에는 아무것도 보이지 않는다. 게임 저장과 다른 칸(mathTown.mistakes)에 최근 것만 둔다.

export const MISTAKES = ['offByOne', 'opposite', 'givenNumber', 'justAdded', 'digits', 'lostTen', 'clockHands', 'otherEnd'] as const;
export type Mistake = (typeof MISTAKES)[number];

export const MISTAKES_KEY = 'mathTown.mistakes';
const KEEP = 60; // 최근 것만
const KEEP_DAYS = 30;
const ENOUGH = 3; // 찍다가 우연히 고른 것과 구별하려고 같은 실수가 세 번은 있어야 보여 준다
const SHOWN = 2;

// 틀린 답이 어떤 실수인지. 두 가지로 읽히면(3 × 2 에서 5 = 하나 덜 셈 = 그냥 더함) 짐작하지 않고 null
export function mistakeOf(scene: MathScene, answer: MathAnswer): Mistake | null {
  const right = answerOf(scene);
  if (answer === right) return null;
  const found = new Set<Mistake>();
  if (scene.kind === 'ordinal') {
    const at = scene.items.indexOf(answer as (typeof scene.items)[number]);
    const target = scene.items.indexOf(right as (typeof scene.items)[number]);
    if (at < 0) return null;
    if (at === scene.items.length - 1 - target) found.add('otherEnd');
    if (Math.abs(at - target) === 1) found.add('offByOne');
  } else if (scene.kind === 'clock') {
    // 정각과 30분을 바꾸거나 긴바늘이 가리키는 수(12, 6)를 '몇 시'로 읽음. 한 시간 차이는 여러 까닭이 있어 세지 않는다
    const [hour, minute] = String(answer).split(':');
    const sameHalf = (minute === '30') === scene.half;
    if (sameHalf && [1, 11].includes(Math.abs(Number(hour) - scene.hour))) return null;
    if (!sameHalf || hour === (scene.half ? '6' : '12')) found.add('clockHands');
  } else if (typeof answer === 'number' && typeof right === 'number') {
    const is = (kind: Mistake, ...values: number[]) => values.includes(answer) && found.add(kind);
    is('offByOne', right - 1, right + 1);
    switch (scene.kind) {
      case 'add':
        is('lostTen', right - 10);
        is('givenNumber', scene.start, scene.add);
        break;
      case 'subtract':
        is('opposite', scene.start + scene.remove);
        is('givenNumber', scene.start, scene.remove);
        break;
      case 'hops':
        is('opposite', scene.start - scene.hop);
        break;
      case 'groups':
        if (scene.size === 10) {
          is('digits', scene.ones * 10 + scene.groups);
          is('lostTen', right - 10);
        }
        break;
      case 'share':
        is('givenNumber', scene.total);
        break;
      case 'double':
        is('givenNumber', scene.n);
        break;
      case 'makeTen':
        is('givenNumber', scene.have);
        is('justAdded', 10 + scene.have);
        break;
      case 'difference':
        is('givenNumber', scene.a, scene.b);
        is('justAdded', scene.a + scene.b);
        break;
      case 'equalGroups':
      case 'times':
        is('givenNumber', scene.groups, scene.size);
        is('justAdded', scene.groups + scene.size);
        break;
      case 'array':
        is('givenNumber', scene.rows, scene.cols);
        is('justAdded', scene.rows + scene.cols);
        break;
    }
  }
  return found.size === 1 ? [...found][0] : null;
}

export interface MistakeNote {
  kind: Mistake;
  lesson: LessonId;
  day: string; // '2026-12-25'
}

export function readMistakes(): MistakeNote[] {
  try {
    const v = JSON.parse(readString(MISTAKES_KEY) ?? 'null') as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter(
      (m): m is MistakeNote =>
        typeof m === 'object' && m !== null && MISTAKES.includes((m as MistakeNote).kind) && LESSONS.some((l) => l.id === (m as MistakeNote).lesson) && typeof (m as MistakeNote).day === 'string' && DATE_KEY.test((m as MistakeNote).day),
    );
  } catch {
    return [];
  }
}

const recent = (notes: MistakeNote[], now: Date) => {
  const oldest = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEEP_DAYS + 1));
  return notes.filter((m) => m.day >= oldest);
};

// 한 문제에서 처음 고른 틀린 답만 적는다 (두 번째부터는 남은 것 가운데 고르는 것이라 뜻이 옅다)
export function noteMistake(lesson: LessonId, scene: MathScene, answer: MathAnswer, triedBefore: number, now = new Date()): void {
  if (triedBefore > 0) return;
  const kind = mistakeOf(scene, answer);
  if (kind) writeString(MISTAKES_KEY, JSON.stringify([...recent(readMistakes(), now), { kind, lesson, day: dateKey(now) }].slice(-KEEP)));
}

export const clearMistakes = () => removeKey(MISTAKES_KEY);

// 어른에게 보여 줄 실수: 최근 30일에 세 번 넘게 나온 것 가운데 많은 순서로 둘까지, 나온 놀이와 함께
export function oftenMistakes(notes: MistakeNote[], now = new Date()): { kind: Mistake; lessons: LessonId[] }[] {
  const list = recent(notes, now);
  return MISTAKES.map((kind) => ({ kind, found: list.filter((m) => m.kind === kind) }))
    .filter((m) => m.found.length >= ENOUGH)
    .sort((a, b) => b.found.length - a.found.length)
    .slice(0, SHOWN)
    .map(({ kind, found }) => ({ kind, lessons: LESSONS.filter((l) => found.some((m) => m.lesson === l.id)).map((l) => l.id) }));
}

// 며칠 안에 처음 답을 틀린 놀이 (최근 것부터, 놀이마다 한 번). 오늘 것은 빼서 하루는 쉬었다가 다시 만난다.
// 복습 바구니가 먼저 담는다. 날이 지나면 저절로 빠지고, 다시 틀리면 다시 들어온다
const AGAIN_DAYS = 3;
export function missedLately(notes: MistakeNote[], now = new Date()): LessonId[] {
  const oldest = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - AGAIN_DAYS));
  const list = notes.filter((m) => m.day >= oldest && m.day < dateKey(now)).sort((a, b) => b.day.localeCompare(a.day));
  return [...new Set(list.map((m) => m.lesson))];
}
