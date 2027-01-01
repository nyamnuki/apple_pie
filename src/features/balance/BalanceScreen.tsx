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
import { ROUNDS, balanceRounds, nextStage, readStage, sum, tilt, writeStage, type BalanceRound } from './balance';

// 저울 맞추기 (balance.ts). 수정 동굴 놀이 목록 아래에서 연다.
// 아래 보기에서 수를 누르면 바로 오른쪽 접시에 올라가고, 저울이 기울거나 반듯해진다.

const CAVE = 'bg-gradient-to-b from-coral/45 via-cream to-wheat';

export default function BalanceScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<BalanceRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<BalanceRound>('balance', stage, () => balanceRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(balanceRounds(stage), back.current, (r) => r.answer), [stage, game]);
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
    rememberMissed('balance', next, next >= stage ? missed.current : []);
    noteBonus('balance');
    noteBonusScore('balance', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (result) {
    return (
      <AppShell background={CAVE} fit part="end">
        <ScreenHeader title={t('balance.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="doto" expression="happy" bounce="cheer" text={`${t('balance.done')}${result.up ? ` ${t('balance.moreNext')}` : ''}`} say={[t('balance.done'), ...(result.up ? [t('balance.moreNext')] : [])]} />
          {/* 오늘 맞춘 식 다섯 개 */}
          <ul className="my-4 grid gap-1 self-center text-2xl font-bold" data-balance-summary="">
            {rounds.map((r, i) => (
              <li key={i}>{`${r.left.join(' + ')} = ${r.known} + ${r.answer}`}</li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="balance">
          <BigButton
            size="lg"
            variant="coral"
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

function Round({ round, index, onBack, onNext }: { round: BalanceRound; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<number[]>([]);
  const [placed, setPlaced] = useState<number | null>(null); // 지금 빈 곳에 올라가 있는 수
  const [hinted, setHinted] = useState(false); // 틀리기 전에 스스로 본 힌트: = 의 뜻을 말해 주고 왼쪽을 더한 수를 보여 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  const choose = (c: number) => {
    if (done || wrong.includes(c)) return;
    if (c === round.answer) {
      setPlaced(c);
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, c];
    setWrong(tried);
    // 두 번 틀리면 맞는 수를 올려 보여 주며 같이 찾는다
    if (tried.length >= 2) {
      setPlaced(round.answer);
      setDone('together');
      return;
    }
    setPlaced(c);
  };

  const total = sum(round.left);
  const right = round.known + (placed ?? 0);
  const lines = done
    ? [t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix'), t('balance.same'), ...(index === 0 || done === 'together' ? [t('balance.meaning')] : [])]
    : placed !== null
      ? [t(right > total ? 'balance.heavy' : 'balance.light')]
      : hinted
        ? [t('balance.meaning')]
        : [t(index === 0 ? 'balance.intro' : 'balance.ask')];
  const num = formatNumber;
  const label = t('balance.a11y.scale', {
    a: `${round.left.map(num).join(' + ')}${hinted ? ` = ${num(total)}` : ''}`,
    b: `${num(round.known)}${placed !== null ? ` + ${num(placed)}` : ''}`,
    state: t(right === total ? 'balance.a11y.even' : right > total ? 'balance.a11y.right' : 'balance.a11y.left'),
  });

  return (
    <AppShell background={CAVE} fit>
      <ScreenHeader title={t('balance.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-balance-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !hinted && wrong.length === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="doto" expression={done ? 'happy' : placed !== null ? 'cheer' : 'thinking'} text={lines.join(' ')} say={lines} soon={[t('math.rightPrefix'), t('balance.same'), t('balance.heavy'), t('balance.light'), t('balance.meaning'), t('math.foundTogether'), t('balance.ask')]} />
        </div>
        <section className="flex min-h-[170px] flex-1 flex-col items-center justify-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-3 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="img" aria-label={label} data-balance-state={right === total ? 'even' : right > total ? 'right' : 'left'} data-balance-placed={placed ?? undefined} className="flex min-h-0 w-full flex-1 items-center justify-center">
            <Scale left={round.left} known={round.known} placed={placed} lean={tilt(total, right)} total={hinted ? total : null} />
          </div>
          <p data-balance-equation="" className="shrink-0 text-[min(1.875rem,8vw)] font-bold leading-tight [@media(max-height:700px)]:text-[min(1.5rem,7.5vw)]">
            {`${round.left.map(num).join(' + ')} = ${num(round.known)} + ${done ? num(round.answer) : '?'}`}
          </p>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && wrong.length === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-4 gap-2">
              {round.choices.map((c) => (
                <BigButton key={c} size="lg" variant="soft" className={`!px-1 !text-[min(1.875rem,8.5vw,32px)] ${wrong.includes(c) ? TRIED : ''}`} disabled={wrong.includes(c)} aria-label={num(c)} data-balance-choice={c} onClick={() => choose(c)}>
                  {wrong.includes(c) && <TriedMark />}
                  {num(c)}
                </BigButton>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const EDGE = '#8C6B52';
const ARM = 90; // 가운데에서 접시까지
const MOVE = { transition: 'transform 0.6s ease-in-out' } as const; // 움직임 줄이기면 index.css 가 멈춘다

// 저울: 막대가 기울고 접시는 늘 반듯하게 오르내린다
function Scale({ left, known, placed, lean, total }: { left: number[]; known: number; placed: number | null; lean: number; total: number | null }) {
  const angle = lean * 11; // 도
  const drop = Math.sin((angle * Math.PI) / 180) * ARM;
  return (
    <svg viewBox="0 0 320 186" className="h-full max-h-[260px] w-full max-w-[420px]" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path d="M154 40 H166 L170 168 H150 Z" fill="#B9855A" stroke={EDGE} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="112" y="166" width="96" height="14" rx="7" fill="#B9855A" stroke={EDGE} strokeWidth="2.5" />
      <g style={{ ...MOVE, transform: `rotate(${angle}deg)`, transformOrigin: '160px 34px' }}>
        <rect x="62" y="29" width="196" height="10" rx="5" fill="#E3B98C" stroke={EDGE} strokeWidth="2.5" />
      </g>
      <circle cx="160" cy="34" r="9" fill="#F2C84B" stroke={EDGE} strokeWidth="2.5" />
      <Pan x={160 - ARM} drop={-drop} blocks={left.map((n) => ({ n, fill: '#AAD2EA' }))} total={total} />
      <Pan x={160 + ARM} drop={drop} blocks={[{ n: known, fill: '#F5D0AD' }, placed === null ? null : { n: placed, fill: '#F8DD8A' }]} />
    </svg>
  );
}

// total: 힌트를 보면 접시 위에 모두 더한 수
function Pan({ x, drop, blocks, total = null }: { x: number; drop: number; blocks: ({ n: number; fill: string } | null)[]; total?: number | null }) {
  const width = blocks.length * 50 + (blocks.length - 1) * 12;
  const fit = blocks.length > 2 ? 0.72 : 1; // 세 수는 조금 작게 그려 접시 안에 놓는다
  return (
    <g style={{ ...MOVE, transform: `translate(${x}px, ${34 + drop}px)` }}>
      <path d="M0 2 L-58 104 M0 2 L58 104" stroke={EDGE} strokeWidth="2" fill="none" strokeOpacity="0.55" />
      <path d="M-64 104 H64 C58 118 36 122 0 122 C-36 122 -58 118 -64 104 Z" fill="#E3B98C" stroke={EDGE} strokeWidth="2.5" strokeLinejoin="round" />
      <g transform={fit === 1 ? undefined : `translate(0 102) scale(${fit}) translate(0 -102)`}>
        {blocks.map((b, i) => {
          const left = -width / 2 + i * 62;
          return (
            <g key={i} transform={`translate(${left} 0)`}>
              {i > 0 && (
                <text x="-6" y="86" textAnchor="middle" fontSize="17" fontWeight="700" fill="#59483C">
                  +
                </text>
              )}
              <Block block={b} />
            </g>
          );
        })}
      </g>
      {total !== null && (
        <g data-balance-total={total} className="animate-pop" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <rect x="-24" y="8" width="48" height="32" rx="16" fill="#FFF5DF" stroke={EDGE} strokeWidth="2.5" />
          <text x="0" y="32" textAnchor="middle" fontSize="23" fontWeight="700" fill="#59483C">
            {total}
          </text>
        </g>
      )}
    </g>
  );
}

// 추: 숫자와 그만큼의 점 (한 줄에 5개). 아직 안 올린 자리는 점선과 물음표
function Block({ block }: { block: { n: number; fill: string } | null }) {
  const rows = block ? Math.ceil(block.n / 5) : 1;
  const h = 32 + rows * 10;
  return (
    <g transform={`translate(0 ${102 - h})`} data-balance-block={block?.n ?? '?'}>
      <rect x="1" y="0" width="48" height={h} rx="8" fill={block ? block.fill : '#FFF5DF'} stroke={EDGE} strokeWidth="2.5" strokeDasharray={block ? undefined : '5 4'} />
      <text x="25" y="23" textAnchor="middle" fontSize="23" fontWeight="700" fill="#59483C">
        {block ? block.n : '?'}
      </text>
      {block &&
        Array.from({ length: block.n }, (_, i) => {
          const inRow = Math.min(5, block.n - Math.floor(i / 5) * 5);
          return <circle key={i} cx={25 + ((i % 5) - (inRow - 1) / 2) * 8.6} cy={33 + Math.floor(i / 5) * 10} r="3.4" fill="#E0796B" stroke={EDGE} strokeWidth="1" />;
        })}
    </g>
  );
}
