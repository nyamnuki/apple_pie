import type { LessonId } from '../../types/math';

// 첫 놀이 뒤의 짧은 확인. 달빛 숲의 해 보기 네 문제. 힌트 없이 맞힌 것이 3개 이상이면 그 마을을 연다.
export const CHECK_LESSONS = ['patterns1', 'ordinal1', 'shapes1', 'measure1'] as const satisfies readonly LessonId[];
export const CHECK_NEED = 3;

export const checkPassed = (clean: number) => clean >= CHECK_NEED;
