import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { Check } from '../../components/icons';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { BOARDS, TEN, askHint, boardDone, boxHidden, cardDots, freshBoard, hintCard, nextStage, readStage, tapCard, tenBoards, unitOf, writeStage, type TenCard } from './tenPairs';

// 짝 찾아 10 만들기 (tenPairs.ts). 햇살 들판 놀이 목록 아래에서 연다 (수업 '10 만들기'가 있는 마을).
// 위: 10칸 상자와 식(7 + ? = 10), 아래: 수 카드. 카드 두 장을 차례로 누른다.

export default function TenPairsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 3판
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const boards = useMemo(() => tenBoards(stage), [stage, game]);
  const [index, setIndex] = useState(0);
  const misses = useRef(0);
  const [result, setResult] = useState<{ up: boolean; next: number } | null>(null);

  const finishBoard = (missed: number) => {
    misses.current += missed;
    if (index + 1 < BOARDS) {
      setIndex(index + 1);
      return;
    }
    const next = nextStage(stage, misses.current);
    writeStage(next);
    noteBonus('tenPairs');
    setResult({ up: next > stage, next });
  };

  if (result) {
    const unit = unitOf(stage);
    const doneLine = t(unit > 1 ? 'tenPairs.done100' : 'tenPairs.done');
    return (
      <AppShell background="bg-gradient-to-b from-apricot/60 via-cream to-wheat" fit>
        <ScreenHeader title={t('tenPairs.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${doneLine}${result.up ? ` ${t('tenPairs.moreNext')}` : ''}`} say={unit > 1 ? [t('math.completeTitle')] : [doneLine, ...(result.up ? [t('tenPairs.moreNext')] : [])]} tapReads={unit > 1} />
          {/* 오늘 만난 다섯 짝을 한눈에 */}
          <ul className="my-4 grid gap-x-8 gap-y-2 self-center [@media(max-height:500px)]:grid-cols-2" data-ten-summary="">
            {[1, 2, 3, 4, 5].map((b) => (
              <li key={b} className="flex items-center gap-3">
                <svg viewBox="0 0 250 104" width="88" height="37" aria-hidden="true">
                  <Box a={TEN - b} b={b} unit={unit} />
                </svg>
                <span className="text-2xl font-bold">{`${(TEN - b) * unit} + ${b * unit} = ${TEN * unit}`}</span>
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="tenPairs">
          <BigButton
            size="lg"
            variant="apricot"
            onClick={() => {
              // 새 3판은 방금 정한 다음 단계로
              misses.current = 0;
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

  return <Board key={`${game}-${index}`} board={boards[index]} stage={stage} index={index} onBack={onBack} onNext={finishBoard} />;
}

// 카드 색을 돌려 가며 (수마다 정해진 색이 아니라 자리마다: 색으로 짝을 맞히지 않게)
const TONES = ['bg-sun', 'bg-sky', 'bg-petal', 'bg-lavender', 'bg-coral', 'bg-apricot'] as const;

function Board({ board, stage, index, onBack, onNext }: { board: TenCard[]; stage: number; index: number; onBack: () => void; onNext: (misses: number) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [state, setState] = useState(freshBoard);
  const done = boardDone(state, board);
  const hint = hintCard(state, board);
  const first = state.first === null ? null : board.find((c) => c.id === state.first)!.n;
  const { result } = state;

  const tap = (id: number) => {
    const next = tapCard(state, board, id);
    if (next === state) return;
    setState(next);
    if (next.matched.length > state.matched.length) play.correct();
    else if (next.misses > state.misses) play.tryAgain();
  };

  // 단계 2: 처음에는 상자를 가리고 머릿속으로. 한 번 틀리면 상자가 도와준다
  const covered = boxHidden(stage) && first !== null && !result;
  // 단계 3: 점 하나가 10. 100을 말하는 안내는 문장마다 녹음을 찾아 읽는다
  const unit = unitOf(stage);
  const tens = unit > 1;
  const askKey = tens ? 'tenPairs.empty100' : boxHidden(stage) ? 'tenPairs.think' : 'tenPairs.empty';
  const manyKey = tens ? 'tenPairs.many100' : 'tenPairs.many';
  const introKey = tens ? 'tenPairs.intro100' : 'tenPairs.intro';
  const lines =
    hint !== null
      ? [...(result ? [t(result.kind === 'few' ? 'tenPairs.few' : manyKey)] : []), t('tenPairs.star')]
      : result && result.kind !== 'ten'
        ? [t(result.kind === 'few' ? 'tenPairs.few' : manyKey)]
        : result
          ? [t('math.rightPrefix'), ...(done ? [t('tenPairs.boardDone')] : [t('tenPairs.nextPair')])]
          : first !== null
            ? [t(askKey)]
            : [t(index === 0 ? introKey : 'tenPairs.pick')];
  const quiet = tens && lines.some((line) => [askKey, manyKey, introKey].some((key) => t(key as typeof askKey) === line));

  // 상자에 담을 두 수와 식
  const a = result?.a ?? first ?? 0;
  const b = result?.b ?? 0;
  const sum = a + b;
  const num = (n: number) => formatNumber(n * unit);
  const equation = result ? `${num(a)} + ${num(b)} = ${num(sum)}` : first !== null ? `${num(a)} + ? = ${num(TEN)}` : `? + ? = ${num(TEN)}`;
  const boxLabel = covered ? t('tenPairs.a11y.covered') : result ? t(tens ? 'tenPairs.a11y.both100' : 'tenPairs.a11y.both', { a: num(a), b: num(b), n: num(sum) }) : t(tens ? 'tenPairs.a11y.box100' : 'tenPairs.a11y.box', { a: formatNumber(a), b: formatNumber(TEN - a) });

  return (
    <AppShell background="bg-gradient-to-b from-apricot/60 via-cream to-wheat" fit>
      <ScreenHeader title={t('tenPairs.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:360px)]:!gap-y-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-ten-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(BOARDS) })}
          </p>
          {/* 카드를 고르기 전과 고른 뒤에 저마다 청할 수 있다. 별이 있는 동안은 숨긴다 */}
          {!done && hint === null && <HintButton slim onHint={() => setState(askHint(state, board))} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={result?.kind === 'ten' ? { kind: 'right', n: state.matched.length } : answerMark(null, result ? state.misses : 0)} dense waiting={!done} inPlay compact speaker="lulu" expression={result?.kind === 'ten' ? 'happy' : state.tries > 0 ? 'cheer' : 'thinking'} text={lines.join(' ')} say={quiet ? [] : lines} tapReads={quiet} asked={quiet} soon={[...(tens ? [] : [t(askKey), t('tenPairs.many')]), t('math.rightPrefix'), t('tenPairs.nextPair'), t('tenPairs.few'), t('tenPairs.star'), t('tenPairs.boardDone'), t('tenPairs.pick')]} />
        </div>
        <section className="flex min-h-[130px] flex-1 flex-col items-center justify-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-3 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="img" aria-label={boxLabel} data-ten-box={covered ? 'covered' : `${a}+${b}`} className="flex min-h-0 w-full flex-1 items-center justify-center">
            <svg viewBox={sum > TEN ? '0 0 250 150' : '0 0 250 104'} className="h-full max-h-[190px] w-full max-w-[340px]" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <Box a={covered ? 0 : a} b={b} covered={covered} unit={unit} />
            </svg>
          </div>
          <p data-ten-equation="" className="shrink-0 text-[min(1.875rem,8vw)] font-bold leading-tight [@media(max-height:700px)]:text-[min(1.5rem,7.5vw)]">
            {equation}
          </p>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(state.misses)}>
              {index + 1 >= BOARDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t('tenPairs.a11y.cards')} className={`grid gap-2 [@media(max-height:360px)]:gap-1.5 ${board.length === 6 ? 'grid-cols-3' : 'grid-cols-4'}`}>
              {board.map((card, i) => (
                <Card key={card.id} n={card.n} unit={unit} tone={TONES[i % TONES.length]} dots={cardDots(stage)} selected={state.first === card.id} matched={state.matched.includes(card.id)} star={hint === card.id} onTap={() => tap(card.id)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Card({ n, unit, tone, dots, selected, matched, star, onTap }: { n: number; unit: number; tone: string; dots: boolean; selected: boolean; matched: boolean; star: boolean; onTap: () => void }) {
  const { t, formatNumber } = useI18n();
  const num = formatNumber(n * unit);
  const label = matched ? t('tenPairs.a11y.found', { n: num }) : star ? t('tenPairs.a11y.star', { n: num }) : num;
  // 찾은 카드는 자리를 지킨 채 점선과 체크로 (자리가 움직이면 남은 카드를 다시 찾아야 한다)
  const look = matched ? 'border-dashed border-bark/40 bg-cream/60' : selected ? `border-wood ${tone} -translate-y-1 shadow-pop ring-4 ring-wood/50` : star ? `border-bark ${tone} shadow-pop ring-4 ring-[#E0A93B]` : `border-bark/15 ${tone} shadow-pop active:translate-y-1`;
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={matched}
      aria-pressed={matched ? undefined : selected}
      aria-label={label}
      data-ten-card={n}
      data-ten-star={star ? '' : undefined}
      className={`relative flex min-h-[72px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-[3px] px-1 py-1 text-bark transition-transform [@media(max-height:500px)]:min-h-[56px] [@media(max-height:360px)]:!min-h-[48px] ${look}`}
    >
      <span aria-hidden="true" className="text-3xl font-bold leading-none">
        {num}
      </span>
      {dots && !matched && (
        <svg viewBox="0 0 250 104" width="60" height="25" aria-hidden="true" className="max-w-full [@media(max-height:500px)]:hidden">
          <Box a={n} b={0} />
        </svg>
      )}
      {matched && <Check size={20} strokeWidth={3} aria-hidden />}
      {star && (
        <svg viewBox="0 0 20 20" width="24" height="24" aria-hidden="true" className="absolute right-0.5 top-0.5">
          <path d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

const EDGE = '#8C6B52';

// 10칸 상자 (5칸씩 두 줄). unit 이 10이면 점 하나가 10이다. 첫 수는 둥근 점, 둘째 수는 네모 점 (색만으로 나누지 않게).
// 10을 넘는 것은 상자 밖 아래에 놓아 '넘친 만큼'이 보인다. 빈칸은 점선 동그라미
function Box({ a, b, covered = false, unit = 1 }: { a: number; b: number; covered?: boolean; unit?: number }) {
  // 점 하나가 10일 때는 점마다 10을 적는다
  const ten = (x: number, y: number) =>
    unit > 1 && (
      <text x={x} y={y + 6} textAnchor="middle" fontSize="17" fontWeight="700" fill="#3B2F27">
        {unit}
      </text>
    );
  const over = Math.max(0, a + b - TEN);
  return (
    <>
      <rect x="2" y="2" width="246" height="100" rx="10" fill="#FBF1DF" stroke={EDGE} strokeWidth="4" />
      {covered ? (
        <text x="125" y="70" textAnchor="middle" fontSize="54" fontWeight="700" fill="#59483C">
          ?
        </text>
      ) : (
        <>
          <line x1="2" y1="52" x2="248" y2="52" stroke={EDGE} strokeOpacity="0.5" strokeWidth="2.5" />
          {[1, 2, 3, 4].map((i) => (
            <line key={i} x1={2 + i * 49.2} y1="2" x2={2 + i * 49.2} y2="102" stroke={EDGE} strokeOpacity="0.5" strokeWidth="2.5" />
          ))}
          {Array.from({ length: TEN }, (_, i) => {
            const x = 26.6 + (i % 5) * 49.2;
            const y = i < 5 ? 27 : 77;
            if (i < a)
              return (
                <g key={i}>
                  <circle data-ten-dot="a" cx={x} cy={y} r="16" fill="#E0796B" stroke={EDGE} strokeWidth="2.5" />
                  {ten(x, y)}
                </g>
              );
            if (i < a + b)
              return (
                <g key={i}>
                  <rect data-ten-dot="b" x={x - 14} y={y - 14} width="28" height="28" rx="5" fill="#8FBBD9" stroke={EDGE} strokeWidth="2.5" />
                  {ten(x, y)}
                </g>
              );
            return a > 0 ? <circle key={i} data-ten-dot="empty" cx={x} cy={y} r="14" fill="none" stroke={EDGE} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="4 4" /> : null;
          })}
          {Array.from({ length: over }, (_, i) => (
            <g key={`o${i}`}>
              <rect data-ten-dot="over" x={125 - over * 15 + i * 30 + 1} y="114" width="28" height="28" rx="5" fill="#8FBBD9" stroke={EDGE} strokeWidth="2.5" />
              {ten(125 - over * 15 + i * 30 + 15, 128)}
            </g>
          ))}
        </>
      )}
    </>
  );
}
