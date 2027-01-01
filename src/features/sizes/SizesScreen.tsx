import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { preloadNumbers, speakNumber } from '../../services/speech/speech';
import { useCanSpeak } from '../../services/speech/useCanSpeak';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { isNewAsk } from '../bonus/newAsk';
import Example, { useScenes } from '../bonus/Example';
import { LEFT, ROUNDS, SIZES_KEY, SPAN, nextStage, orderOf, readStage, roundValue, seesaws, sizeRounds, writeStage, type Item, type Kind, type SizeRound } from './sizes';

// 크기대로 차례차례 (sizes.ts). 달빛 숲 놀이 목록 아래에서 연다.
// 그림을 차례대로 누르면 1, 2, 3 이 붙고 하나, 둘, 셋 수를 읽는다 (수와 '맞아요!'는 이미 녹음된 말만)

const FOREST = 'bg-gradient-to-b from-lavender/55 via-cream to-wheat';

export default function SizesScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('sizes', SIZES_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<SizeRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<SizeRound>('sizes', stage, () => sizeRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(sizeRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('sizes', next, next >= stage ? missed.current : []);
    noteBonus('sizes');
    noteBonusScore('sizes', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <SizesExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={FOREST} fit part="end">
        <ScreenHeader title={t('sizes.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="momo" expression="happy" bounce="cheer" text={`${t('sizes.done')}${result.up ? ` ${t('sizes.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 차례대로 놓은 다섯 줄 */}
          <ul data-sizes-summary="" className="my-4 grid gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="flex h-20 items-center justify-around gap-2 rounded-2xl border-2 border-bark/15 bg-cream px-3 py-2">
                <span className="sr-only">{t(`sizes.${r.kind}${r.from === 'big' ? 'Big' : 'Small'}`)}</span>
                {orderOf(r).map((k) => (
                  <Picture key={k} kind={r.kind} item={r.items[k]} mark={k} helped={false} />
                ))}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="sizes">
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

  return <Ordering key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => `${r.kind} ${r.from}`)} index={index} onBack={onBack} onNext={finishRound} />;
}

// 보기: 긴 리본부터 차례로 1, 2, 3 이 붙는다
const SHOWN: SizeRound = {
  kind: 'length',
  from: 'big',
  items: [
    { size: 180, x: LEFT, y: 0 },
    { size: 272, x: LEFT, y: 0 },
    { size: 100, x: LEFT, y: 0 },
  ],
};
const SHOWN_TIMES = [1300, 1000, 1000, 2600];
function SizesExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const shown = useScenes(SHOWN_TIMES);
  const order = orderOf(SHOWN).slice(0, shown);
  return (
    <Example title={t('sizes.title')} text={t('sizes.example')} label={t('sizes.example')} background={FOREST} onBack={onBack} onStart={onStart}>
      <div className="flex min-h-0 w-full flex-1 flex-col gap-2">
        {SHOWN.items.map((item, i) => (
          <div key={i} className={`relative flex min-h-0 flex-1 rounded-2xl border-2 p-1 ${order.includes(i) ? 'border-wood bg-sun/50' : 'border-bark/20 bg-cream'}`}>
            <Picture kind="length" item={item} helped={false} />
            {order.includes(i) && <Badge n={order.indexOf(i) + 1} />}
          </div>
        ))}
      </div>
    </Example>
  );
}

function Ordering({ round, fresh, index, onBack, onNext }: { round: SizeRound; fresh: boolean; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play, voiceOn } = useSound();
  const speakable = useCanSpeak(locale);
  const order = useMemo(() => orderOf(round), [round]);
  const [picked, setPicked] = useState(0); // 차례대로 누른 수
  const [misses, setMisses] = useState(0);
  const [shaken, setShaken] = useState<{ i: number; time: number } | null>(null); // 방금 잘못 누른 그림
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const helped = hinted || misses > 0;
  const { kind, from } = round;

  useEffect(() => {
    if (speakable && voiceOn) preloadNumbers(1, 3, locale);
  }, [speakable, voiceOn, locale]);

  const press = (i: number) => {
    const at = order.indexOf(i);
    if (done || at < picked) return;
    if (at === picked) {
      setShaken(null);
      // 마지막 하나는 남은 것이라 같이 붙는다
      if (picked >= 1) {
        setPicked(3);
        play.correct();
        setDone('found');
        return;
      }
      setPicked(1);
      play.count(0);
      if (voiceOn && speakable) speakNumber(1, locale);
      return;
    }
    play.tryAgain();
    setMisses(misses + 1);
    setShaken({ i, time: Date.now() });
    // 두 번 틀리면 같이 놓는다
    if (misses >= 1) {
      setPicked(3);
      setDone('together');
    }
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const ask = t(`sizes.${kind}${from === 'big' ? 'Big' : 'Small'}`);
  const curvy = kind === 'length' && round.items.some((i) => i.y > 0);
  const wide = kind === 'water' && new Set(round.items.map((i) => i.x)).size > 1;
  const tilt = kind === 'weight' && round.items[0].y === 1; // 시소 두 개를 보고 견준다
  const hint = t(tilt ? 'sizes.hintSeesaw' : curvy ? 'sizes.hintCurvy' : wide ? 'sizes.hintWide' : `sizes.hint${kind}`);
  const text = done ? `${prefix} ${t('sizes.right')}` : helped ? (tilt ? hint : `${hint} ${ask}`) : ask; // 시소는 까닭이 두 문장이라 묻는 말은 되풀이하지 않는다

  return (
    <AppShell background={FOREST} fit>
      <ScreenHeader title={t('sizes.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-sizes-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !helped && <HintButton aside onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, shaken ? misses : 0)} waiting={!done} inPlay compact speaker="momo" expression={done ? 'happy' : misses > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || fresh} tapReads say={done ? [prefix] : misses > 0 ? [t('math.tryAgain')] : []} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section role="group" aria-label={ask} data-sizes-board={order.join('')} data-sizes-state={done ?? 'open'} data-sizes-kind={kind} className={`flex min-h-[176px] flex-1 gap-2 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0 ${kind === 'length' || tilt ? 'flex-col' : ''}`}>
          {tilt && (
            <div className="flex min-h-0 flex-[1.3] gap-2">
              {seesaws(round).map((pair) => (
                <Seesaw key={pair.join()} round={round} pair={pair} helped={helped} />
              ))}
            </div>
          )}
          <Buttons row={tilt}>
            {round.items.map((item, i) => {
              const at = order.indexOf(i);
              const on = at < picked;
              return (
                <button
                  key={i}
                  type="button"
                  data-sizes-item={i}
                  disabled={on || done !== null}
                  aria-label={on ? t('sizes.a11y.placed', { i: num(i + 1), n: num(at + 1) }) : t('sizes.a11y.item', { i: num(i + 1) })}
                  onClick={() => press(i)}
                  className={`relative flex min-h-[48px] min-w-0 flex-1 rounded-2xl border-2 p-1 ${on ? 'border-wood bg-sun/50' : 'border-bark/25 bg-cream shadow-pop-sm'}`}
                >
                  <span key={shaken?.i === i ? shaken.time : 0} className={`flex min-h-0 min-w-0 flex-1 ${shaken?.i === i ? 'animate-shake' : ''}`}>
                    <Picture kind={kind} item={item} mark={i} helped={helped} />
                  </span>
                  {on && <Badge n={at + 1} />}
                </button>
              );
            })}
          </Buttons>
        </section>
        <div className="flex min-h-[72px] min-w-0 items-center justify-center [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && misses === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <Cue from={from} />
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span aria-hidden="true" data-sizes-badge={n} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-wood text-[17px] font-bold leading-none text-cream">
      {n}
    </span>
  );
}

// 큰 것부터인지 작은 것부터인지: 글을 못 읽어도 알게 1, 2, 3 을 막대로
export function Cue({ from }: { from: 'big' | 'small' }) {
  const heights = from === 'big' ? [40, 27, 14] : [14, 27, 40];
  return (
    <svg viewBox="0 0 150 66" className="h-[66px] w-[150px]" aria-hidden="true" data-sizes-cue={from}>
      {heights.map((h, i) => (
        <g key={i}>
          <rect x={18 + i * 42} y={44 - h} width="30" height={h} rx="4" fill={i === 0 ? '#F2A65A' : '#F3DDB5'} stroke="#6B5444" strokeWidth="2" />
          <text x={33 + i * 42} y="62" textAnchor="middle" fontSize="16" fontWeight="700" fill="#59483C">
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

const LINE = '#6B5444';
const CELL = 15;

// 견줄 그림 하나. 세 칸의 크기가 같으므로 그림끼리 크기를 바로 견줄 수 있다. helped: 끝을 맞추거나 칸을 그린다
export function Picture({ kind, item, mark = 0, helped }: { kind: Kind; item: Item; mark?: number; helped: boolean }) {
  if (kind === 'length') {
    const x = helped ? LEFT : item.x;
    const width = item.y > 0 ? SPAN : item.size;
    // 구불구불한 줄: 오르내리는 굽이를 이어 그린다
    const step = SPAN / (item.y * 2 || 1);
    const rope = item.y > 0 ? `M${x} 27${Array.from({ length: item.y * 2 }, (_, i) => ` q${step / 2} ${i % 2 ? 36 : -36} ${step} 0`).join('')}` : `M${x} 27 H${x + width}`;
    return (
      <Frame box="0 0 300 54">
        {helped && item.y === 0 && <path d={`M${LEFT} 2 V52`} stroke="#B0432F" strokeWidth="2.5" strokeDasharray="5 4" />}
        <path d={rope} stroke={LINE} strokeWidth="13" fill="none" strokeLinejoin="round" />
        <path d={rope} stroke="#E58A7B" strokeWidth="9" fill="none" strokeLinejoin="round" />
      </Frame>
    );
  }
  if (kind === 'height') {
    const base = helped ? 0 : item.y;
    const ground = 142 - base;
    const top = ground - item.size;
    return (
      <Frame box="0 0 100 150">
        {base > 0 && <rect x="22" y={ground} width="56" height={base} fill="#D9B88F" stroke={LINE} strokeWidth="2.5" />}
        <path d="M6 142 H94" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
        <path d={`M50 ${ground} V${top + 18}`} stroke="#5E8A45" strokeWidth="6" />
        <path d={`M50 ${ground - 10} q-20 -2 -22 -16 q18 0 22 16 M50 ${ground - 6} q20 -2 22 -16 q-18 0 -22 16`} fill="#8DB36B" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <circle key={a} cx={50 + Math.sin((a * Math.PI) / 180) * 9} cy={top + 14 - Math.cos((a * Math.PI) / 180) * 9} r="5.5" fill="#F2C14E" stroke={LINE} strokeWidth="1.5" />
        ))}
        <circle cx="50" cy={top + 14} r="6" fill="#B9855A" stroke={LINE} strokeWidth="1.5" />
      </Frame>
    );
  }
  if (kind === 'water') {
    const left = 50 - item.x / 2;
    return (
      <Frame box="-2 0 104 110">
        <rect x={left} y={106 - item.y} width={item.x} height={item.y} fill="#8FC3E8" />
        <path d={`M${left} ${106 - item.y} H${left + item.x}`} stroke="#3E7DB0" strokeWidth="3" />
        <path d={`M${left} 8 V106 H${left + item.x} V8`} fill="none" stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      </Frame>
    );
  }
  if (kind === 'weight') {
    if (item.y === 1)
      return (
        <Frame box="0 0 100 46">
          <Box x={50} bottom={43} size={item.x} mark={mark} />
        </Frame>
      );
    // 용수철: 무거울수록 길게 늘어난다. 도와줄 때는 끝에 줄을 긋고 눈금을 보여 준다
    const end = 20 + item.size * 13;
    const turns = 8;
    const step = (end - 14) / turns;
    return (
      <Frame box="0 0 100 150">
        {helped && <path d={[1, 2, 3, 4, 5].map((n) => `M8 ${20 + n * 13} h12`).join(' ')} stroke={LINE} strokeWidth="2.5" strokeLinecap="round" />}
        {helped && <path data-sizes-pointer="" d={`M8 ${end} H50`} stroke="#B0432F" strokeWidth="3" strokeDasharray="5 4" />}
        <path d="M14 6 H86" stroke={LINE} strokeWidth="6" strokeLinecap="round" />
        <path d={`M50 6 V14 ${Array.from({ length: turns }, (_, i) => `L${i % 2 ? 41 : 59} ${14 + (i + 0.5) * step}`).join(' ')} L50 ${end} V${end + 8}`} fill="none" stroke="#7C8792" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <Box x={50} bottom={end + 7 + item.x} size={item.x} mark={mark} />
      </Frame>
    );
  }
  const w = item.x * CELL;
  const h = item.y * CELL;
  return (
    <Frame box="0 0 100 100">
      <g transform={`translate(${50 - w / 2} ${96 - h})`}>
        <rect width={w} height={h} fill="#C9B3E6" stroke={LINE} strokeWidth="2.5" />
        {helped && <path data-sizes-grid="" d={[...Array.from({ length: item.x - 1 }, (_, i) => `M${(i + 1) * CELL} 0 V${h}`), ...Array.from({ length: item.y - 1 }, (_, i) => `M0 ${(i + 1) * CELL} H${w}`)].join(' ')} stroke={LINE} strokeWidth="1.5" />}
      </g>
    </Frame>
  );
}

// 상자: 놓인 자리마다 색과 무늬가 달라 시소 위에서도 어느 것인지 안다
const BOXES = ['#F2A65A', '#9CC7E8', '#E3A0B4'];
function Box({ x, bottom, size, mark }: { x: number; bottom: number; size: number; mark: number }) {
  const y = bottom - size / 2;
  const r = size * 0.24;
  return (
    <g data-sizes-box={mark} stroke={LINE} strokeWidth="2.2" strokeLinejoin="round">
      <rect x={x - size / 2} y={bottom - size} width={size} height={size} rx="3.5" fill={BOXES[mark]} />
      {mark === 0 && <circle cx={x} cy={y} r={r} fill="#FFFDF6" />}
      {mark === 1 && <path d={`M${x} ${y - r} L${x + r} ${y + r} H${x - r} Z`} fill="#FFFDF6" />}
      {mark === 2 && <rect x={x - r} y={y - r} width={r * 2} height={r * 2} fill="#FFFDF6" />}
    </g>
  );
}

// 시소: 무거운 쪽이 내려간다. 도와줄 때는 내려간 쪽에 화살표
function Seesaw({ round, pair, helped }: { round: SizeRound; pair: [number, number]; helped: boolean }) {
  const [a, b] = pair.map((i) => round.items[i]);
  const down = a.size > b.size ? -1 : 1; // 왼쪽이 무거우면 왼쪽으로 기운다
  return (
    <Frame box="0 0 150 92">
      <path d="M4 88 H146" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <path d="M75 60 L62 88 H88 Z" fill="#D9B88F" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
      <g transform={`rotate(${down * 13} 75 58)`} data-sizes-seesaw={pair[down < 0 ? 0 : 1]}>
        <rect x="9" y="54" width="132" height="7" rx="3.5" fill="#B9855A" stroke={LINE} strokeWidth="2.2" />
        <Box x={30} bottom={54} size={a.x} mark={pair[0]} />
        <Box x={120} bottom={54} size={b.x} mark={pair[1]} />
      </g>
      {helped && <path d={`M${75 + down * 47} 3 v14 m-7 -7 l7 8 l7 -8`} fill="none" stroke="#B0432F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
    </Frame>
  );
}

// 시소가 있을 때만 단추 셋을 아래 한 줄로 묶는다
const Buttons = ({ row, children }: { row: boolean; children: ReactNode }) => (row ? <div className="flex min-h-[52px] flex-1 gap-2">{children}</div> : <>{children}</>);

function Frame({ box, children }: { box: string; children: ReactNode }) {
  return (
    <svg viewBox={box} className="h-full min-h-0 w-full min-w-0 flex-1" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {children}
    </svg>
  );
}
