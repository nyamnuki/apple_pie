import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../data/math/lessons';
import { allRecorded } from '../../services/speech/pieces';
import { translate } from '../../i18n/translate';
import type { LessonId, LessonTextPart, MathScene } from '../../types/math';
import { answerOf, sceneVars } from './answers';
import { spokenPart } from './speech';
import { lessonForPlay, MAX_BOOST } from './variation';

// 글을 못 읽는 아이는 듣기만 하고 푼다: 문제의 수와 답이 읽어 주는 말에 모두 있어야 한다 (자체 점검 44·45번, 2027-01-02)
const GIVEN: Partial<Record<LessonId, string[]>> = {
  addition1: ['start', 'add'],
  subtraction1: ['start', 'remove'],
  difference1: ['a', 'b'],
  numberLine1: ['start', 'hop'],
  makeTen1: ['have'],
  share1: ['total'],
  double1: ['n'],
  equalGroups1: ['groups', 'size'],
  times1: ['groups', 'size'],
  array1: ['rows', 'cols'],
};
const ANSWERED: LessonId[] = ['counting1', 'addition1', 'subtraction1', 'difference1', 'shapes1', 'measure1', 'skipCount1', 'skipCount5', 'tens1', 'numberLine1', 'makeTen1', 'share1', 'double1', 'equalGroups1', 'array1', 'times1'];

describe.each(['ko', 'en'] as const)('읽어 주는 말의 수 (%s)', (locale) => {
  const t = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const vars = (scene: MathScene) => sceneVars(scene, String, (key) => translate(locale, key));
  const plays = LESSONS.flatMap((lesson) =>
    (['normal', 'hard'] as const).flatMap((level) => Array.from({ length: MAX_BOOST + 2 }, (_, b) => b - 1).flatMap((boost) => Array.from({ length: 12 }, (_, p) => ({ id: lesson.id, ...lessonForPlay(lesson, p, level, boost) })))),
  );

  it('문제의 수를 모두 말한다', () => {
    for (const p of plays)
      for (const [part, scene] of [['predict', p.predict], ['apply', p.apply]] as [LessonTextPart, MathScene][])
        for (const name of GIVEN[p.id] ?? []) expect(spokenPart(p.id, part, vars(scene), t), `${p.id} ${part} ${name}`).toContain(`${vars(scene)[name]}!`);
  });

  it('확인하기와 맞힌 뒤에는 답을 말한다', () => {
    for (const p of plays)
      for (const [part, scene] of [['verify', p.predict], ['correct', p.apply]] as [LessonTextPart, MathScene][])
        if (ANSWERED.includes(p.id)) expect(spokenPart(p.id, part, vars(scene), t), `${p.id} ${part}`).toContain(` ${answerOf(scene)}!`);
  });

  it('녹음만으로 끝까지 읽고, 나누는 표시는 남지 않는다', () => {
    for (const p of plays)
      for (const [part, scene] of [['predict', p.predict], ['verify', p.predict], ['apply', p.apply], ['correct', p.apply]] as [LessonTextPart, MathScene][]) {
        const spoken = spokenPart(p.id, part, vars(scene), t);
        expect(spoken).not.toContain('|');
        expect(allRecorded(spoken, locale), `${p.id} ${part}: ${spoken}`).toBe(true);
      }
  });
});
