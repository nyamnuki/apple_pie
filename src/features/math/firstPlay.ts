import type { LessonId } from '../../types/math';

// 아직 놀이를 하나도 끝내지 않은 아이가 처음 만나는 놀이.
export const FIRST_LESSON: LessonId = 'counting1';

export function isNewChild(completedLessons: readonly string[]): boolean {
  return completedLessons.length === 0;
}
