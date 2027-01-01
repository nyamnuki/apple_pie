import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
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
import { BUTTERFLY_KEY, ROUNDS, kindsAt, mirrored, nextMark, nextStage, readStage, roundValue, wingRounds, writeStage, wrongCells, type Mark, type WingRound } from './butterfly';

// 나비 날개 똑같이 (butterfly.ts). 달빛 숲 놀이 목록 아래에서 연다.

const FOREST = 'bg-gradient-to-b from-lavender/60 via-cream to-petal/70';

export default function ButterflyScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('butterfly', BUTTERFLY_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<WingRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<WingRound>('butterfly', stage, () => wingRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(wingRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('butterfly', next, next >= stage ? missed.current : []);
    noteBonus('butterfly');
    noteBonusScore('butterfly', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <WingExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={FOREST} fit part="end">
        <ScreenHeader title={t('butterfly.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('butterfly.done')}${result.up ? ` ${t('butterfly.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 꾸민 날개 다섯 쌍 */}
          <ul data-wing-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={t('butterfly.title')} className="h-28 w-28 rounded-2xl border-2 border-bark/15 bg-cream p-1">
                <Wings round={r} mine={mirrored(r)} />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="butterfly">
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

  return <Folding key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => r.way)} kinds={kindsAt(stage)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 무늬: 동그라미와 별 (색만으로 구별하지 않게 모양도 다르게)
function MarkArt({ mark }: { mark: Mark }) {
  if (mark === 0) return null;
  return (
    <svg viewBox="0 0 40 40" className="h-full max-h-12 w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round">
      {mark === 1 ? <circle cx="20" cy="20" r="14" fill="#E0796B" /> : <path d="M20 3.5 L25 14.5 L37 16 L28 24.2 L30.4 36 L20 30 L9.6 36 L12 24.2 L3 16 L15 14.5 Z" fill="#8FC1E8" />}
    </svg>
  );
}

// 날개 한 쌍. mine 을 누를 수 있으면 단추로, 아니면 그림으로
function Wings({ round, mine, off = [], onTap, label }: { round: WingRound; mine: readonly Mark[]; off?: readonly number[]; onTap?: (i: number) => void; label?: (i: number) => string }) {
  const side = round.way === 'side';
  const grid = { gridTemplateColumns: `repeat(${round.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${round.rows}, minmax(0, 1fr))` };
  const tone = (i: number) => (((i % round.cols) + Math.floor(i / round.cols)) % 2 === 0 ? 'bg-sun/60' : 'bg-cream');
  const cell = 'flex min-h-0 min-w-0 items-center justify-center rounded-lg p-[2px]';
  // 날개처럼 바깥쪽을 둥글게. 물에 비친 모습은 위아래 둑처럼
  const first = side ? 'rounded-l-[2.2rem] rounded-r-lg' : 'rounded-t-[1.6rem] rounded-b-lg';
  const second = side ? 'rounded-r-[2.2rem] rounded-l-lg' : 'rounded-b-[1.6rem] rounded-t-lg';
  return (
    <div className={`flex h-full w-full ${side ? 'flex-row' : 'flex-col'} items-stretch`}>
      <div className={`grid min-h-0 min-w-0 flex-1 gap-[2px] overflow-hidden border-2 border-bark/50 bg-apricot p-[2px] ${first}`} style={grid}>
        {round.marks.map((m, i) => (
          <span key={i} className={`${cell} ${tone(i)}`}>
            <MarkArt mark={m} />
          </span>
        ))}
      </div>
      {/* 접는 금: 나비의 몸, 또는 물가 */}
      <span aria-hidden="true" className={side ? 'my-[6%] w-[8px] shrink-0 rounded-full bg-bark' : 'mx-[4%] h-[6px] shrink-0 rounded-full bg-sky'} />
      <div className={`grid min-h-0 min-w-0 flex-1 gap-[2px] overflow-hidden border-2 border-bark/50 p-[2px] ${side ? 'bg-apricot' : 'bg-sky'} ${second}`} style={grid}>
        {mine.map((m, i) => {
          const look = `${cell} ${off.includes(i) ? 'outline-dashed outline-[3px] -outline-offset-[3px] outline-bark bg-coral/50' : tone(round.way === 'side' ? i + (round.cols % 2 === 0 ? 1 : 0) : i + (round.rows % 2 === 0 ? 1 : 0))}`;
          return onTap ? (
            <button key={i} type="button" data-wing-cell={i} data-wing-mark={m} data-wing-off={off.includes(i) ? '' : undefined} aria-label={label?.(i)} onClick={() => onTap(i)} className={`tap ${look}`}>
              <MarkArt mark={m} />
            </button>
          ) : (
            <span key={i} data-wing-mark={m} className={look}>
              <MarkArt mark={m} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

// 보기: 왼쪽 날개를 보고 오른쪽 날개에 무늬를 하나씩 넣는다
const SHOWN: WingRound = { cols: 2, rows: 3, way: 'side', marks: [1, 0, 0, 1, 1, 0] };
const SHOWN_TIMES = [1400, 1000, 1000, 2600];
function WingExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  let left = scene;
  const mine = mirrored(SHOWN).map((m) => (m > 0 && left-- > 0 ? m : 0)) as Mark[];
  return (
    <Example title={t('butterfly.title')} text={t('butterfly.example')} label={t('butterfly.example')} background={FOREST} onBack={onBack} onStart={onStart}>
      <div data-example-wings={mine.filter(Boolean).length} className="h-full max-h-[240px] w-full max-w-[300px]">
        <Wings round={SHOWN} mine={mine} />
      </div>
    </Example>
  );
}

function Folding({ round, fresh, kinds, index, total, onBack, onNext }: { round: WingRound; fresh: boolean; kinds: number; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [mine, setMine] = useState<Mark[]>(() => round.marks.map(() => 0));
  const [off, setOff] = useState<number[]>([]); // 방금 확인했을 때 다른 칸 (누르면 그 칸의 테두리를 지운다)
  const [said, setSaid] = useState(false); // 확인한 뒤 아직 고치지 않음: 연달아 두 번 눌러도 한 번 틀린 것
  const [tries, setTries] = useState(0);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const side = round.way === 'side';

  const tap = (i: number) => {
    if (done) return;
    play.place();
    setMine(mine.map((m, k) => (k === i ? nextMark(m, kinds) : m)));
    setOff(off.filter((k) => k !== i));
    setSaid(false);
  };
  // 힌트: 한 칸을 맞게 채워 준다
  const hint = () => {
    const want = mirrored(round);
    const at = want.findIndex((m, i) => m > 0 && mine[i] !== m);
    setHinted(true);
    if (at >= 0) setMine(mine.map((m, k) => (k === at ? want[at] : m)));
  };
  const check = () => {
    const wrong = wrongCells(round, mine);
    if (wrong.length === 0) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setTries(tries + 1);
    // 두 번 틀리면 같이 채운다
    if (tries >= 1) {
      setMine(mirrored(round));
      setOff([]);
      setDone('together');
      return;
    }
    setOff(wrong);
    setSaid(true);
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const ask = t(side ? 'butterfly.ask' : 'butterfly.askWater');
  const text = done ? `${prefix} ${t(side ? 'butterfly.exact' : 'butterfly.exactWater')}` : off.length > 0 ? t('butterfly.look') : hinted && tries === 0 ? t('butterfly.hint') : ask;
  const say = done ? [prefix] : off.length > 0 ? [t('math.tryAgain')] : [];
  const label = (i: number) => t('butterfly.a11y.cell', { row: num(Math.floor(i / round.cols) + 1), col: num((i % round.cols) + 1), mark: t(`butterfly.a11y.m${mine[i]}`) });

  return (
    <AppShell background={FOREST} fit>
      <ScreenHeader title={t('butterfly.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-butterfly-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={hint} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said ? tries : 0)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : tries > 0 ? 'cheer' : 'thinking'} text={text} asked={(hinted || fresh) && tries === 0} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section
          data-wing-board={JSON.stringify(round)}
          data-wing-state={done ?? 'open'}
          className="flex min-h-[210px] flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-1.5 [grid-area:field] [@media(max-height:500px)]:!min-h-0"
        >
          <div role="group" aria-label={t(side ? 'butterfly.a11y.wings' : 'butterfly.a11y.water')} className={`h-full max-h-[340px] w-full ${side ? 'max-w-[340px]' : 'max-w-[360px]'} ${done === 'found' ? 'animate-hop' : ''}`}>
            <Wings round={round} mine={mine} off={off} onTap={done ? undefined : tap} label={label} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <BigButton size="lg" variant="apricot" className="w-full [@media(max-height:600px)]:!min-h-[56px] [@media(max-height:600px)]:!py-1" data-wing-check="" disabled={said || mine.every((m) => m === 0)} onClick={check}>
              {t('butterfly.check')}
            </BigButton>
          )}
        </div>
      </div>
    </AppShell>
  );
}
