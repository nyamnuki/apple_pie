import { useRef, type MutableRefObject } from 'react';
import type { BonusScreen } from '../../app/screens';
import { readString, removeKey, writeString } from '../../services/storage/localStore';

// ===== 틀린 문제 다시 =====
// 한 번에 맞히지 못한 문제를 '한 번 더'의 새 5판에 두 개까지 섞는다: 방금 배운 것을 조금 뒤에 다시 떠올리게.
//  - 바로 첫 판에는 내지 않고, 같은 답이 나란히 오지 않게 한다 (될 수 있는 만큼)
//  - 새 문제 가운데 답이 가장 가까운 것과 바꾼다: 수의 범위가 고른 채로 남는다
//  - 더 쉬운 단계로 내려갈 때는 섞지 않는다 (방금 어려웠던 문제이므로)
//  - 화면을 떠나도 따로 된 칸(mathTown.bonusMissed)에 두 개까지 남겨, 다음에 열 때 첫 5판에 섞는다

export const MAX_BACK = 2;

export function withMissed<T>(fresh: readonly T[], missed: readonly T[], value: (x: T) => number, rand: () => number = Math.random): T[] {
  const back = missed.slice(0, MAX_BACK);
  if (back.length === 0) return [...fresh];
  const id = (x: T) => JSON.stringify(x);
  // 뺄 새 문제: 똑같은 문제가 먼저, 그다음은 답이 가까운 것부터 (넣는 만큼만)
  const far = (x: T) => Math.min(...back.map((b) => (id(b) === id(x) ? -1 : Math.abs(value(b) - value(x)))));
  const drop = new Set(fresh.map((x, i) => ({ i, d: far(x) })).sort((a, b) => a.d - b.d).slice(0, back.length).map((x) => x.i));
  const rest = fresh.filter((_, i) => !drop.has(i));
  const good = (list: T[]) => !back.includes(list[0]) && list.every((x, i) => i === 0 || value(x) !== value(list[i - 1]));
  const out = [...rest, ...back];
  for (let n = 0; n < 60; n++) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (good(out)) return out;
  }
  return [...rest, ...back];
}

// ===== 다음에 열 때까지 기억하기 =====
export const BONUS_MISSED_KEY = 'mathTown.bonusMissed';
type Notes = Partial<Record<BonusScreen, { stage: number; list: unknown[] }>>;

function readNotes(): Notes {
  try {
    const v = JSON.parse(readString(BONUS_MISSED_KEY) ?? 'null') as unknown;
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Notes) : {};
  } catch {
    return {};
  }
}

// 새로 낸 문제와 생김새(칸 이름과 값의 종류)가 같은지. 앱이 바뀌어 옛 문제의 생김새가 달라졌으면 내지 않는다
export function sameShape(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameShape(x, b[i]));
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null || Array.isArray(a) || Array.isArray(b)) return typeof a === typeof b && (a === null) === (b === null);
  const keys = Object.keys(a).sort();
  return keys.join() === Object.keys(b).sort().join() && keys.every((k) => sameShape((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

// 5판을 마쳤을 때: 다음 단계와 함께 적어 둔다
export function rememberMissed(screen: BonusScreen, stage: number, missed: readonly unknown[]) {
  const notes = readNotes();
  if (missed.length > 0) notes[screen] = { stage, list: missed.slice(0, MAX_BACK) };
  else delete notes[screen];
  writeString(BONUS_MISSED_KEY, JSON.stringify(notes));
}

// 놀이를 열 때: 꺼내면서 지운다 (한 번만 다시 낸다. 혹시 못 읽을 문제여도 되풀이되지 않는다)
export function recallMissed<T>(screen: BonusScreen, stage: number, fresh: readonly T[]): T[] {
  const notes = readNotes();
  const mine = notes[screen];
  if (!mine) return [];
  delete notes[screen];
  writeString(BONUS_MISSED_KEY, JSON.stringify(notes));
  if (typeof mine !== 'object' || mine.stage !== stage || !Array.isArray(mine.list)) return [];
  const samples = JSON.parse(JSON.stringify(fresh)) as unknown[]; // 저장했다 꺼낸 것과 같은 모양으로
  return mine.list.filter((x): x is T => samples.some((f) => sameShape(f, x))).slice(0, MAX_BACK);
}

export const clearMissed = () => removeKey(BONUS_MISSED_KEY);

export function useBack<T>(screen: BonusScreen, stage: number, fresh: () => readonly T[]): MutableRefObject<T[]> {
  const back = useRef<T[] | null>(null);
  if (back.current === null) back.current = recallMissed(screen, stage, fresh());
  return back as MutableRefObject<T[]>;
}
