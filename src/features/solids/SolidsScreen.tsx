import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import TriedMark, { TRIED } from '../../components/TriedMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { isNewAsk } from '../bonus/newAsk';
import Example, { useScenes } from '../bonus/Example';
import { PeekArt, PlainArt, SlopeArt, ThingArt } from './SolidArt';
import { ROUNDS, SOLIDS_KEY, THINGS, isRight, nextStage, readStage, rightThings, roundValue, solidRounds, writeStage, type Solid, type SolidRound, type ThingId } from './solids';

// 데굴데굴 모양 (solids.ts). 도토리 마을 놀이 목록 아래에서 연다.
// '비탈' 문제만 묻는 말을 들어야 풀 수 있어 기기 음성으로 저절로 읽는다. 나머지는 그림만 봐도 무엇을 찾는지 알 수 있다.

const GRASS = 'bg-gradient-to-b from-sun/45 via-cream to-wheat';

export default function SolidsScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('solids', SOLIDS_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<SolidRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<SolidRound>('solids', stage, () => solidRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(solidRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('solids', next, next >= stage ? missed.current : []);
    noteBonus('solids');
    noteBonusScore('solids', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <SolidsExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={GRASS} fit part="end">
        <ScreenHeader title={t('solids.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('solids.done')}${result.up ? ` ${t('solids.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 찾은 모양 다섯 개 */}
          <ul data-solids-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={t(`solids.names.${r.solid}`)} className="rounded-2xl border-2 border-bark/15 bg-cream p-1">
                <PlainArt solid={r.solid} className="h-14 w-14" />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="solids">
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

  return <Looking key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => `${r.ask} ${r.solid}`)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 보기: 공 모양을 하나씩 찾아 누른다
const SHOWN: ThingId[] = ['gift', 'melon', 'drum', 'beachBall'];
const SHOWN_TIMES = [1600, 1600, 2600];
function SolidsExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  const found = SHOWN.filter((id) => THINGS[id] === 'ball').slice(0, scene);
  return (
    <Example title={t('solids.title')} text={t('solids.example')} label={t('solids.example')} background={GRASS} onBack={onBack} onStart={onStart}>
      <PlainArt solid="ball" className="h-12 w-12 shrink-0" />
      <div className="grid min-h-0 w-full max-w-[320px] flex-1 grid-cols-2 grid-rows-2 gap-2">
        {SHOWN.map((id) => (
          <span key={id} data-example-found={found.includes(id) ? id : undefined} className={`flex min-h-0 items-center justify-center rounded-2xl border-4 ${found.includes(id) ? 'border-moss bg-sage/40' : 'border-transparent'}`}>
            <ThingArt id={id} className="h-full max-h-24 w-full" />
          </span>
        ))}
      </div>
    </Example>
  );
}

function Looking({ round, fresh, index, total, onBack, onNext }: { round: SolidRound; fresh: boolean; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const { ask, solid } = round;
  const [found, setFound] = useState<ThingId[]>([]); // find: 찾아낸 물건
  const [wrong, setWrong] = useState<string[]>([]);
  const [slipped, setSlipped] = useState(false); // 방금 누른 것이 틀렸는지 (찾기에서 다음 것을 맞게 누르면 ✕ 표시를 치운다)
  const [hinted, setHinted] = useState(false);
  const [rolled, setRolled] = useState<ThingId | null>(null); // roll: 비탈에 놓아 본 물건
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const right = rightThings(round);

  const miss = (c: string) => {
    play.tryAgain();
    const tried = [...wrong, c];
    setWrong(tried);
    setSlipped(true);
    if (tried.length < 2) return;
    setDone('together'); // 두 번 틀리면 같이 본다
    if (ask === 'find') setFound(right);
    if (ask === 'roll') setRolled(right[0]);
  };
  const win = () => {
    play.correct();
    setDone('found');
  };
  const tapThing = (id: ThingId) => {
    if (done || wrong.includes(id) || found.includes(id)) return;
    if (ask === 'roll') setRolled(id);
    if (!isRight(round, id)) return miss(id);
    if (ask !== 'find') return win();
    const all = [...found, id];
    setFound(all);
    setSlipped(false);
    if (all.length === right.length) win();
    else play.place();
  };
  const tapShape = (s: Solid) => {
    if (done || wrong.includes(s)) return;
    if (s === solid) win();
    else miss(s);
  };
  const hint = () => {
    setHinted(true);
    // 비탈 문제의 힌트: 답이 아닌 것 하나를 놓아 보여 준다
    if (ask === 'roll') setRolled(round.things.find((id) => !isRight(round, id)) ?? null);
  };

  const helped = hinted || wrong.length > 0;
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const asking = ask === 'find' ? t(`solids.find.${solid}`) : ask === 'roll' ? t(`solids.roll.${solid}`) : t(ask === 'like' ? 'solids.like' : 'solids.part');
  const text = done ? `${prefix} ${t(`solids.exact.${solid}`)}` : helped ? (ask === 'roll' ? `${t('solids.hintRoll')} ${asking}` : t(`solids.hint.${solid}`)) : asking;
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : [];

  const card = (id: ThingId, className: string) => {
    const on = found.includes(id) || (done !== null && isRight(round, id));
    const off = wrong.includes(id);
    return (
      <button
        key={id}
        type="button"
        data-solids-thing={id}
        data-solids-found={on ? '' : undefined}
        aria-label={t(`solids.things.${id}`)}
        aria-pressed={ask === 'find' ? on : undefined}
        disabled={off}
        onClick={() => tapThing(id)}
        className={`flex min-h-0 min-w-0 items-center justify-center rounded-2xl border-4 p-0.5 ${on ? 'border-moss bg-sage/40' : off ? `border-bark/10 ${TRIED}` : 'border-bark/10 bg-cream'} ${className}`}
      >
        {off && <TriedMark picture />}
        <ThingArt id={id} className="h-full w-full" />
      </button>
    );
  };

  return (
    <AppShell background={GRASS} fit>
      <ScreenHeader title={t('solids.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-solids-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={hint} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, slipped ? wrong.length : 0)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || fresh} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section
          data-solids-board={solid}
          data-solids-ask={ask}
          data-solids-state={done ?? 'open'}
          className="flex min-h-[150px] flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0"
        >
          {ask === 'find' ? (
            <div role="group" aria-label={asking} className={`grid h-full max-h-[420px] w-full max-w-[520px] grid-rows-2 gap-2 ${round.things.length > 6 ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {round.things.map((id) => card(id, 'h-full w-full'))}
            </div>
          ) : ask === 'like' ? (
            <ThingArt id={round.show} className="h-full max-h-[240px] min-h-0 w-full" />
          ) : ask === 'roll' ? (
            <SlopeArt id={rolled} label={t(rolled ? `solids.slope.${THINGS[rolled]}` : 'solids.slope.empty')} />
          ) : (
            <PeekArt solid={solid} view={round.view} open={done !== null} />
          )}
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && wrong.length === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : ask === 'find' ? (
            // 찾을 모양과 지금까지 찾은 수
            <p className="flex min-h-[64px] items-center justify-center gap-3 text-xl font-bold">
              <PlainArt solid={solid} className="h-14 w-14 shrink-0" />
              <span data-solids-count={found.length}>{t('solids.count', { n: num(found.length) })}</span>
            </p>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-3 gap-2">
              {ask === 'part'
                ? round.shapes.map((s) => (
                    <BigButton key={s} variant="soft" className={`min-w-0 !px-1 !py-1 ${wrong.includes(s) ? TRIED : ''}`} disabled={wrong.includes(s)} aria-label={t(`solids.names.${s}`)} data-solids-shape={s} onClick={() => tapShape(s)}>
                      {wrong.includes(s) && <TriedMark picture />}
                      <PlainArt solid={s} className="h-[min(84px,13vh)] min-h-[48px] w-full" />
                    </BigButton>
                  ))
                : round.things.map((id) => card(id, 'h-[min(96px,16vh)] min-h-[64px] w-full'))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
