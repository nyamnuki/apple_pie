import { useEffect, useMemo, useReducer, useState } from 'react';
import AppShell from '../../components/AppShell';
import ResourceChip from '../../components/ResourceChip';
import AssetIcon from '../../components/AssetIcon';
import { getResource } from '../../data/resources/resources';
import { STAMPS_PER_GOLDEN, goldenForStamp } from '../../app/gameState';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import ChoiceButtons from '../math/components/ChoiceButtons';
import PlayBoard from '../math/components/PlayBoard';
import SceneField from '../math/fields/SceneField';
import { GUIDE_OF } from '../../data/regions/guides';
import { answerOf, sceneVars } from '../math/answers';
import { spokenPart } from '../math/speech';
import { lessonKey } from '../../data/math/lessons';
import { answerReducer, applyMode, canAnswer, canHint, freshTry, type LessonAction, type TryState } from '../math/lessonFlow';
import HintButton from '../math/components/HintButton';
import { withoutPrefix } from '../math/equation';
import { dailyLesson } from './daily';
import { dateKey } from '../../utils/dates';
import { readString, writeString } from '../../services/storage/localStore';

// 오늘 보여 준 놀이를 기억하는 곳 (그날 놀이를 더 끝내도 같은 문제)
const PICK_KEY = 'mathTown.dailyPick';
import { useGame } from '../../app/GameProvider';
import { noteMistake } from '../settings/mistakes';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { Check } from '../../components/icons';
import type { LessonId, MathAnswer } from '../../types/math';

// 오늘의 문제: 끝낸 놀이에서 하루 한 문제. 틀리면 그 놀이의 힌트, 두 번 틀리면 직접 만져 보기(끝내야 다시 고름),
// 세 번이면(남은 답이 하나면) 같이 해 보기 → 답을 '같이 찾았어요'로 보여 준다. 놀이 화면의 해 보기와 같은 규칙 (math/lessonFlow.ts).
type Try = TryState;
const tryReducer = (s: Try, a: LessonAction): Try => answerReducer(s, a);
export default function DailyScreen({ onBack }: { onBack: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { game, dispatch } = useGame();
  const { play, mathLevel, textSize } = useSound();
  const big = textSize !== 'normal'; // 큰 글씨: 다 푼 뒤 돌아가는 단추가 화면 밖으로 밀리지 않게 덜어 낸다
  const [today] = useState(() => new Date());
  const key = dateKey(today);
  const lesson = useMemo(() => {
    let keep: LessonId | null = null;
    try {
      const saved = JSON.parse(readString(PICK_KEY) ?? 'null');
      if (saved?.date === key && typeof saved.lessonId === 'string') keep = saved.lessonId;
    } catch {
      // 기억이 없거나 읽을 수 없으면 새로 고른다
    }
    return dailyLesson(today, game.completedLessons, keep, mathLevel, (id) => game.lessonStats[id]?.boost ?? 0, game.lessonStats);
    // 도전 단계는 오늘 문제를 처음 고를 때 정한다 (풀고 나서 바뀌어도 같은 문제)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, key, game.completedLessons, mathLevel]);
  useEffect(() => {
    if (lesson) writeString(PICK_KEY, JSON.stringify({ date: key, lessonId: lesson.id }));
  }, [lesson, key]);
  const [attempt, act] = useReducer(tryReducer, undefined, () => freshTry(game.dailyDone.includes(key)));
  const { wrong, level, solved, assisted } = attempt;
  const [justSolved, setJustSolved] = useState(false); // 이 화면에서 방금 풀었는지 (선물은 그때만 보여 준다)
  // 방금 답이 나오면 (스스로 맞혔거나 같이 찾았거나) 도장. 틀려도 벌칙은 없다.
  useEffect(() => {
    if (!solved || game.dailyDone.includes(key)) return;
    play.reward();
    setJustSolved(true);
    dispatch({ type: 'dailyDone', date: key });
  }, [solved, game.dailyDone, key, play, dispatch]);

  if (!lesson) return null;
  const answer = answerOf(lesson.apply);
  const vars = sceneVars(lesson.apply, formatNumber, tKey);
  const k = (part: Parameters<typeof lessonKey>[1]) => t(lessonKey(lesson.id, part), vars);
  // 같이 찾았으면 '맞아요!' 대신 '같이 찾았어요!'
  const right = (text: string) => (assisted ? `${t('math.foundTogether')} ${withoutPrefix(text, t('math.rightPrefix'))}` : text);
  const text = solved ? `${right(k('correct'))} ${t('daily.stamp')}` : level === 0 ? k('apply') : wrong.length === 0 ? k(`hint${level}` as 'hint1') : `${t('math.tryAgain')} ${k(`hint${level}` as 'hint1')}`;
  // 소리로 읽을 글 (수·물건이 바뀌는 문장은 짧은 듣기용 문장: math/speech.ts)
  const tr = t as (key: string, v?: Record<string, string | number>) => string;
  const sayPart = (part: 'apply' | 'correct' | 'hint1' | 'hint2' | 'hint3') => spokenPart(lesson.id, part, vars, tr);
  const say = solved
    ? [...(assisted ? [t('math.foundTogether'), withoutPrefix(sayPart('correct'), t('math.rightPrefix'))] : [sayPart('correct')]), t('daily.stamp')]
    : level === 0
      ? [sayPart('apply')]
      : wrong.length === 0
        ? [sayPart(`hint${level}` as 'hint1')]
        : [t('math.tryAgain'), sayPart(`hint${level}` as 'hint1')];


  const choose = (c: MathAnswer) => {
    if (!canAnswer(attempt)) return;
    if (c !== answer) {
      play.tryAgain();
      noteMistake(lesson.id, lesson.apply, c, attempt.wrong.length);
    }
    act({ type: 'answer', answer: c, correct: answer, choices: lesson.applyChoices.length, handsOn: lesson.apply.kind !== 'chain' });
  };
  const mode = applyMode(attempt);

  return (
    <AppShell background="bg-gradient-to-b from-sun/50 via-cream to-wheat" fit>
      <ScreenHeader title={t('daily.title')} onBack={onBack} />
      {/* 높이가 낮은 가로 화면: 장면을 왼쪽, 답 버튼을 오른쪽에 두어 답이 화면 아래로 숨지 않게 */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 [@media(min-height:501px)_and_(max-height:700px)]:gap-2 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] [@media(max-height:500px)]:gap-2 play-split">
        <div className="flex items-center justify-between gap-2 [grid-area:from]">
          <p className={`min-w-0 ${big ? 'truncate' : ''} text-lg font-semibold text-wood [@media(max-height:500px)]:text-base`}>{t('daily.from', { lesson: t(lessonKey(lesson.id, 'title')) })}</p>
          {canHint(attempt) && <HintButton onHint={() => act({ type: 'hint', handsOn: lesson.apply.kind !== 'chain' })} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(solved && (assisted ? 'together' : 'found'), wrong.length)} dense waiting={!solved} inPlay compact text={text} say={say} soon={solved ? [] : [sayPart('correct'), t('daily.stamp'), t('math.tryAgain'), ...(['hint1', 'hint2', 'hint3'] as const).map(sayPart)]} speaker={GUIDE_OF[lesson.region]} expression={solved ? 'happy' : level > 0 ? 'cheer' : 'thinking'} />
        </div>
        <PlayBoard scene={lesson.apply}>
          <SceneField
            key={`${level >= 2 ? level : 0}-${solved}`}
            scene={lesson.apply}
            mode={mode}
            selfCount={!solved && level < 2}
            onDone={!solved && level >= 2 ? () => act({ type: 'helpDone' }) : undefined}
          />
        </PlayBoard>
        <div className="min-w-0 [grid-area:controls]">
        {solved ? (
          <div className="flex flex-col items-center gap-3 [@media(max-height:400px)]:gap-1.5 [@media(min-height:501px)_and_(max-height:760px)]:gap-1.5">
            {/* 오늘의 도장. 낮은 세로 화면(주소창이 있는 아이폰 사파리)에서는 돌아가는 단추가 화면 밖으로 밀리지 않게 낮춘다. 낮은 가로 화면에서는 더 낮추고, 다음 선물 안내는 뺀다. 황금 도토리를 받는 날에는 가장 낮은 세로 화면(SE)에서도 도장 줄을 뺀다 (글이 긴 영어). 아주 큰 글씨는 낮은 세로 화면에서도 뺀다.
                360×740 같은 작은 안드로이드 폰도 낮은 화면으로 친다 (단추 아래가 7px 잘렸다). 조금 큰 글씨에서는 도장 판을, 아주 큰 글씨에서는 다음 선물 안내를 긴 폰에서도 빼고 단추 글씨를 줄인다 (단추가 200px 가까이 밀려 났다) */}
            <div role="status" className={`flex animate-pop items-center gap-3 rounded-3xl bg-apricot/70 px-5 py-3 [@media(max-width:340px)]:px-3 [html[data-text=xlarge]_&]:px-3 [@media(max-height:400px)]:py-1 [@media(min-height:501px)_and_(max-height:760px)]:py-1.5 ${justSolved && goldenForStamp(game.dailyDone.length) ? `[@media(max-height:400px)]:hidden [@media(min-height:501px)_and_(max-height:600px)]:hidden ${big ? '[@media(min-height:501px)_and_(max-height:760px)]:hidden' : ''}` : ''}`}>
              <span className="flex h-14 w-14 rotate-[-8deg] items-center justify-center rounded-full border-4 border-wood text-wood [@media(max-height:400px)]:h-9 [@media(max-height:400px)]:w-9 [@media(min-height:501px)_and_(max-height:760px)]:h-10 [@media(min-height:501px)_and_(max-height:760px)]:w-10">
                <Check size={30} strokeWidth={3} aria-hidden />
              </span>
              <span className="text-xl font-bold [@media(max-width:340px)]:text-base [html[data-text=xlarge]_&]:text-lg">
                {t('daily.stamps', { n: formatNumber(game.dailyDone.length) })}
              </span>
            </div>
            {justSolved && goldenForStamp(game.dailyDone.length) ? (
              <div role="status" className="flex animate-rise items-center gap-3 text-xl font-bold [html[data-text=xlarge]_&]:text-lg" style={{ animationDelay: '300ms' }}>
                {t('daily.golden')}
                <ResourceChip id="goldenAcorn" amount={1} prefix="+" size="lg" withName={!big} />
              </div>
            ) : (
              <div className={`flex flex-col items-center gap-2 [@media(max-height:400px)]:hidden [@media(min-height:501px)_and_(max-height:900px)]:[html[data-text=xlarge]_&]:hidden ${big ? '[@media(min-height:501px)_and_(max-height:760px)]:hidden' : '[@media(min-height:501px)_and_(max-height:760px)]:gap-1'}`}>
                <p className="text-center text-lg font-semibold [@media(min-height:501px)_and_(max-height:760px)]:text-base">{t('daily.nextGolden', { n: formatNumber(STAMPS_PER_GOLDEN - (game.dailyDone.length % STAMPS_PER_GOLDEN)) })}</p>
                <StampCard filled={game.dailyDone.length % STAMPS_PER_GOLDEN} />
              </div>
            )}
            <BigButton size="lg" className="w-full [html[data-text=xlarge]_&]:!px-3 [html[data-text=xlarge]_&]:!py-1 [html[data-text=xlarge]_&]:!text-lg [@media(max-height:400px)]:!min-h-[48px] [@media(max-height:400px)]:!py-1 [@media(min-height:501px)_and_(max-height:760px)]:!min-h-[56px] [@media(min-height:501px)_and_(max-height:760px)]:!px-3 [@media(min-height:501px)_and_(max-height:760px)]:!py-1" onClick={onBack}>
              {t('daily.back')}
            </BigButton>
          </div>
        ) : (
          <ChoiceButtons choices={lesson.applyChoices} scene={lesson.apply} tried={wrong} locked={!canAnswer(attempt)} onChoose={choose} />
        )}
        </div>
      </div>
    </AppShell>
  );
}

// 도장 판: 황금 도토리까지 칸 3개. 찍은 칸은 도장, 남은 칸은 점선, 마지막 칸 옆에 황금 도토리 (글을 못 읽어도 보이게)
function StampCard({ filled }: { filled: number }) {
  const acorn = getResource('goldenAcorn');
  return (
    <div aria-hidden="true" data-stamp-card className="flex items-center gap-2 [@media(max-height:600px)]:hidden [@media(max-width:340px)]:hidden [@media(max-height:900px)]:[html[data-text=large]_&]:hidden">
      {Array.from({ length: STAMPS_PER_GOLDEN }, (_, i) => (
        <span
          key={i}
          data-stamped={i < filled || undefined}
          className={`flex h-10 w-10 items-center justify-center rounded-full ${i < filled ? 'rotate-[-8deg] border-4 border-wood text-wood' : 'border-4 border-dashed border-bark/30'}`}
        >
          {i < filled && <Check size={20} strokeWidth={3} aria-hidden />}
        </span>
      ))}
      <span className="ml-1 opacity-60">
        <AssetIcon path={acorn.assetPath} emoji={acorn.placeholder.emoji} size={32} />
      </span>
    </div>
  );
}
