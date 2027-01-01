import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import AppShell from '../../../components/AppShell';
import ScreenHeader from '../../../components/ScreenHeader';
import GuideBubble from '../../../components/GuideBubble';
import { answerMark } from '../../../components/AnswerMark';
import BigButton from '../../../components/BigButton';
import ChoiceButtons from './ChoiceButtons';
import PlayBoard from './PlayBoard';
import HintButton from './HintButton';
import SceneField from '../fields/SceneField';
import { answerOf, sceneVars } from '../answers';
import { spokenPart } from '../speech';
import { withoutPrefix } from '../equation';
import { answerReducer, applyMode, canAnswer, canHint, freshTry, type LessonAction, type TryState } from '../lessonFlow';
import { lessonKey } from '../../../data/math/lessons';
import { noteMistake } from '../../settings/mistakes';
import { useSound } from '../../../services/audio/SoundProvider';
import { useI18n, type TranslationKey } from '../../../i18n';
import type { MathAnswer, MathLesson } from '../../../types/math';

// 저절로 넘어가기 전에 ✓ 와 '맞아요!'를 보여 주는 시간
export const QUICK_NEXT_MS = 1000;

const tryReducer = (s: TryState, a: LessonAction): TryState => answerReducer(s, a);

interface Props {
  lesson: MathLesson;
  title: string;
  status: (solved: boolean) => ReactNode; // 놀이판 위 줄 왼쪽 (몇 번째인지, 모은 사과)
  actions?: (solved: boolean) => ReactNode; // 같은 줄 오른쪽, 힌트 단추 옆
  nextLabel: string;
  quick?: { question: string; quiet: boolean }; // 많이 풀기: 짧은 질문만, 맞히면 '맞아요!' 한마디 뒤 저절로 다음 문제. quiet = 앞 문제와 같은 질문이라 다시 읽지 않는다
  onBack: () => void;
  onNext: () => void;
}

// '해 보기' 문제 한 개만 있는 화면 (골고루 바구니, 마음껏 풀기가 같이 쓴다).
// 틀려도 벌점 없이 힌트 → 직접 해 보기 → 같이 해 보기. 문제마다 key 를 바꿔 새로 시작한다.
export default function ProblemScreen({ lesson, title, status, actions, nextLabel, quick, onBack, onNext }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { play } = useSound();
  const [attempt, act] = useReducer(tryReducer, undefined, () => freshTry());
  const answer = answerOf(lesson.apply);
  const vars = sceneVars(lesson.apply, formatNumber, tKey);
  const tr = (key: string, v?: Record<string, string | number>) => t(key as TranslationKey, v);
  const sayPart = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => spokenPart(lesson.id, part, vars, tr);
  const shown = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => t(lessonKey(lesson.id, part), vars);
  const right = (text: string) => (attempt.assisted ? `${t('math.foundTogether')} ${withoutPrefix(text, t('math.rightPrefix'))}` : text);
  // 같이 찾은 답은 그대로 설명을 보여 주고 '다음'을 기다린다 (답을 볼 틈이 있게)
  const quickDone = Boolean(quick) && attempt.solved && !attempt.assisted;
  const text = quickDone ? t('math.rightPrefix') : attempt.solved ? right(shown('correct')) : attempt.level === 0 ? (quick?.question ?? shown('apply')) : attempt.wrong.length === 0 ? shown(`hint${attempt.level}` as 'hint1') : `${t('math.tryAgain')} ${shown(`hint${attempt.level}` as 'hint1')}`;
  const say = quickDone
    ? [t('math.rightPrefix')]
    : attempt.solved
    ? attempt.assisted
      ? [t('math.foundTogether'), withoutPrefix(sayPart('correct'), t('math.rightPrefix'))]
      : [sayPart('correct')]
    : attempt.level === 0
      ? [sayPart('apply')]
      : attempt.wrong.length === 0
        ? [sayPart(`hint${attempt.level}` as 'hint1')]
        : [t('math.tryAgain'), sayPart(`hint${attempt.level}` as 'hint1')];
  const nextRef = useRef(onNext);
  nextRef.current = onNext;
  useEffect(() => {
    if (!quickDone) return;
    const timer = setTimeout(() => nextRef.current(), QUICK_NEXT_MS);
    return () => clearTimeout(timer);
  }, [quickDone]);
  const choose = (c: MathAnswer) => {
    if (!canAnswer(attempt)) return;
    if (c !== answer) {
      play.tryAgain();
      noteMistake(lesson.id, lesson.apply, c, attempt.wrong.length);
    } else play.correct();
    act({ type: 'answer', answer: c, correct: answer, choices: lesson.applyChoices.length, handsOn: lesson.apply.kind !== 'chain' });
  };
  return (
    <AppShell background="bg-gradient-to-b from-petal/50 via-cream to-wheat" fit>
      <ScreenHeader title={title} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split">
        <div className="flex flex-wrap items-center gap-2 [grid-area:from]">
          {status(attempt.solved)}
          <span className="ml-auto flex items-center gap-2">
            {canHint(attempt) && <HintButton onHint={() => act({ type: 'hint', handsOn: lesson.apply.kind !== 'chain' })} />}
            {actions?.(attempt.solved)}
          </span>
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(attempt.solved && (attempt.assisted ? 'together' : 'found'), attempt.wrong.length)} quiet={quick?.quiet && !attempt.solved && attempt.level === 0} dense waiting={!attempt.solved} inPlay compact speaker="lulu" expression={attempt.solved ? 'happy' : attempt.level > 0 ? 'cheer' : 'thinking'} text={text} say={say} soon={attempt.solved ? [] : [sayPart('correct'), t('math.tryAgain'), ...(['hint1', 'hint2', 'hint3'] as const).map(sayPart)]} />
        </div>
        <PlayBoard scene={lesson.apply}>
          {/* 직접 해 보기 → 같이 해 보기로 넘어갈 때 장면을 새로 연다 (안 그러면 이미 끝난 장면으로 남아 시범이 끝나지 않는다) */}
          <SceneField key={`${attempt.level >= 2 ? attempt.level : 0}-${attempt.solved}`} scene={lesson.apply} mode={applyMode(attempt)} selfCount={!attempt.solved && attempt.level < 2} onDone={!attempt.solved && attempt.level >= 2 ? () => act({ type: 'helpDone' }) : undefined} />
        </PlayBoard>
        <div className="min-w-0 [grid-area:controls]">
          {/* 저절로 넘어갈 때는 '다음' 단추를 두지 않는다: 넘어가는 순간 누르면 다음 문제의 답이 눌린다 */}
          {attempt.solved && !quickDone ? (
            <BigButton size="lg" className="w-full [@media(max-height:400px)]:!min-h-[48px] [@media(max-height:400px)]:!py-1 [@media(min-height:501px)_and_(max-height:700px)]:!min-h-[56px] [@media(min-height:501px)_and_(max-height:700px)]:!py-1" onClick={onNext}>
              {nextLabel}
            </BigButton>
          ) : (
            <ChoiceButtons choices={lesson.applyChoices} scene={lesson.apply} tried={attempt.wrong} chosen={quickDone ? answer : null} locked={!canAnswer(attempt)} onChoose={choose} />
          )}
        </div>
      </div>
    </AppShell>
  );
}
