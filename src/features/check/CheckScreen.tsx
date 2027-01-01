import { useEffect, useReducer, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import ScrollPart from '../../components/ScrollPart';
import BigButton from '../../components/BigButton';
import ChoiceButtons from '../math/components/ChoiceButtons';
import PlayBoard from '../math/components/PlayBoard';
import SceneField from '../math/fields/SceneField';
import { answerOf, sceneVars } from '../math/answers';
import { spokenPart } from '../math/speech';
import { lessonKey, getLesson } from '../../data/math/lessons';
import { answerReducer, applyMode, canAnswer, canHint, freshTry, missCount, type LessonAction, type TryState } from '../math/lessonFlow';
import HintButton from '../math/components/HintButton';
import { CHECK_LESSONS, checkPassed } from './check';
import { raisedStart } from '../../utils/regions';
import { useGame } from '../../app/GameProvider';
import { noteMistake } from '../settings/mistakes';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n, type TranslationKey } from '../../i18n';
import type { MathAnswer } from '../../types/math';

type Try = TryState;
const tryReducer = (s: Try, a: LessonAction): Try => answerReducer(s, a);

// 첫 놀이를 끝낸 뒤, 루루가 네 문제만 물어본다. 잘하면 달빛 숲이 열리고, 아니면 도토리 마을에 남는다.
export default function CheckScreen({ onRoom, onMap }: { onRoom: () => void; onMap: () => void }) {
  const { t } = useI18n();
  const { game, dispatch } = useGame();
  const [step, setStep] = useState<'intro' | 'ask' | 'result'>('intro');
  const [index, setIndex] = useState(0);
  const [clean, setClean] = useState(0);
  const saved = useRef(false);
  const passed = checkPassed(clean);

  useEffect(() => {
    if (step !== 'result' || !passed || saved.current) return;
    saved.current = true;
    dispatch({ type: 'setStartRegion', region: raisedStart(game.startRegion, 'moonlightForest') });
  }, [step, passed, dispatch, game.startRegion]);

  if (step === 'intro') {
    return (
      <AppShell background="bg-gradient-to-b from-mist/70 via-cream to-wheat" fit>
        <ScreenHeader title={t('check.title')} onBack={onRoom} />
        <ScrollPart>
          <GuideBubble end speaker="lulu" expression="thinking" text={`${t('check.ask')} ${t('check.intro')}`} say={[t('check.ask'), t('check.intro')]} />
        </ScrollPart>
        <div className="end-buttons mt-3 grid shrink-0 gap-2 [@media(max-height:700px)]:mt-2 [@media(max-height:500px)]:grid-cols-2">
          <BigButton size="lg" onClick={() => setStep('ask')}>
            {t('check.yes')}
          </BigButton>
          <BigButton variant="soft" onClick={onRoom}>
            {t('check.later')}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  if (step === 'result') {
    return (
      <AppShell background="bg-gradient-to-b from-mist/70 via-cream to-wheat" fit>
        <ScreenHeader title={t('check.title')} onBack={onRoom} />
        <ScrollPart>
          <GuideBubble
            end
            speaker="lulu"
            expression="happy"
            text={passed ? t('check.opened') : t('check.stay')}
            say={[passed ? t('check.opened') : t('check.stay')]}
          />
        </ScrollPart>
        <div className={`end-buttons mt-3 grid shrink-0 gap-2 [@media(max-height:700px)]:mt-2 ${passed ? '[@media(max-height:500px)]:grid-cols-2' : ''}`}>
          {passed && (
            <BigButton size="lg" onClick={onMap}>
              {t('reward.seeMap')}
            </BigButton>
          )}
          <BigButton variant={passed ? 'soft' : 'apricot'} size="lg" onClick={onRoom}>
            {t('reward.seeRoom')}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  return (
    <Question
      key={CHECK_LESSONS[index]}
      lessonId={CHECK_LESSONS[index]}
      index={index}
      total={CHECK_LESSONS.length}
      onBack={onRoom}
      onNext={(wasClean) => {
        const nextClean = clean + (wasClean ? 1 : 0);
        if (index + 1 >= CHECK_LESSONS.length) {
          setClean(nextClean);
          setStep('result');
          return;
        }
        setClean(nextClean);
        setIndex(index + 1);
      }}
    />
  );
}

function Question({
  lessonId,
  index,
  total,
  onBack,
  onNext,
}: {
  lessonId: (typeof CHECK_LESSONS)[number];
  index: number;
  total: number;
  onBack: () => void;
  onNext: (clean: boolean) => void;
}) {
  const { t, tKey, formatNumber } = useI18n();
  const { play } = useSound();
  const lesson = getLesson(lessonId);
  const [attempt, act] = useReducer(tryReducer, freshTry());
  const answer = answerOf(lesson.apply);
  const vars = sceneVars(lesson.apply, formatNumber, tKey);
  const tr = (key: string, v?: Record<string, string | number>) => t(key as TranslationKey, v);
  const sayPart = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => spokenPart(lesson.id, part, vars, tr);
  const shown = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => t(lessonKey(lesson.id, part), vars);
  const text = attempt.solved ? shown('correct') : attempt.level === 0 ? shown('apply') : attempt.wrong.length === 0 ? shown(`hint${attempt.level}` as 'hint1') : `${t('math.tryAgain')} ${shown(`hint${attempt.level}` as 'hint1')}`;
  const say = attempt.solved ? [sayPart('correct')] : attempt.level === 0 ? [sayPart('apply')] : attempt.wrong.length === 0 ? [sayPart(`hint${attempt.level}` as 'hint1')] : [t('math.tryAgain'), sayPart(`hint${attempt.level}` as 'hint1')];
  const choose = (c: MathAnswer) => {
    if (!canAnswer(attempt)) return;
    if (c !== answer) {
      play.tryAgain();
      noteMistake(lesson.id, lesson.apply, c, attempt.wrong.length);
    } else play.correct();
    act({ type: 'answer', answer: c, correct: answer, choices: lesson.applyChoices.length, handsOn: lesson.apply.kind !== 'chain' });
  };
  return (
    <AppShell background="bg-gradient-to-b from-mist/70 via-cream to-wheat" fit>
      <ScreenHeader title={t('check.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split">
        <div className="flex items-center justify-between gap-2 [grid-area:from]">
          <p className="min-w-0 text-lg font-semibold text-wood">{t('check.progress', { n: formatNumber(index + 1), total: formatNumber(total) })}</p>
          {canHint(attempt) && <HintButton onHint={() => act({ type: 'hint', handsOn: lesson.apply.kind !== 'chain' })} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(attempt.solved && (attempt.assisted ? 'together' : 'found'), attempt.wrong.length)} dense waiting={!attempt.solved} inPlay compact speaker="lulu" expression={attempt.solved ? 'happy' : attempt.level > 0 ? 'cheer' : 'thinking'} text={text} say={say} soon={attempt.solved ? [] : [sayPart('correct'), t('math.tryAgain'), ...(['hint1', 'hint2', 'hint3'] as const).map(sayPart)]} />
        </div>
        <PlayBoard scene={lesson.apply}>
          {/* 직접 해 보기 → 같이 해 보기로 넘어갈 때 장면을 새로 연다 (안 그러면 이미 끝난 장면으로 남아 시범이 끝나지 않는다) */}
          <SceneField key={`${attempt.level >= 2 ? attempt.level : 0}-${attempt.solved}`} scene={lesson.apply} mode={applyMode(attempt)} selfCount={!attempt.solved && attempt.level < 2} onDone={!attempt.solved && attempt.level >= 2 ? () => act({ type: 'helpDone' }) : undefined} />
        </PlayBoard>
        <div className="min-w-0 [grid-area:controls]">
          {attempt.solved ? (
            <BigButton size="lg" className="w-full [@media(max-height:400px)]:!min-h-[48px] [@media(max-height:400px)]:!py-1 [@media(min-height:501px)_and_(max-height:700px)]:!min-h-[56px] [@media(min-height:501px)_and_(max-height:700px)]:!py-1" onClick={() => onNext(!attempt.assisted && missCount(attempt) === 0)}>
              {index + 1 >= total ? t('check.finish') : t('math.next')}
            </BigButton>
          ) : (
            <ChoiceButtons choices={lesson.applyChoices} scene={lesson.apply} tried={attempt.wrong} locked={!canAnswer(attempt)} onChoose={choose} />
          )}
        </div>
      </div>
    </AppShell>
  );
}
