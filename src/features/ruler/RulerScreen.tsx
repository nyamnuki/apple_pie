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
import { LAST, ROUNDS, RULER_KEY, answer, hopsFrom, nextStage, readStage, roundValue, rulerRounds, writeStage, type RulerRound, type Thing } from './ruler';

// 자로 길이 재기 (ruler.ts). 바람 언덕 놀이 목록 아래에서 연다.

const HILL = 'bg-gradient-to-b from-sky/45 via-cream to-sun/40';

export default function RulerScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('ruler', RULER_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<RulerRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<RulerRound>('ruler', stage, () => rulerRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(rulerRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('ruler', next, next >= stage ? missed.current : []);
    noteBonus('ruler');
    noteBonusScore('ruler', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <RulerExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={HILL} fit>
        <ScreenHeader title={t('ruler.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('ruler.done')}${result.up ? ` ${t('ruler.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 알아낸 길이 다섯 개 */}
          <ul data-ruler-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="rounded-2xl border-2 border-bark/15 bg-cream px-4 py-2 text-2xl font-bold">
                {`${num(answer(r))}cm`}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="ruler">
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

  return <Reading key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => r.other > 0 ? 'more' : r.start > 0)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 자와 물건. 눈금 한 칸(1cm)은 그림에서 24, 0은 x=16
const X = (cm: number) => 16 + cm * 24;
// 물건 하나: 왼쪽 끝이 from, 오른쪽 끝이 to 에 꼭 맞는다. y 는 가운데
function ThingArt({ thing, from, to, y, tone = '#E0796B' }: { thing: Thing; from: number; to: number; y: number; tone?: string }) {
  const a = X(from);
  const b = X(to);
  if (thing === 'pencil')
    return (
      <g>
        <rect x={a} y={y - 8} width="9" height="16" rx="2" fill="#E79A92" />
        <rect x={a + 9} y={y - 8} width={b - a - 25} height="16" fill="#F2C14E" />
        <path d={`M${b - 16} ${y - 8} L${b} ${y} L${b - 16} ${y + 8} Z`} fill="#F7E3C0" />
        <path d={`M${b - 6} ${y - 3} L${b} ${y} L${b - 6} ${y + 3} Z`} fill="#59483C" />
      </g>
    );
  if (thing === 'twig')
    return (
      <g>
        <path d={`M${a + 14} ${y - 5} q4 -12 14 -11 q-1 10 -11 12 Z`} fill="#A9C48A" />
        <path d={`M${a} ${y - 3} Q${(a + b) / 2} ${y - 9} ${b} ${y - 3} L${b} ${y + 5} Q${(a + b) / 2} ${y} ${a} ${y + 5} Z`} fill="#B9855A" />
      </g>
    );
  return (
    <g>
      <rect x={a} y={y - 8} width={b - a} height="16" fill={tone} />
      <path d={`M${a + 4} ${y} H${b - 4}`} stroke="#FFFDF6" strokeWidth="2" strokeDasharray="5 4" fill="none" />
    </g>
  );
}

// hops: 1cm씩 몇 번 뛰었는지 보여 줄 만큼 (0 이면 안 보인다)
function RulerArt({ round, hops, label }: { round: RulerRound; hops: number; label?: string }) {
  const { formatNumber: num } = useI18n();
  const two = round.other > 0;
  const first = hopsFrom(round);
  const y = 58; // 자 바로 위의 물건
  return (
    <svg viewBox={`0 0 320 ${two ? 128 : 118}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} stroke="#6B5444" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      <g transform={two ? 'translate(0 10)' : undefined}>
        {two && <ThingArt thing="ribbon" from={0} to={round.other} y={y - 22} tone="#8FC1E8" />}
        <ThingArt thing={round.thing} from={round.start} to={round.start + round.len} y={y} />
        {/* 양쪽 끝에서 자까지 내려오는 줄 */}
        <g stroke="#2F6796" strokeWidth="1.4" strokeDasharray="3 3">
          <path d={`M${X(round.start + round.len)} ${y - 10} V74`} />
          {two ? <path d={`M${X(round.other)} ${y - 32} V74`} /> : round.start > 0 && <path d={`M${X(round.start)} ${y - 10} V74`} />}
        </g>
        <rect x="4" y="72" width="312" height="40" rx="5" fill="#FBE7B2" />
        {Array.from({ length: LAST + 1 }, (_, n) => (
          <g key={n}>
            <path d={`M${X(n)} 72 V82`} />
            <text x={X(n)} y="101" textAnchor="middle" fontSize="16" fontWeight="700" fill="#59483C" stroke="none">
              {num(n)}
            </text>
          </g>
        ))}
        {/* 1cm씩 뛰기: 뛴 순서대로 번호 */}
        {Array.from({ length: hops }, (_, i) => {
          const a = X(first + i);
          const top = two ? y - 10 : y - 12;
          return (
            <g key={`h${i}`} data-ruler-hop={i + 1}>
              <path d={`M${a + 1} ${top} Q${a + 12} ${top - 16} ${a + 23} ${top}`} fill="none" stroke="#B4552F" strokeWidth="2.2" />
              <text x={a + 12} y={top - 12} textAnchor="middle" fontSize="14" fontWeight="700" fill="#8A3D1E" stroke="none">
                {num(i + 1)}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// 보기: 1cm씩 뛰며 세어 길이를 안다
const SHOWN: RulerRound = { thing: 'pencil', start: 0, len: 4, other: 0, picks: [3, 4, 5, 6] };
const SHOWN_TIMES = [1300, 550, 550, 550, 900, 2400]; // 자와 연필 보기, 한 칸씩 네 번, 고르기
function RulerExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  const last = scene === 5;
  return (
    <Example title={t('ruler.title')} text={t('ruler.example')} label={t('ruler.example')} background={HILL} onBack={onBack} onStart={onStart}>
      <div className="min-h-0 w-full max-w-[420px] flex-1">
        <RulerArt round={SHOWN} hops={Math.min(scene, SHOWN.len)} />
      </div>
      <div data-example-picked={last ? SHOWN.len : undefined} className="mt-1 flex shrink-0 justify-center gap-2">
        {SHOWN.picks.map((n) => (
          <span key={n} className={`rounded-2xl border-4 bg-cream px-3 py-1 text-xl font-bold ${last && n === SHOWN.len ? 'border-moss' : 'border-transparent'}`}>
            {num(n)}
          </span>
        ))}
      </div>
    </Example>
  );
}

function Reading({ round, fresh, index, total, onBack, onNext }: { round: RulerRound; fresh: boolean; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const right = answer(round);
  const helped = hinted || wrong.length > 0;
  const two = round.other > 0;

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
  const thing = t(`ruler.thing.${round.thing}`);
  const ask = two ? t('ruler.askMore') : t(round.start > 0 ? 'ruler.askShift' : 'ruler.ask', { thing });
  const exact = t(two ? 'ruler.exactMore' : 'ruler.exact', { n: num(right) });
  const text = done ? `${prefix} ${exact}` : helped ? t(two ? 'ruler.hintMore' : 'ruler.hint') : ask;
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : [];
  const label = two ? t('ruler.a11y.two', { a: num(round.len), b: num(round.other) }) : t('ruler.a11y.one', { thing, a: num(round.start), b: num(round.start + round.len) });

  return (
    <AppShell background={HILL} fit>
      <ScreenHeader title={t('ruler.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-ruler-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} dense waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || fresh} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), exact]} />
        </div>
        <section data-ruler-board={JSON.stringify(round)} data-ruler-state={done ?? 'open'} className="flex min-h-[150px] flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div className={`h-full max-h-[260px] w-full max-w-[620px] ${done === 'found' ? 'animate-hop' : ''}`}>
            <RulerArt round={round} hops={helped || done ? right : 0} label={label} />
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
                  <button key={n} type="button" data-ruler-pick={n} aria-label={`${num(n)}cm`} disabled={off} onClick={() => pick(n)} className={`flex min-h-[64px] min-w-0 items-baseline justify-center gap-0.5 self-stretch rounded-2xl bg-cream py-3 text-[min(1.875rem,8vw)] font-bold leading-tight shadow-pop active:translate-y-1 active:shadow-pop-sm ${off ? TRIED : ''}`}>
                    {off && <TriedMark />}
                    {num(n)}
                    <span className="text-[min(1rem,4.2vw)]">cm</span>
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
