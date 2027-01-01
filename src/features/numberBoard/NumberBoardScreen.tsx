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
import { noteBonusScore } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { COLS, ROUNDS, boardRounds, neighbours, nextStage, readStage, writeStage, type BoardRound } from './numberBoard';

// 숫자판 빈칸 (numberBoard.ts). 바람 언덕 놀이 목록 아래에서 연다.

const HILL = 'bg-gradient-to-b from-petal/60 via-cream to-wheat';

export default function NumberBoardScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const { mathLevel } = useSound();
  const [stage, setStage] = useState(() => readStage(mathLevel));
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<BoardRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<BoardRound>('numberBoard', stage, () => boardRounds(stage, mathLevel)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(boardRounds(stage, mathLevel), back.current, (r) => r.cells[r.target]), [stage, game]);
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
    const next = nextStage(stage, firstTries.current, mathLevel);
    writeStage(next);
    rememberMissed('numberBoard', next, next >= stage ? missed.current : []);
    noteBonus('numberBoard');
    noteBonusScore('numberBoard', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (result) {
    return (
      <AppShell background={HILL} fit part="end">
        <ScreenHeader title={t('numberBoard.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="momo" expression="happy" bounce="cheer" text={`${t('numberBoard.done')}${result.up ? ` ${t('numberBoard.moreNext')}` : ''}`} say={[t('numberBoard.done'), ...(result.up ? [t('numberBoard.moreNext')] : [])]} />
          {/* 오늘 찾은 수 다섯 개 */}
          <ul className="my-6 flex flex-wrap justify-center gap-2" data-board-summary="">
            {rounds.map((r) => (
              <li key={r.cells[r.target]} className="flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-bark/30 bg-sun text-2xl font-bold">
                {r.cells[r.target]}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="numberBoard">
          <BigButton
            size="lg"
            variant="petal"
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

  return <Round key={`${game}-${index}`} round={rounds[index]} index={index} onBack={onBack} onNext={finishRound} />;
}

function Round({ round, index, onBack, onNext }: { round: BoardRound; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false); // 틀리기 전에 스스로 본 힌트: 규칙을 말해 주고 옆과 위아래 수를 짚어 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const n = round.cells[round.target];

  const choose = (c: number) => {
    if (done || wrong.includes(c)) return;
    if (c === n) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setWrong([...wrong, c]);
    if (wrong.length >= 1) setDone('together');
  };

  const lines = done
    ? [t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix'), ...(index === 0 || done === 'together' ? [t('numberBoard.rule')] : [t('numberBoard.filled')])]
    : wrong.length > 0
      ? [t('numberBoard.hint')]
      : hinted
        ? [t('numberBoard.rule')]
        : [t(index === 0 ? 'numberBoard.intro' : 'numberBoard.ask')];

  // 틀렸거나 힌트를 본 뒤: 빈칸 바로 옆과 위아래 수에 굵은 테두리
  const { side, vertical } = neighbours(round.target);
  const lit = (wrong.length > 0 || hinted) && !done ? new Set([...side, ...vertical]) : new Set<number>();
  const spoken = Array.from({ length: round.cells.length / COLS }, (_, r) =>
    round.cells
      .slice(r * COLS, (r + 1) * COLS)
      .map((x, c) => {
        const i = r * COLS + c;
        return i === round.target && !done ? t('numberBoard.a11y.blank') : round.shown[i] || i === round.target ? formatNumber(x) : t('numberBoard.a11y.hidden');
      })
      .join(', '),
  ).join('. ');

  return (
    <AppShell background={HILL} fit>
      <ScreenHeader title={t('numberBoard.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-board-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(ROUNDS) })}
          </p>
          {!done && !hinted && wrong.length === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="momo" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={lines.join(' ')} say={lines} soon={[t('math.rightPrefix'), t('numberBoard.filled'), t('numberBoard.rule'), t('numberBoard.hint'), t('math.foundTogether'), t('numberBoard.ask')]} />
        </div>
        <section className="flex min-h-[176px] flex-1 [@media(max-height:700px)]:min-h-[150px] items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-3 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="img" aria-label={`${t('numberBoard.a11y.board')} ${spoken}`} data-board-grid={done ?? 'open'} className="grid h-full max-h-[250px] w-full max-w-[420px] grid-cols-5 grid-rows-3 gap-1">
            {round.cells.map((x, i) => {
              const blank = i === round.target;
              const visible = round.shown[i] || (blank && done !== null);
              // 줄마다 옅은 색을 번갈아 (열 묶음이 바뀌는 것이 보이게)
              const base = Math.floor(i / COLS) % 2 === 0 ? 'bg-petal/50' : 'bg-lavender/60';
              const look = blank ? (done ? 'animate-pop border-solid border-bark/60 bg-sun' : 'border-dashed border-wood bg-cream') : !visible ? 'border-dotted border-bark/20 bg-cream/40' : lit.has(i) ? `border-solid border-wood ${base}` : `border-solid border-transparent ${base}`;
              return (
                <span key={x} data-board-cell={visible ? x : ''} data-board-blank={blank ? '' : undefined} data-board-lit={lit.has(i) && visible ? '' : undefined} className={`flex min-h-0 min-w-0 items-center justify-center rounded-xl border-[3px] font-bold leading-none text-bark ${look}`} style={{ fontSize: 'clamp(17px, 6vmin, 28px)' }}>
                  {visible ? x : blank ? '?' : ''}
                </span>
              );
            })}
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && wrong.length === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-4 gap-2">
              {round.choices.map((c) => (
                <BigButton key={c} size="lg" variant="soft" className={`!px-1 !text-[min(1.875rem,8.5vw,32px)] ${wrong.includes(c) ? TRIED : ''}`} disabled={wrong.includes(c)} aria-label={formatNumber(c)} data-board-choice={c} onClick={() => choose(c)}>
                  {wrong.includes(c) && <TriedMark />}
                  {formatNumber(c)}
                </BigButton>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
