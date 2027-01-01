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
import { PIE_KEY, ROUNDS, pieRounds, nextStage, parts, readStage, roundValue, writeStage, type Pie, type PieRound } from './pie';

// 파이 똑같이 나누기 (pie.ts). 무지개 호수 놀이 목록 아래에서 연다.

const LAKE = 'bg-gradient-to-b from-petal/50 via-cream to-sky/50';

export default function PieScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('pie', PIE_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<PieRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<PieRound>('pie', stage, () => pieRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(pieRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('pie', next, next >= stage ? missed.current : []);
    noteBonus('pie');
    noteBonusScore('pie', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <PieExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={LAKE} fit part="end">
        <ScreenHeader title={t('pie.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('pie.done')}${result.up ? ` ${t('pie.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 찾은 파이 다섯 개 */}
          <ul data-pie-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={t('pie.a11y.pick', { n: num(i + 1) })} className="h-20 w-20 rounded-2xl border-2 border-bark/15 bg-cream p-2">
                <PieArt pie={r.picks[r.right]} />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="pie">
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

  return <Choosing key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => r.ask)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 파이 그림. apart: 조각을 조금씩 벌려 크기를 견주게, line: 가운데를 지나는 줄 (반인지 보게)
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [30 + Math.cos(a) * r, 30 + Math.sin(a) * r] as const;
};
const xy = (p: readonly [number, number]) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
const R = 23;
function PieArt({ pie, apart = false, line = false }: { pie: Pie; apart?: boolean; line?: boolean }) {
  const sizes = parts(pie);
  const sum = sizes.reduce((n, x) => n + x, 0);
  let from = 0;
  const pieces = sizes.map((size, i) => {
    const a = from / sum;
    from += size;
    const b = from / sum;
    const mid = (a + b) / 2;
    const here = i < pie.left; // 남은 조각
    // 조각의 모양, 딸기 자리, 벌릴 방향
    let d: string;
    let berry: readonly [number, number];
    let move: readonly [number, number];
    if (pie.round) {
      const deg = (t: number) => pie.turn + t * 360;
      d = `M30 30 L${xy(at(deg(a), R))} A${R} ${R} 0 ${b - a > 0.5 ? 1 : 0} 1 ${xy(at(deg(b), R))} Z`;
      berry = at(deg(mid), 15);
      const out = at(deg(mid), apart ? 3.5 : 0);
      move = [out[0] - 30, out[1] - 30];
    } else {
      const x = 8 + a * 44;
      const w = (b - a) * 44;
      const slide = apart ? (i - (sizes.length - 1) / 2) * 3 : 0;
      const wide = pie.turn === 90;
      d = wide ? `M8 ${x} H52 V${x + w} H8 Z` : `M${x} 8 H${x + w} V52 H${x} Z`;
      berry = wide ? [30, x + w / 2] : [x + w / 2, 30];
      move = wide ? [0, slide] : [slide, 0];
    }
    return (
      <g key={i} transform={`translate(${move[0].toFixed(2)} ${move[1].toFixed(2)})`}>
        <path d={d} fill={here ? '#F7D9A8' : '#FFFDF6'} strokeDasharray={here ? undefined : '2.5 2.5'} strokeOpacity={here ? 1 : 0.55} />
        {here && <circle cx={berry[0]} cy={berry[1]} r="2.6" fill="#D9604F" strokeWidth="1" />}
      </g>
    );
  });
  // 남은 조각이 시작하는 곳에서 가운데를 지나 맞은편까지
  const ends = pie.round ? [at(pie.turn, 28), at(pie.turn + 180, 28)] : pie.turn === 90 ? ([[3, 30], [57, 30]] as const) : ([[30, 3], [30, 57]] as const);
  return (
    <svg viewBox="0 0 60 60" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" stroke="#6B5444" strokeWidth="1.6" strokeLinejoin="round">
      {pieces}
      {line && <path d={`M${xy(ends[0])} L${xy(ends[1])}`} stroke="#2F6796" strokeWidth="2.4" strokeLinecap="round" />}
    </svg>
  );
}

// 보기: 두 조각의 크기를 견주어 똑같은 것을 고른다
const SHOWN: Pie[] = [
  { round: true, turn: 45, cut: '1,3', left: 2 },
  { round: true, turn: 0, cut: '1,1', left: 2 },
  { round: true, turn: 90, cut: '3,7', left: 2 },
];
const SHOWN_TIMES = [1500, 1900, 2600]; // 파이 보기, 조각 벌리기, 고르기
function PieExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  return (
    <Example title={t('pie.title')} text={t('pie.example')} label={t('pie.example')} background={LAKE} onBack={onBack} onStart={onStart}>
      <div data-example-even={scene === 2 ? '' : undefined} className="flex min-h-0 w-full max-w-[380px] flex-1 items-center justify-center gap-2">
        {SHOWN.map((c) => (
          <span key={c.cut} className={`h-full max-h-[110px] min-w-0 flex-1 rounded-2xl border-4 bg-cream p-1 ${scene === 2 && c.cut === '1,1' ? 'border-moss' : 'border-transparent'}`}>
            <PieArt pie={c} apart={scene > 0} />
          </span>
        ))}
      </div>
    </Example>
  );
}

function Choosing({ round, fresh, index, total, onBack, onNext }: { round: PieRound; fresh: boolean; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const helped = hinted || wrong.length > 0;
  const half = round.ask === 'half';

  const pick = (i: number) => {
    if (done || wrong.includes(i)) return;
    if (i === round.right) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, i];
    setWrong(tried);
    if (tried.length >= 2) setDone('together'); // 두 번 틀리면 같이 찾는다
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${t(`pie.exact.${round.ask}`)}` : helped ? t(half ? 'pie.hintHalf' : 'pie.hint') : t(`pie.ask.${round.ask}`);
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : [];
  const open = helped || done !== null; // 조각을 벌리거나 줄을 그어 견주는 때

  return (
    <AppShell background={LAKE} fit>
      <ScreenHeader title={t('pie.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-pie-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || fresh} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section data-pie-board={JSON.stringify(round)} data-pie-state={done ?? 'open'} data-pie-hinted={open ? '' : undefined} className="flex min-h-[180px] flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-petal/30 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid h-full max-h-[400px] w-full max-w-[400px] grid-cols-2 grid-rows-2 gap-2">
            {round.picks.map((c, i) => {
              const off = wrong.includes(i);
              const here = done !== null && i === round.right;
              return (
                <button key={i} type="button" data-pie-pick={i} aria-label={t('pie.a11y.pick', { n: num(i + 1) })} disabled={off || done !== null} onClick={() => pick(i)} className={`min-h-0 min-w-0 rounded-3xl border-4 bg-cream p-1 ${here ? `border-moss ${done === 'found' ? 'animate-hop' : ''}` : `border-bark/20 ${off ? TRIED : done ? 'opacity-40' : ''}`}`}>
                  {off && <TriedMark picture />}
                  <PieArt pie={c} apart={open && !half} line={open && half} />
                </button>
              );
            })}
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done && (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && !helped)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          )}
        </div>
      </div>
    </AppShell>
  );
}
