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
import Example, { useScenes } from '../bonus/Example';
import { PIECE_KEY, ROUNDS, nextStage, pieceRounds, readStage, roundValue, sameShape, size, turned, writeStage, type PieceRound, type Shape } from './piece';

// 빠진 조각 찾기 (piece.ts). 수정 동굴 놀이 목록 아래에서 연다.

const CAVE = 'bg-gradient-to-b from-lavender/55 via-cream to-sky/50';

export default function PieceScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('piece', PIECE_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<PieceRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<PieceRound>('piece', stage, () => pieceRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(pieceRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('piece', next, next >= stage ? missed.current : []);
    noteBonus('piece');
    noteBonusScore('piece', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <PieceExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={CAVE} fit part="end">
        <ScreenHeader title={t('piece.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('piece.done')}${result.up ? ` ${t('piece.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 찾은 조각 다섯 개 */}
          <ul data-piece-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={t('piece.a11y.piece', { n: num(i + 1) })} className="h-20 w-20 rounded-2xl border-2 border-bark/15 bg-cream p-2">
                <ShapeArt shape={r.hole} />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="piece">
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

  return <Fitting key={`${game}-${index}`} round={rounds[index]} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 수정 벽돌 한 칸 (한 변 20)
const TONES = ['#C9B6E4', '#B9D7F0', '#D9C8EE'];
function Brick({ x, y, fill, strong = false }: { x: number; y: number; fill: string; strong?: boolean }) {
  return (
    <g>
      <rect x={x * 20 + 0.8} y={y * 20 + 0.8} width="18.4" height="18.4" rx="3" fill={fill} stroke="#6B5444" strokeWidth={strong ? 2 : 1.2} />
      <path d={`M${x * 20 + 5} ${y * 20 + 9} L${x * 20 + 9} ${y * 20 + 5}`} stroke="#FFFDF6" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

// 조각 하나. 보기끼리 크기를 견줄 수 있게 늘 네 칸짜리 자리 가운데에 그린다
function ShapeArt({ shape }: { shape: Shape }) {
  const [w, h] = size(shape);
  return (
    <svg viewBox="-1 -1 82 82" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g transform={`translate(${(4 - w) * 10} ${(4 - h) * 10})`}>
        {shape.map(([x, y]) => (
          <Brick key={`${x}${y}`} x={x} y={y} fill="#F2C14E" strong />
        ))}
      </g>
    </svg>
  );
}

// 수정 벽. 빠진 곳은 어둡게, 다 하면 조각으로 채운다
function Wall({ round, filled, label }: { round: PieceRound; filled: boolean; label?: string }) {
  const { cols, rows, at, hole } = round;
  const gone = new Set(hole.map(([x, y]) => `${x + at[0]},${y + at[1]}`));
  return (
    <svg viewBox={`-3 -3 ${cols * 20 + 6} ${rows * 20 + 6}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <rect x="-2" y="-2" width={cols * 20 + 4} height={rows * 20 + 4} rx="5" fill="#5B4A68" stroke="#6B5444" strokeWidth="2" />
      {Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)] as const).map(([x, y]) => {
        const empty = gone.has(`${x},${y}`);
        // 빈 곳도 몇 칸인지 보이게 칸마다 금을 그어 둔다
        return empty && !filled ? <rect key={`${x}${y}`} x={x * 20 + 1.5} y={y * 20 + 1.5} width="17" height="17" rx="3" fill="none" stroke="#A493B5" strokeWidth="1" strokeDasharray="3 2.5" /> : <Brick key={`${x}${y}`} x={x} y={y} fill={empty ? '#F2C14E' : TONES[(x * 2 + y) % 3]} strong={empty} />;
      })}
    </svg>
  );
}

// 보기: 빠진 곳을 보고 꼭 맞는 조각을 고른다
const CORNER: Shape = [
  [0, 0],
  [0, 1],
  [1, 1],
];
const BAR: Shape = [
  [0, 0],
  [1, 0],
  [2, 0],
];
const SHOWN: PieceRound = { cols: 4, rows: 3, at: [1, 1], hole: CORNER, picks: [BAR, CORNER], right: 1 };
const SHOWN_TIMES = [1600, 1600, 2600]; // 벽 보기, 조각 고르기, 끼우기
function PieceExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  return (
    <Example title={t('piece.title')} text={t('piece.example')} label={t('piece.example')} background={CAVE} onBack={onBack} onStart={onStart}>
      <div className="min-h-0 w-full max-w-[260px] flex-1">
        <Wall round={SHOWN} filled={scene === 2} />
      </div>
      <div data-example-piece={scene === 2 ? 'in' : undefined} className="mt-2 flex shrink-0 justify-center gap-3">
        {SHOWN.picks.map((p, i) => (
          <span key={i} className={`h-14 w-14 rounded-2xl border-4 bg-cream p-0.5 ${scene > 0 && i === SHOWN.right ? 'border-moss' : 'border-transparent'}`}>
            <ShapeArt shape={p} />
          </span>
        ))}
      </div>
    </Example>
  );
}

function Fitting({ round, index, total, onBack, onNext }: { round: PieceRound; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const helped = hinted || wrong.length > 0;
  const turn = !sameShape(round.picks[round.right], round.hole); // 조각이 돌아가 있는 문제
  // 도움을 받으면 보기를 모두 돌려, 맞는 조각이 벽에 놓일 방향이 되게 한다
  const picks = turn && helped ? round.picks.map((p, i) => (i === round.right ? round.hole : turned(p))) : round.picks;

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

  const n = num(round.hole.length);
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${t(turn ? 'piece.exactTurn' : 'piece.exact')}` : helped ? t(turn ? 'piece.hintTurn' : 'piece.hint') : t(turn ? 'piece.askTurn' : 'piece.ask');
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : [];

  return (
    <AppShell background={CAVE} fit>
      <ScreenHeader title={t('piece.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-piece-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || index === 0} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section data-piece-board={round.right} data-piece-turn={turn ? (helped ? 'straight' : 'turned') : undefined} data-piece-state={done ?? 'open'} className="flex min-h-[180px] flex-1 flex-col items-center gap-2 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-lavender/45 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <div className={`h-full max-h-[320px] w-full max-w-[400px] ${done === 'found' ? 'animate-hop' : ''}`}>
              <Wall round={round} filled={done !== null} label={t(done ? 'piece.a11y.full' : 'piece.a11y.wall', { n })} />
            </div>
          </div>
          {!done && (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className={`grid w-full shrink-0 gap-2 ${picks.length > 3 ? 'max-w-[420px] grid-cols-4' : 'max-w-[330px] grid-cols-3'}`}>
              {picks.map((p, i) => {
                const off = wrong.includes(i);
                return (
                  <button key={i} type="button" data-piece-pick={i} aria-label={t('piece.a11y.piece', { n: num(i + 1) })} disabled={off} onClick={() => pick(i)} className={`h-[min(84px,15vh)] min-h-[56px] min-w-0 rounded-2xl border-2 border-bark/25 bg-cream p-1 ${off ? TRIED : ''}`}>
                    {off && <TriedMark picture />}
                    <ShapeArt shape={p} />
                  </button>
                );
              })}
            </div>
          )}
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
