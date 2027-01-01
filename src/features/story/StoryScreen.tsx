import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import TriedMark, { TRIED } from '../../components/TriedMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import SpeakButton from '../../components/SpeakButton';
import AssetIcon from '../../components/AssetIcon';
import HintButton from '../math/components/HintButton';
import { ITEM_ART } from '../../components/art/itemArt';
import { MATH_ITEMS } from '../../data/math/items';
import { useSound } from '../../services/audio/SoundProvider';
import { countWord } from '../../services/speech/speech';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { ROUNDS, STORY_KEY, TALES, answerOf, exprId, nextStage, pictureOf, readStage, rightExpr, roundValue, sameExpr, storyRounds, writeStage, type Expr, type Spot, type StoryRound } from './story';

// 이야기 셈 (story.ts). 바람 언덕 놀이 목록 아래에서 연다.
// 이야기는 들어야 풀 수 있어서, 녹음이 없어도 기기 음성으로 저절로 읽고 옆의 스피커로 언제든 다시 듣는다

const HILL = 'bg-gradient-to-b from-lavender/45 via-cream to-wheat';
const LOW = '[@media(min-height:336px)_and_(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]'; // 낮은 화면에서는 단추도 낮게

export default function StoryScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const exprText = useExprText();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('story', STORY_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<StoryRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<StoryRound>('story', stage, () => storyRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(storyRounds(stage), back.current, roundValue), [stage, game]);
  const [index, setIndex] = useState(0);
  const firstTries = useRef(0);
  const [result, setResult] = useState<{ up: boolean; next: number } | null>(null);

  const finishRound = (first: boolean) => {
    if (first) firstTries.current += 1;
    else missed.current.push(rounds[index]);
    if (index + 1 < ROUNDS) {
      setIndex(index + 1);
      return;
    }
    const next = nextStage(stage, firstTries.current);
    writeStage(next);
    rememberMissed('story', next, next >= stage ? missed.current : []);
    noteBonus('story');
    noteBonusScore('story', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <StoryExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={HILL} fit part="end">
        <ScreenHeader title={t('story.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="momo" expression="happy" bounce="cheer" text={`${t('story.done')}${result.up ? ` ${t('story.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 푼 이야기 다섯 개의 식 */}
          <ul data-story-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="flex items-center gap-2 rounded-2xl border-2 border-bark/15 bg-cream px-4 py-2 text-xl font-bold">
                <AssetIcon path={MATH_ITEMS[TALES[r.tale].a].assetPath} emoji={MATH_ITEMS[TALES[r.tale].a].emoji} size={28} />
                {exprText(rightExpr(r), answerOf(r))}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="story">
          <BigButton
            size="lg"
            variant="apricot"
            onClick={() => {
              // 새 5판은 방금 정한 다음 단계로
              firstTries.current = 0;
              back.current = result.next >= stage ? missed.current : [];
              missed.current = [];
              setStage(result.next);
              setIndex(0);
              setResult(null);
              setGame(game + 1);
            }}
          >
            {t('quick.again')}
          </BigButton>
          <BigButton size="lg" onClick={onBack}>
            {t('quick.back')}
          </BigButton>
        </BonusEndButtons>
      </AppShell>
    );
  }

  return <Telling key={`${game}-${index}`} round={rounds[index]} index={index} showFirst={stage === 0} onBack={onBack} onNext={finishRound} />;
}

// 보기: 사과 3개에 2개가 더 온다 → 3 + 2 → 5
const SHOWN = { tale: 'apples', a: 3, b: 2 } as const;
const SHOWN_TIMES = [1600, 1800, 1800, 2800];
function StoryExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const exprText = useExprText();
  const scene = useScenes(SHOWN_TIMES);
  const right: Expr = { x: SHOWN.a, op: '+', y: SHOWN.b };
  return (
    <Example title={t('story.title')} text={t('story.example')} label={t('story.example')} background={HILL} onBack={onBack} onStart={onStart}>
      <Picture spots={pictureOf(SHOWN).filter((s) => scene > 0 || s.look === 'plain')} rows={2} />
      <p className={`shrink-0 text-[min(1.75rem,7vw)] font-bold leading-tight ${scene < 2 ? 'invisible' : ''}`}>{exprText(right, scene === 3 ? 5 : null)}</p>
    </Example>
  );
}

// 식을 글로. total 이 null 이면 '= ?', 없으면 식만
function useExprText() {
  const { formatNumber: num } = useI18n();
  return (e: Expr, total?: number | null) => `${num(e.x)} ${e.op === '+' ? '+' : '−'} ${num(e.y)}${total === undefined ? '' : ` = ${total === null ? '?' : num(total)}`}`;
}

function Telling({ round, index, showFirst, onBack, onNext }: { round: StoryRound; index: number; showFirst: boolean; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play } = useSound();
  const exprText = useExprText();
  const right = rightExpr(round);
  const answer = answerOf(round);
  const kind = TALES[round.tale].kind;
  const [chosen, setChosen] = useState<'found' | 'together' | null>(null); // 식을 골랐는지
  const [wrongExprs, setWrongExprs] = useState<string[]>([]);
  const [wrongAnswers, setWrongAnswers] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const missedAny = wrongExprs.length + wrongAnswers.length > 0;
  const pictures = showFirst || hinted || missedAny || done !== null; // 이야기를 그림으로 보여 줄지
  const story = t(`story.tales.${round.tale}`, { a: num(round.a), b: num(round.b) });

  const pickExpr = (e: Expr) => {
    const id = exprId(e);
    if (chosen || wrongExprs.includes(id)) return;
    if (sameExpr(e, right)) {
      play.place();
      setChosen('found');
      return;
    }
    play.tryAgain();
    setWrongExprs([...wrongExprs, id]);
    if (wrongExprs.length >= 1) setChosen('together'); // 두 번 틀리면 식은 같이 고른다
  };
  const pickAnswer = (n: number) => {
    if (!chosen || done || wrongAnswers.includes(n)) return;
    if (n === answer) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setWrongAnswers([...wrongAnswers, n]);
    if (wrongAnswers.length >= 1) setDone('together');
  };

  const about = t(kind === 'add' || kind === 'both' ? 'story.isPlus' : kind === 'away' ? 'story.isMinus' : 'story.isGap'); // 어떤 이야기인지
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const answerWord = countWord(answer, locale);
  const text = done
    ? `${prefix} ${exprText(right, answer)}`
    : wrongAnswers.length > 0
      ? t('story.countAgain')
      : chosen
        ? t(chosen === 'found' ? 'story.nowAnswer' : 'story.nowTogether')
        : wrongExprs.length > 0 || hinted
          ? about
          : t('story.ask');
  const wrongNow = !done && (chosen ? wrongAnswers.length > 0 : wrongExprs.length > 0);
  const recorded = done ? [prefix, answerWord] : wrongNow ? [t('math.tryAgain')] : [];
  const say = done ? recorded : !chosen && !wrongNow && !hinted ? [story, text] : [...recorded, text];

  return (
    <AppShell background={HILL} fit>
      <ScreenHeader title={t('story.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-story-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !hinted && !missedAny && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done ?? (wrongAnswers.length > 0 ? null : chosen), chosen ? wrongAnswers.length : wrongExprs.length)} waiting={!done} inPlay compact speaker="momo" expression={done ? 'happy' : missedAny ? 'cheer' : 'thinking'} text={text} say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), answerWord]} />
        </div>
        <section
          data-story-board={`${round.tale}:${round.a}:${round.b}`}
          data-story-state={done ?? (chosen ? 'answer' : 'expr')}
          className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0"
        >
          <div className="flex w-full shrink-0 items-center gap-2 pl-2">
            <p data-story-text="" className="min-w-0 flex-1 text-[min(1.2rem,4.8vw)] font-semibold leading-snug [@media(max-height:400px)]:text-base [@media(max-height:400px)]:leading-tight">
              {story}
            </p>
            <SpeakButton text={story} />
          </div>
          {pictures ? <Picture spots={pictureOf(round)} label={t('story.a11y.picture')} /> : <Facts round={round} />}
          {chosen && (
            <p data-story-expr={exprId(right)} className="shrink-0 text-[min(1.6rem,6.5vw)] font-bold leading-tight">
              {exprText(right, done ? answer : null)}
            </p>
          )}
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && !missedAny && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t(chosen ? 'story.a11y.answers' : 'story.a11y.exprs')} className="grid grid-cols-2 gap-2">
              {chosen
                ? round.answers.map((n) => (
                    <BigButton key={n} variant="soft" className={`min-w-0 !text-2xl ${LOW} ${wrongAnswers.includes(n) ? TRIED : ''}`} data-story-answer={n} disabled={wrongAnswers.includes(n)} onClick={() => pickAnswer(n)}>
                      {wrongAnswers.includes(n) && <TriedMark />}
                      {num(n)}
                    </BigButton>
                  ))
                : /* 식은 두 줄이 되면 단추가 화면 아래로 밀린다: 아주 큰 글씨 + 좁은 화면에서는 덜 키우고 한 줄로. 식에는 취소선을 긋지 않는다: 빼기 기호와 겹쳐 식을 읽을 수 없다. ✕ 로만 */
                  round.exprs.map((e) => (
                    <BigButton key={exprId(e)} variant="soft" className={`min-w-0 whitespace-nowrap !px-2 !text-[min(1.5rem,7.5vw)] ${LOW} ${wrongExprs.includes(exprId(e)) ? `${TRIED} !no-underline` : ''}`} data-story-choice={exprId(e)} disabled={wrongExprs.includes(exprId(e))} onClick={() => pickExpr(e)}>
                      {wrongExprs.includes(exprId(e)) && <TriedMark />}
                      {exprText(e)}
                    </BigButton>
                  ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const CELL = 24;
const GAP = 8; // 다섯 개마다 조금 띄운다
const INK = '#6B5444';

// 이야기 그림. 물건을 한 줄에 열 개씩 놓는다. 떠난 것은 흐리게 긋고, 늘어난 것이나 더 많은 것은 둘레를 두른다
function Picture({ spots, rows, label }: { spots: Spot[]; rows?: number; label?: string }) {
  const cols = Math.max(...spots.map((s) => s.col)) + 1;
  const lines = rows ?? Math.max(...spots.map((s) => s.row)) + 1;
  const width = cols * CELL + (cols > 5 ? GAP : 0) + 4;
  return (
    <svg viewBox={`0 0 ${width} ${lines * (CELL + 3) + 2}`} className="h-full max-h-[190px] min-h-0 w-full flex-1" preserveAspectRatio="xMidYMid meet" data-story-picture={spots.length} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      {spots.map((s, i) => {
        const Art = ITEM_ART[MATH_ITEMS[s.item].assetPath];
        const x = 2 + s.col * CELL + (s.col >= 5 ? GAP : 0);
        const y = 2 + s.row * (CELL + 3);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {s.look === 'new' && <rect x="0.5" y="0.5" width={CELL - 1} height={CELL - 1} rx="6" fill="#FFE3B3" stroke="#C9772B" strokeWidth="1.2" />}
            <g transform={`scale(${CELL / 64})`} opacity={s.look === 'gone' ? 0.3 : 1}>
              <Art />
            </g>
            {s.look === 'gone' && <path d={`M4 ${CELL - 4} L${CELL - 4} 4`} stroke={INK} strokeWidth="1.8" strokeLinecap="round" />}
          </g>
        );
      })}
    </svg>
  );
}

// 그림 없이 풀 때: 이야기에 나온 물건과 수만 (어떤 셈인지는 알려 주지 않는다)
function Facts({ round }: { round: StoryRound }) {
  const { formatNumber: num } = useI18n();
  const tale = TALES[round.tale];
  const order = tale.kind === 'grew' ? [round.b, round.a] : [round.a, round.b]; // 이야기에 나오는 차례
  return (
    <div data-story-facts={order.join(",")} aria-hidden="true" className="flex min-h-0 flex-1 items-center justify-center gap-6">
      {[tale.a, tale.b].map((item, i) => (
        <span key={i} className="flex items-center gap-2 rounded-2xl border-2 border-bark/15 bg-wheat/60 px-4 py-1 text-3xl font-bold">
          <AssetIcon path={MATH_ITEMS[item].assetPath} emoji={MATH_ITEMS[item].emoji} size={36} />
          {num(order[i])}
        </span>
      ))}
    </div>
  );
}
