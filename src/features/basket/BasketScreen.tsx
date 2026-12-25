import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import BigButton from '../../components/BigButton';
import AssetIcon from '../../components/AssetIcon';
import ChoiceButtons from '../math/components/ChoiceButtons';
import PlayBoard from '../math/components/PlayBoard';
import SceneField from '../math/fields/SceneField';
import { answerOf, sceneVars } from '../math/answers';
import { spokenPart } from '../math/speech';
import { withoutPrefix } from '../math/equation';
import { lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { answerReducer, applyMode, canAnswer, canHint, freshTry, type LessonAction, type TryState } from '../math/lessonFlow';
import HintButton from '../math/components/HintButton';
import { basketLessons, markBasketDone, readBasketAt, rememberedBasket, writeBasketAt } from './basket';
import { useGame } from '../../app/GameProvider';
import { noteBasket } from '../wrapUp/dayLog';
import { noteMistake } from '../settings/mistakes';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n, type TranslationKey } from '../../i18n';
import type { MathAnswer, MathLesson } from '../../types/math';

type Try = TryState;
const tryReducer = (s: Try, a: LessonAction): Try => answerReducer(s, a);

// 복습 바구니: 끝낸 놀이에서 섞은 3~5문제. 문제마다 해 보기와 같은 규칙 (틀리면 힌트, 같이 해 보기).
// 맞힐 때마다 바구니에 사과가 하나씩. 점수·시간 제한 없음. 진행 기록(저장)은 바꾸지 않는다.
export default function BasketScreen({ onBack, onComplete }: { onBack: () => void; onComplete?: () => void }) {
  const { t } = useI18n();
  const { game } = useGame();
  const { mathLevel } = useSound();
  const [today] = useState(() => new Date());
  const [ids] = useState(() => rememberedBasket(game.completedLessons, game.lessonStats, today));
  const lessons = useMemo(
    () => basketLessons(ids, today, mathLevel, (id) => game.lessonStats[id]?.boost ?? 0),
    // 바구니는 화면을 열 때 정한다 (푸는 동안 바뀌지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, mathLevel],
  );
  const [index, setIndex] = useState(() => readBasketAt(ids, today)); // 풀던 문제부터
  const next = () => {
    writeBasketAt(ids, index + 1, today);
    setIndex(index + 1);
  };
  const finished = index >= lessons.length && lessons.length > 0;
  const marked = useRef(false);
  useEffect(() => {
    if (!finished || marked.current) return;
    marked.current = true;
    markBasketDone(today);
    // 오늘 한 놀이로 적어 두고 (마무리 장면), 나갈 때 마무리 장면을 보여 줄지 App 이 정한다
    noteBasket(lessons.map((l) => l.id), today);
    onComplete?.();
  }, [finished, today]); // eslint-disable-line react-hooks/exhaustive-deps

  if (lessons.length === 0) return null;

  if (finished) {
    return (
      <AppShell background="bg-gradient-to-b from-petal/50 via-cream to-wheat">
        <ScreenHeader title={t('basket.title')} onBack={onBack} />
        <GuideBubble speaker="lulu" expression="happy" bounce="cheer" text={t('basket.done')} say={[t('basket.done')]} />
        <Fruits filled={lessons.length} total={lessons.length} big />
        <div className="mt-auto grid gap-2">
          <BigButton size="lg" onClick={onBack}>
            {t('math.finish')}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  return <Question key={`${index}-${lessons[index].id}`} lesson={lessons[index]} index={index} total={lessons.length} onBack={onBack} onNext={next} />;
}

// 바구니에 담긴 사과 (맞힌 만큼 채워지고, 남은 칸은 점선)
function Fruits({ filled, total, big = false }: { filled: number; total: number; big?: boolean }) {
  const apple = MATH_ITEMS.apple;
  const size = big ? 48 : 26;
  return (
    <div data-basket-fruits={filled} aria-hidden="true" className={`flex flex-wrap items-center justify-center gap-1 ${big ? 'my-4' : ''}`}>
      {Array.from({ length: total }, (_, i) =>
        i < filled ? (
          <AssetIcon key={i} path={apple.assetPath} emoji={apple.emoji} size={size} />
        ) : (
          <span key={i} className="block rounded-full border-2 border-dashed border-bark/30" style={{ width: size, height: size }} />
        ),
      )}
    </div>
  );
}

function Question({ lesson, index, total, onBack, onNext }: { lesson: MathLesson; index: number; total: number; onBack: () => void; onNext: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { play } = useSound();
  const [attempt, act] = useReducer(tryReducer, freshTry());
  const answer = answerOf(lesson.apply);
  const vars = sceneVars(lesson.apply, formatNumber, tKey);
  const tr = (key: string, v?: Record<string, string | number>) => t(key as TranslationKey, v);
  const sayPart = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => spokenPart(lesson.id, part, vars, tr);
  const shown = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => t(lessonKey(lesson.id, part), vars);
  const right = (text: string) => (attempt.assisted ? `${t('math.foundTogether')} ${withoutPrefix(text, t('math.rightPrefix'))}` : text);
  const text = attempt.solved ? right(shown('correct')) : attempt.level === 0 ? shown('apply') : attempt.wrong.length === 0 ? shown(`hint${attempt.level}` as 'hint1') : `${t('math.tryAgain')} ${shown(`hint${attempt.level}` as 'hint1')}`;
  const say = attempt.solved
    ? attempt.assisted
      ? [t('math.foundTogether'), withoutPrefix(sayPart('correct'), t('math.rightPrefix'))]
      : [sayPart('correct')]
    : attempt.level === 0
      ? [sayPart('apply')]
      : attempt.wrong.length === 0
        ? [sayPart(`hint${attempt.level}` as 'hint1')]
        : [t('math.tryAgain'), sayPart(`hint${attempt.level}` as 'hint1')];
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
      <ScreenHeader title={t('basket.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split">
        <div className="flex flex-wrap items-center gap-2 [grid-area:from]">
          <p data-basket-progress={index + 1} className="text-lg font-semibold text-wood">
            {t('basket.progress', { n: formatNumber(index + 1), total: formatNumber(total) })}
          </p>
          <Fruits filled={index + (attempt.solved ? 1 : 0)} total={total} />
          {canHint(attempt) && (
            <span className="ml-auto">
              <HintButton onHint={() => act({ type: 'hint', handsOn: lesson.apply.kind !== 'chain' })} />
            </span>
          )}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble dense waiting={!attempt.solved} inPlay compact speaker="lulu" expression={attempt.solved ? 'happy' : attempt.level > 0 ? 'cheer' : 'thinking'} text={text} say={say} soon={attempt.solved ? [] : [sayPart('correct'), t('math.tryAgain'), ...(['hint1', 'hint2', 'hint3'] as const).map(sayPart)]} />
        </div>
        <PlayBoard scene={lesson.apply}>
          <SceneField scene={lesson.apply} mode={applyMode(attempt)} selfCount={!attempt.solved && attempt.level < 2} onDone={!attempt.solved && attempt.level >= 2 ? () => act({ type: 'helpDone' }) : undefined} />
        </PlayBoard>
        <div className="min-w-0 [grid-area:controls]">
          {attempt.solved ? (
            <BigButton size="lg" className="w-full [@media(max-height:400px)]:!min-h-[48px] [@media(max-height:400px)]:!py-1 [@media(min-height:501px)_and_(max-height:700px)]:!min-h-[56px] [@media(min-height:501px)_and_(max-height:700px)]:!py-1" onClick={onNext}>
              {index + 1 >= total ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <ChoiceButtons choices={lesson.applyChoices} scene={lesson.apply} tried={attempt.wrong} locked={!canAnswer(attempt)} onChoose={choose} />
          )}
        </div>
      </div>
    </AppShell>
  );
}
