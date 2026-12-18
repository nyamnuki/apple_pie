import { describe, expect, it } from 'vitest';
import { applyMode, canAnswer, hintLevel, initialLessonState, lessonReducer, quickStart, startState, type LessonAction, type LessonState } from './lessonFlow';

// 해 보기 단계에서 시작 (정답 7, 선택지 4개)
const atApply: LessonState = { ...initialLessonState, stage: 'apply' };
const pick = (answer: number, choices = 4, handsOn = true): LessonAction => ({ type: 'answer', answer, correct: 7, choices, handsOn });
const run = (s: LessonState, ...actions: LessonAction[]) => actions.reduce(lessonReducer, s);

describe('해 보기: 찍어서 맞히지 않게', () => {
  it('한 번에 맞히면 맞힘 (같이 찾은 것이 아님)', () => {
    const s = run(atApply, pick(7));
    expect(s).toMatchObject({ solved: true, assisted: false, wrong: [] });
  });

  it('한 번 틀리면 힌트 1, 그대로 다시 고를 수 있다', () => {
    const s = run(atApply, pick(6));
    expect(hintLevel(s)).toBe(1);
    expect(canAnswer(s)).toBe(true);
    expect(applyMode(s)).toBe('static');
    expect(run(s, pick(7))).toMatchObject({ solved: true, assisted: false });
  });

  it('두 번 틀리면 직접 해 보기를 끝내야 다시 고를 수 있다', () => {
    let s = run(atApply, pick(6), pick(8));
    expect(hintLevel(s)).toBe(2);
    expect(applyMode(s)).toBe('interactive');
    expect(canAnswer(s)).toBe(false);
    // 직접 해 보기를 끝내기 전에는 정답을 눌러도 아무 일도 없다
    expect(run(s, pick(7))).toBe(s);
    s = run(s, { type: 'helpDone' });
    expect(canAnswer(s)).toBe(true);
    // 직접 세어 보고 스스로 고치면 맞힘
    expect(run(s, pick(7))).toMatchObject({ solved: true, assisted: false });
  });

  it('직접 해 보기 뒤에 또 틀리면 같이 해 보기(시범). 시범이 끝나면 답을 같이 찾은 것', () => {
    let s = run(atApply, pick(6), pick(8), { type: 'helpDone' }, pick(5));
    expect(hintLevel(s)).toBe(3);
    expect(applyMode(s)).toBe('demo');
    // 시범 도중에는 남은 답을 눌러도 맞힘이 되지 않는다
    expect(canAnswer(s)).toBe(false);
    expect(run(s, pick(7))).toBe(s);
    s = run(s, { type: 'helpDone' });
    expect(s).toMatchObject({ solved: true, assisted: true });
    expect(applyMode(s)).toBe('revealed');
    expect(s.wrong).toHaveLength(3);
  });

  it('남은 선택지가 하나뿐이면 고를 것이 없으므로 바로 같이 해 보기', () => {
    // 3지선다(비교): 두 번 틀리면 남은 것이 정답 하나
    expect(hintLevel(run(atApply, pick(6, 3), pick(8, 3)))).toBe(3);
    // 2지선다(짝수·홀수): 한 번 틀리면 바로
    expect(hintLevel(run(atApply, pick(6, 2)))).toBe(3);
  });

  it('같은 오답을 또 눌러도 한 번으로 센다', () => {
    expect(run(atApply, pick(6), pick(6)).wrong).toEqual([6]);
  });

  it('직접 만질 것이 없는 장면(도장 사슬)은 직접 해 보기를 한 것으로 본다', () => {
    const s = run(atApply, pick(6, 4, false), pick(8, 4, false));
    expect(hintLevel(s)).toBe(2);
    expect(canAnswer(s)).toBe(true);
  });

  it('힌트 2 전에는 끝났다는 알림이 와도 바뀌지 않는다, 해 보기가 아니면 답을 받지 않는다', () => {
    expect(run(atApply, { type: 'helpDone' })).toBe(atApply);
    expect(run(atApply, pick(6), { type: 'helpDone' })).toMatchObject({ helpDone: false, level: 1 });
    const predict: LessonState = { ...initialLessonState, stage: 'predict' };
    expect(run(predict, pick(7))).toBe(predict);
  });

  it('다시 하기는 처음부터', () => {
    expect(run(atApply, pick(6), pick(8), { type: 'restart' })).toEqual(initialLessonState);
  });
});

describe('다시 하는 놀이는 바로 문제부터 (quickStart)', () => {
  it('끝낸 놀이에서 도전 단계가 오른 아이만 건너뛴다', () => {
    expect(quickStart(true, { boost: 1 }, false)).toBe(true);
    expect(quickStart(true, { boost: 3 }, false)).toBe(true);
    expect(quickStart(true, { boost: 0 }, false)).toBe(false); // 아직 도전 단계 0
    expect(quickStart(true, undefined, false)).toBe(false);
    expect(quickStart(false, { boost: 2 }, false)).toBe(false); // 끝낸 적 없는 놀이
    expect(quickStart(true, { boost: 2 }, true)).toBe(false); // 도장 사슬은 늘 처음부터
  });
  it('바로 문제부터면 예상하기에서 시작하고, 다시 하기도 같다', () => {
    expect(startState(true)).toMatchObject({ stage: 'predict', manipulated: true, guess: null, wrong: [] });
    expect(startState(false)).toEqual(initialLessonState);
    expect(lessonReducer({ ...initialLessonState, stage: 'complete' }, { type: 'restart', quick: true }).stage).toBe('predict');
    expect(lessonReducer({ ...initialLessonState, stage: 'complete' }, { type: 'restart' }).stage).toBe('observe');
  });
});
