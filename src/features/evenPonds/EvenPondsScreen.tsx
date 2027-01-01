import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { assetUrl } from '../../data/assets/assetRegistry';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { ROUNDS, STAGES, evened, isEven, moveDuck, nextStage, pondRounds, readStage, writeStage, type PondRound } from './evenPonds';

// 오리 연못 맞추기 (evenPonds.ts). 무지개 호수 놀이 목록 아래에서 연다.
// 연못 하나가 큰 단추 하나: 누르면 오리 한 마리가 옆 연못으로 간다.

const LAKE = 'bg-gradient-to-b from-sky/60 via-cream to-wheat';

export default function EvenPondsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<PondRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<PondRound>('evenPonds', stage, () => pondRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(pondRounds(stage), back.current, (r) => r.left + r.right), [stage, game]);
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
    rememberMissed('evenPonds', next, next >= stage ? missed.current : []);
    noteBonus('evenPonds');
    noteBonusScore('evenPonds', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (result) {
    return (
      <AppShell background={LAKE} fit>
        <ScreenHeader title={t('evenPonds.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="doto" expression="happy" bounce="cheer" text={`${t('evenPonds.done')}${result.up ? ` ${t('evenPonds.moreNext')}` : ''}`} say={[t('evenPonds.done'), ...(result.up ? [t('evenPonds.moreNext')] : [])]} />
          {/* 오늘 똑같게 만든 다섯 판 */}
          <ul className="my-4 grid gap-1 self-center text-2xl font-bold" data-pond-summary="">
            {rounds.map((r, i) => (
              <li key={i}>{`${evened(r).left} + ${evened(r).right} = ${r.left + r.right}`}</li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="evenPonds">
          <BigButton
            size="lg"
            variant="sky"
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

  return <Round key={`${game}-${index}`} round={rounds[index]} counts={STAGES[stage].counts} index={index} onBack={onBack} onNext={finishRound} />;
}

function Round({ round, counts, index, onBack, onNext }: { round: PondRound; counts: boolean; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [ponds, setPonds] = useState(round);
  const [moved, setMoved] = useState(false); // 한 번이라도 옮겼는지 (옮기기 전에는 확인할 것이 없다)
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState(false); // 방금 확인했는데 아직 달랐는지 (다시 옮기면 처음 말로)
  const [hinted, setHinted] = useState(false); // 틀리기 전에 스스로 본 힌트: 짝이 없는 오리와 수를 보여 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  const move = (from: 'left' | 'right') => {
    if (done) return;
    const next = moveDuck(ponds, from);
    if (next === ponds) return;
    play.place();
    setPonds(next);
    setMoved(true);
    setSaid(false);
  };
  // 틀린 뒤에는 고치기 전까지 누를 수 없다: 연달아 두 번 눌러도 한 번 틀린 것
  const check = () => {
    if (done) return;
    if (isEven(ponds)) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setTries(tries + 1);
    setSaid(true);
    // 두 번 틀리면 똑같게 만들어 보여 주며 같이 찾는다
    if (tries >= 1) {
      setPonds(evened(round));
      setDone('together');
    }
  };

  const helped = hinted || tries > 0;
  const lines = done
    ? [t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix'), t('evenPonds.same'), ...(index === 0 || done === 'together' ? [t('evenPonds.halves')] : [])]
    : said
      ? [t('evenPonds.more')]
      : hinted
        ? [t('evenPonds.hint')]
        : [t(index === 0 && tries === 0 ? 'evenPonds.intro' : 'evenPonds.ask')];
  const pairs = Math.min(ponds.left, ponds.right);
  const pond = (side: 'left' | 'right') => {
    const n = ponds[side];
    return (
      <button
        type="button"
        data-pond={side}
        data-pond-count={n}
        disabled={done !== null || n === 0}
        aria-label={t(`evenPonds.a11y.${side}`, { n: formatNumber(n) })}
        onClick={() => move(side)}
        className="relative flex min-h-[100px] min-w-0 flex-1 flex-col items-center overflow-hidden rounded-[2rem] border-[3px] border-bark/25 bg-sky/70 p-1 transition-transform enabled:active:translate-y-0.5 [@media(max-height:500px)]:min-h-0"
      >
        <Ducks n={n} lonely={helped && !done ? pairs : null} />
        {(counts || helped || done) && (
          <span data-pond-number="" className={`mb-1 flex h-9 min-w-[2.5rem] shrink-0 items-center justify-center rounded-full border-2 border-bark/20 px-2 text-2xl font-bold leading-none ${done ? 'animate-pop bg-sun' : 'bg-cream'}`}>
            {formatNumber(n)}
          </span>
        )}
      </button>
    );
  };

  return (
    <AppShell background={LAKE} fit>
      <ScreenHeader title={t('evenPonds.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-pond-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(ROUNDS) })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said ? tries : 0)} waiting={!done} inPlay compact speaker="doto" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={lines.join(' ')} say={lines} soon={[t('math.rightPrefix'), t('evenPonds.same'), t('evenPonds.halves'), t('evenPonds.more'), t('evenPonds.hint'), t('math.foundTogether'), t('evenPonds.ask')]} />
        </div>
        <section data-pond-board={done ?? 'open'} className="flex min-h-[160px] flex-1 items-stretch [@media(max-height:700px)]:min-h-[128px] gap-2 rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          {pond('left')}
          {pond('right')}
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <BigButton size="lg" variant="apricot" className="w-full" disabled={!moved || said} data-pond-check="" onClick={check}>
              {t('evenPonds.check')}
            </BigButton>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 오리들: 한 줄에 4마리씩 윗줄부터. 두 연못의 같은 자리끼리 짝이 되어, 남는 오리(lonely 번째부터)가 '짝이 없는 오리'다
function Ducks({ n, lonely }: { n: number; lonely: number | null }) {
  return (
    <svg viewBox="0 0 100 126" className="min-h-0 w-full flex-1" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const x = 2 + (i % 4) * 24;
        const y = 2 + Math.floor(i / 4) * 24.5;
        const alone = lonely !== null && i >= lonely;
        return (
          <g key={i} data-duck={alone ? 'alone' : ''}>
            {alone && <circle cx={x + 12} cy={y + 12} r="11.5" fill="#F8DD8A" stroke="#8C6B52" strokeWidth="1.4" strokeDasharray="3 2" />}
            <image href={assetUrl('items/duck.png')} x={x + 1.5} y={y + 1.5} width="21" height="21" />
          </g>
        );
      })}
    </svg>
  );
}
