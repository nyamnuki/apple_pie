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
import { CARS, ROUNDS, TRAIN_KEY, answer, nextStage, readStage, roundValue, stepOf, trainRounds, writeStage, type TrainRound } from './train';

// 사과 기차 (train.ts). 사과 과수원 놀이 목록 아래에서 연다.

const ORCHARD = 'bg-gradient-to-b from-coral/35 via-cream to-wheat';

export default function TrainScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('train', TRAIN_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<TrainRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<TrainRound>('train', stage, () => trainRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(trainRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('train', next, next >= stage ? missed.current : []);
    noteBonus('train');
    noteBonusScore('train', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <TrainExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={ORCHARD} fit>
        <ScreenHeader title={t('train.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('train.done')}${result.up ? ` ${t('train.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 채운 기차 다섯 대 */}
          <ul data-train-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="w-full max-w-[340px] rounded-2xl border-2 border-bark/15 bg-cream px-3 py-2 text-center text-xl font-bold">
                {r.cars.map((n, c) => (
                  <span key={c} className={`mx-1 inline-block rounded-lg px-1 ${c === r.blank ? 'bg-moss/60' : ''}`}>
                    {num(n)}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="train">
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

  return <Choosing key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, () => 0)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 기차: 기관차와 다섯 칸. 칸 하나는 그림에서 53
const X = (i: number) => 52 + i * 53;
// shown: 빈칸에 넣어 보여 줄지, hops: 칸 사이에 얼마나 바뀌는지 적을 곳의 수 (0 이면 안 보인다)
function TrainArt({ round, shown, hops, label }: { round: TrainRound; shown: boolean; hops: number; label?: string }) {
  const { formatNumber: num } = useI18n();
  const step = stepOf(round);
  return (
    <svg viewBox="0 0 320 112" className="h-full w-full" preserveAspectRatio="xMidYMid meet" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} stroke="#6B5444" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      {/* 기찻길 */}
      <path d="M2 105 H318" stroke="#B9855A" strokeWidth="3" />
      {/* 기관차: 왼쪽으로 간다 */}
      <rect x="13" y="50" width="12" height="16" rx="2" fill="#8C6B52" />
      <rect x="6" y="64" width="26" height="28" rx="6" fill="#E0796B" />
      <rect x="27" y="48" width="20" height="44" rx="3" fill="#F2A65A" />
      <rect x="31" y="54" width="12" height="13" rx="2" fill="#CDE6F5" />
      <circle cx="17" cy="97" r="7" fill="#59483C" />
      <circle cx="38" cy="97" r="7" fill="#59483C" />
      {round.cars.map((n, i) => {
        const x = X(i);
        const open = i === round.blank;
        return (
          <g key={i} data-train-car={open && !shown ? '?' : n}>
            <path d={`M${x - 6} 88 H${x}`} strokeWidth="3" />
            <rect x={x} y="52" width="47" height="40" rx="6" fill={open ? (shown ? '#CFE0AE' : '#FFFDF6') : '#FBE7B2'} strokeDasharray={open && !shown ? '5 4' : undefined} />
            <text x={x + 23.5} y="80" textAnchor="middle" fontSize={n >= 100 ? 20 : 23} fontWeight="700" fill="#59483C" stroke="none">
              {open && !shown ? '?' : num(n)}
            </text>
            <circle cx={x + 11} cy="97" r="6" fill="#59483C" />
            <circle cx={x + 36} cy="97" r="6" fill="#59483C" />
          </g>
        );
      })}
      {/* 옆 칸으로 갈 때마다 얼마나 바뀌는지 */}
      {Array.from({ length: hops }, (_, i) => (
        <g key={`h${i}`} data-train-hop={i + 1}>
          <path d={`M${X(i) + 26} 48 Q${X(i) + 50} 26 ${X(i) + 74} 48`} fill="none" stroke="#B4552F" strokeWidth="2.4" />
          <text x={X(i) + 50} y="29" textAnchor="middle" fontSize="17" fontWeight="700" fill="#8A3D1E" stroke="none">
            {`${step > 0 ? '+' : '-'}${num(Math.abs(step))}`}
          </text>
        </g>
      ))}
    </svg>
  );
}

// 보기: 옆 칸으로 갈 때마다 2씩 커지는 것을 보고 빈칸의 수를 안다
const SHOWN: TrainRound = { cars: [2, 4, 6, 8, 10], blank: 4, picks: [9, 10, 11, 12] };
const SHOWN_TIMES = [1300, 600, 600, 600, 1000, 2400]; // 기차 보기, 한 칸씩 네 번, 고르기
function TrainExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  const last = scene === 5;
  return (
    <Example title={t('train.title')} text={t('train.example')} label={t('train.example')} background={ORCHARD} onBack={onBack} onStart={onStart}>
      <div className="min-h-0 w-full max-w-[420px] flex-1">
        <TrainArt round={SHOWN} shown={last} hops={Math.min(scene, CARS - 1)} />
      </div>
      <div data-example-picked={last ? answer(SHOWN) : undefined} className="mt-1 flex shrink-0 justify-center gap-2">
        {SHOWN.picks.map((n) => (
          <span key={n} className={`rounded-2xl border-4 bg-cream px-3 py-1 text-xl font-bold ${last && n === answer(SHOWN) ? 'border-moss' : 'border-transparent'}`}>
            {num(n)}
          </span>
        ))}
      </div>
    </Example>
  );
}

function Choosing({ round, fresh, index, total, onBack, onNext }: { round: TrainRound; fresh: boolean; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const right = answer(round);
  const helped = hinted || wrong.length > 0;
  const step = stepOf(round);

  const pick = (n: number) => {
    if (done || wrong.includes(n)) return;
    if (n === right) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, n];
    setWrong(tried);
    if (tried.length >= 2) setDone('together'); // 두 번 틀리면 같이 찾는다
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${t(step > 0 ? 'train.up' : 'train.down', { n: num(Math.abs(step)) })}` : helped ? t('train.hint') : t('train.ask');
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : [];
  const label = t('train.a11y.cars', { list: round.cars.map((n, i) => (i === round.blank && !done ? t('train.a11y.blank') : num(n))).join(', ') });

  return (
    <AppShell background={ORCHARD} fit>
      <ScreenHeader title={t('train.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-train-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} dense waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || fresh} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section data-train-board={JSON.stringify(round)} data-train-state={done ?? 'open'} className="flex min-h-[150px] flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div className={`h-full max-h-[260px] w-full max-w-[620px] ${done === 'found' ? 'animate-hop' : ''}`}>
            <TrainArt round={round} shown={done !== null} hops={helped || done ? CARS - 1 : 0} label={label} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && !helped)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-4 gap-2">
              {round.picks.map((n) => {
                const off = wrong.includes(n);
                return (
                  <button key={n} type="button" data-train-pick={n} aria-label={num(n)} disabled={off} onClick={() => pick(n)} className={`flex min-h-[64px] min-w-0 items-center justify-center rounded-2xl bg-cream py-3 text-[min(1.875rem,9vw)] font-bold leading-tight shadow-pop active:translate-y-1 active:shadow-pop-sm ${off ? TRIED : ''}`}>
                    {off && <TriedMark />}
                    {num(n)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
