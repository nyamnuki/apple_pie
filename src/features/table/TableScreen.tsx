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
import { ROUNDS, TABLE_KEY, answer, nextStage, pieceId, readStage, roundValue, same, tableRounds, writeStage, type Color, type Piece, type Shape, type TableRound } from './table';

// 그림 표 채우기 (table.ts). 도토리 마을 놀이 목록 아래에서 연다.

const VILLAGE = 'bg-gradient-to-b from-sun/40 via-cream to-apricot/60';
type T = ReturnType<typeof useI18n>['t'];
const name = (t: T, p: Piece) => t('table.a11y.piece', { color: t(`table.color.${p.color}`), shape: t(`table.shape.${p.shape}`) });

export default function TableScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('table', TABLE_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<TableRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<TableRound>('table', stage, () => tableRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(tableRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('table', next, next >= stage ? missed.current : []);
    noteBonus('table');
    noteBonusScore('table', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <TableExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={VILLAGE} fit part="end">
        <ScreenHeader title={t('table.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('table.done')}${result.up ? ` ${t('table.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 찾은 그림 다섯 개 */}
          <ul data-table-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={name(t, answer(r))} className="h-20 w-20 rounded-2xl border-2 border-bark/15 bg-cream p-2">
                <PieceArt piece={answer(r)} />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="table">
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

  return <Filling key={`${game}-${index}`} round={rounds[index]} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 색만으로 구별하지 않게 색마다 안에 다른 그림: 빨강은 그대로, 파랑은 점, 초록은 줄
const FILL: Record<Color, string> = { red: '#E0796B', blue: '#8FC1E8', green: '#A9C48A' };
const PATH: Record<Shape, string> = {
  circle: 'M20 5 A15 15 0 1 1 19.99 5 Z',
  triangle: 'M20 5 L36 34 L4 34 Z',
  square: 'M6 6 H34 V34 H6 Z',
  star: 'M20 3.5 L25 14.5 L37 16 L28 24.2 L30.4 36 L20 30 L9.6 36 L12 24.2 L3 16 L15 14.5 Z',
};
function Inside({ color }: { color: Color }) {
  if (color === 'red') return null;
  if (color === 'blue')
    return (
      <g fill="#2F6796" stroke="none">
        <circle cx="20" cy="16.5" r="2.1" />
        <circle cx="16" cy="23.5" r="2.1" />
        <circle cx="24" cy="23.5" r="2.1" />
      </g>
    );
  return <path d="M16 19 H24 M15 24.5 H25" stroke="#4E6B35" strokeWidth="2.6" strokeLinecap="round" />;
}
// 도형 하나. 색을 안 주면 위쪽 표시(모양만), 모양을 안 주면 옆쪽 표시(색만)
function PieceArt({ piece }: { piece: Partial<Piece> }) {
  const { shape, color } = piece;
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round">
      {shape ? <path d={PATH[shape]} fill={color ? FILL[color] : 'none'} strokeDasharray={color ? undefined : '3.5 3'} /> : <path d="M20 6 C26 13 32 19 32 25 A12 11 0 0 1 8 25 C8 19 14 13 20 6 Z" fill={color ? FILL[color] : 'none'} />}
      {color && <Inside color={color} />}
    </svg>
  );
}

// 표. 빈칸에는 물음표, 다 하면 답
function Board({ round, filled, guide, label }: { round: TableRound; filled: boolean; guide: boolean; label?: string }) {
  const [by, bx] = round.blank;
  const cols = round.cells[0].length;
  const lines = round.cells.length + (round.heads ? 1 : 0);
  // 힌트: 빈칸과 같은 줄, 같은 칸을 밝힌다
  const lit = (y: number, x: number) => guide && (y === by || x === bx);
  return (
    <div role={label ? 'img' : undefined} aria-label={label} className="grid h-full w-full gap-1" style={{ gridTemplateColumns: `repeat(${cols + (round.heads ? 1 : 0)}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${lines}, minmax(0, 1fr))` }}>
      {round.heads && <span />}
      {round.heads &&
        round.cells[0].map((p, x) => (
          <span key={p.shape} className={`min-h-0 rounded-xl p-1 ${lit(-1, x) ? 'bg-sun' : 'bg-bark/10'}`}>
            <PieceArt piece={{ shape: p.shape }} />
          </span>
        ))}
      {round.cells.map((line, y) => [
        round.heads && (
          <span key={`h${y}`} className={`min-h-0 rounded-xl p-1 ${lit(y, -1) ? 'bg-sun' : 'bg-bark/10'}`}>
            <PieceArt piece={{ color: line[0].color }} />
          </span>
        ),
        ...line.map((p, x) => {
          const blank = y === by && x === bx;
          return (
            <span key={`${y}${x}`} data-table-blank={blank ? (filled ? 'filled' : 'open') : undefined} data-table-lit={!blank && lit(y, x) ? '' : undefined} className={`flex min-h-0 items-center justify-center rounded-xl border-2 p-1 ${blank ? `border-bark ${filled ? 'bg-sage/50' : 'border-dashed bg-cream'}` : `border-bark/15 ${lit(y, x) ? 'bg-sun/70' : 'bg-cream'}`}`}>
              {blank && !filled ? <span className="text-2xl font-bold leading-none">?</span> : <PieceArt piece={p} />}
            </span>
          );
        }),
      ])}
    </div>
  );
}

// 보기: 위의 모양과 옆의 색을 보고 빈칸에 맞는 그림을 고른다
const SHOWN: TableRound = {
  way: 'grid',
  heads: true,
  cells: [
    [
      { shape: 'circle', color: 'red' },
      { shape: 'square', color: 'red' },
    ],
    [
      { shape: 'circle', color: 'blue' },
      { shape: 'square', color: 'blue' },
    ],
  ],
  blank: [1, 1],
  picks: [
    { shape: 'circle', color: 'blue' },
    { shape: 'square', color: 'blue' },
    { shape: 'square', color: 'red' },
  ],
};
const SHOWN_TIMES = [1500, 1700, 2600]; // 표 보기, 줄과 칸 밝히기, 고르기
function TableExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  return (
    <Example title={t('table.title')} text={t('table.example')} label={t('table.example')} background={VILLAGE} onBack={onBack} onStart={onStart}>
      <div className="min-h-0 w-full max-w-[250px] flex-1">
        <Board round={SHOWN} filled={scene === 2} guide={scene > 0} />
      </div>
      <div data-example-filled={scene === 2 ? '' : undefined} className="mt-2 flex shrink-0 justify-center gap-2">
        {SHOWN.picks.map((p) => (
          <span key={pieceId(p)} className={`h-12 w-12 rounded-2xl border-4 bg-cream p-0.5 ${scene === 2 && same(p, answer(SHOWN)) ? 'border-moss' : 'border-transparent'}`}>
            <PieceArt piece={p} />
          </span>
        ))}
      </div>
    </Example>
  );
}

function Filling({ round, index, total, onBack, onNext }: { round: TableRound; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<string[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const right = answer(round);
  const helped = hinted || wrong.length > 0;

  const pick = (p: Piece) => {
    if (done || wrong.includes(pieceId(p))) return;
    if (same(p, right)) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, pieceId(p)];
    setWrong(tried);
    if (tried.length >= 2) setDone('together'); // 두 번 틀리면 같이 찾는다
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const once = round.way === 'once';
  const rule = t(once ? 'table.exactOnce' : 'table.exact');
  const text = done ? `${prefix} ${rule}` : helped ? t(once ? 'table.hintOnce' : 'table.hint') : t('table.ask');
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : [];
  const label = round.cells.map((line, y) => t('table.a11y.line', { n: num(y + 1), list: line.map((p, x) => (y === round.blank[0] && x === round.blank[1] && !done ? t('table.a11y.blank') : name(t, p))).join(', ') })).join(' ');

  return (
    <AppShell background={VILLAGE} fit>
      <ScreenHeader title={t('table.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-table-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || index === 0} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section data-table-board={JSON.stringify(round)} data-table-state={done ?? 'open'} className="flex min-h-[180px] flex-1 flex-col items-center gap-2 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-sun/40 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <div className={`h-full max-h-[330px] w-full max-w-[330px] ${done === 'found' ? 'animate-hop' : ''}`}>
              <Board round={round} filled={done !== null} guide={helped && !done} label={label} />
            </div>
          </div>
          {!done && (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid w-full max-w-[380px] shrink-0 grid-cols-4 gap-2">
              {round.picks.map((p) => {
                const off = wrong.includes(pieceId(p));
                return (
                  <button key={pieceId(p)} type="button" data-table-pick={pieceId(p)} aria-label={name(t, p)} disabled={off} onClick={() => pick(p)} className={`h-[min(72px,14vh)] min-h-[52px] min-w-0 rounded-2xl border-2 border-bark/25 bg-cream p-1.5 ${off ? TRIED : ''}`}>
                    {off && <TriedMark picture />}
                    <PieceArt piece={p} />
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
