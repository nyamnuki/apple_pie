import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import TriedMark, { TRIED } from '../../components/TriedMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import { RotateCcw } from '../../components/icons';
import AssetIcon from '../../components/AssetIcon';
import HintButton from '../math/components/HintButton';
import { MATH_ITEMS, itemNameKey } from '../../data/math/items';
import { assetUrl } from '../../data/assets/assetRegistry';
import { useSound } from '../../services/audio/SoundProvider';
import { preloadNumbers, speakNumber } from '../../services/speech/speech';
import { useCanSpeak } from '../../services/speech/useCanSpeak';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { GRAPH_KEY, KINDS, ROUNDS, SPOTS, TOP, answerOf, graphRounds, isPick, nextStage, numberChoices, readStage, roundId, roundValue, scatter, writeStage, wrongColumns, type Ask, type GraphRound } from './graph';

// 과수원 그래프 (graph.ts). 사과 과수원 놀이 목록 아래에서 연다.
// 단추를 누를 때마다 칸이 하나씩 차고 하나, 둘, 셋 수를 읽는다 (수와 '맞아요!'는 이미 녹음된 말만)

const LOW = '[@media(min-height:336px)_and_(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]'; // 낮은 화면에서는 단추도 낮게
const ORCHARD = 'bg-gradient-to-b from-sun/55 via-cream to-wheat';

export default function GraphScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('graph', GRAPH_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 4판
  const missed = useRef<GraphRound[]>([]); // 이번 4판에서 한 번에 못 맞힌 문제
  const back = useBack<GraphRound>('graph', stage, () => graphRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(graphRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('graph', next, next >= stage ? missed.current : []);
    noteBonus('graph');
    noteBonusScore('graph', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <GraphExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={ORCHARD} fit part="end">
        <ScreenHeader title={t('graph.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('graph.done')}${result.up ? ` ${t('graph.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 만든 그래프 네 개 */}
          <ul data-graph-summary="" className="my-4 grid grid-cols-2 gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="rounded-2xl border-2 border-bark/15 bg-cream p-2">
                <span className="sr-only">{r.counts.map((n, k) => `${t(itemNameKey(KINDS[k]))} ${formatNumber(n)}`).join(', ')}</span>
                <div aria-hidden="true" className="flex h-28">
                  <Graph built={r.counts} />
                </div>
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="graph">
          <BigButton
            size="lg"
            variant="apricot"
            onClick={() => {
              // 새 4판은 방금 정한 다음 단계로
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

  return <Making key={`${game}-${index}`} round={rounds[index]} index={index} onBack={onBack} onNext={finishRound} />;
}

// 보기: 섞여 있는 것을 하나씩 세어 칸을 채운다
const SHOWN: GraphRound = { counts: [3, 2, 1], ask: 'most', pair: null };
const SHOWN_STEPS = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
  [3, 0, 0],
  [3, 1, 0],
  [3, 2, 0],
  [3, 2, 1],
];
const SHOWN_TIMES = [1000, 700, 700, 900, 700, 900, 2600];
const SHOWN_SPOTS = [
  { kind: 0, spot: 1 },
  { kind: 1, spot: 4 },
  { kind: 0, spot: 7 },
  { kind: 2, spot: 10 },
  { kind: 0, spot: 12 },
  { kind: 1, spot: 18 },
];
function GraphExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const built = SHOWN_STEPS[useScenes(SHOWN_TIMES)];
  // 센 것은 흐리게
  const left = [...built];
  const counted = SHOWN_SPOTS.map(({ kind }) => left[kind]-- > 0);
  return (
    <Example title={t('graph.title')} text={t('graph.example')} label={t('graph.example')} background={ORCHARD} onBack={onBack} onStart={onStart}>
      <div className="flex min-h-0 w-full max-w-[460px] flex-1 gap-2">
        <Pile round={SHOWN} spots={SHOWN_SPOTS} sorted={false} faded={counted} />
        <Graph built={built} />
      </div>
    </Example>
  );
}

function Making({ round, index, onBack, onNext }: { round: GraphRound; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play, voiceOn } = useSound();
  const speakable = useCanSpeak(locale);
  const spots = useMemo(() => scatter(round), [round]);
  const choices = useMemo(() => (isPick(round.ask) ? round.counts.map((_, i) => i) : numberChoices(round)), [round]);
  const [built, setBuilt] = useState(() => round.counts.map(() => 0));
  const [added, setAdded] = useState<number[]>([]); // 넣은 차례
  const [ready, setReady] = useState<'found' | 'together' | null>(null); // 그래프를 다 만들었는지
  const [tries, setTries] = useState(0); // 그래프를 틀린 횟수
  const [look, setLook] = useState<number[]>([]); // 다시 셀 줄
  const [hinted, setHinted] = useState(false);
  const [wrong, setWrong] = useState<number[]>([]); // 물음에서 틀린 답
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const answer = answerOf(round);
  const name = (kind: number) => t(itemNameKey(KINDS[kind]));

  useEffect(() => {
    if (speakable && voiceOn) preloadNumbers(1, TOP, locale);
  }, [speakable, voiceOn, locale]);

  const add = (kind: number) => {
    const n = built[kind] + 1;
    if (ready || n > TOP) return;
    setBuilt(built.map((b, i) => (i === kind ? n : b)));
    setAdded([...added, kind]);
    play.count(n - 1);
    if (voiceOn && speakable) speakNumber(n, locale);
  };
  // 잘못 눌렀으면 방금 넣은 것부터 하나씩 뺀다
  const undo = () => {
    const kind = added[added.length - 1];
    if (ready || kind === undefined) return;
    play.place();
    setBuilt(built.map((b, i) => (i === kind ? b - 1 : b)));
    setAdded(added.slice(0, -1));
  };
  // 줄마다 하나씩은 있으므로, 빈 줄이 있으면 아직 확인하지 않는다 (틀려서 비운 줄도 다시 채운 뒤에)
  const check = () => {
    const off = wrongColumns(built, round);
    if (off.length === 0) {
      play.correct();
      setReady('found');
      return;
    }
    play.tryAgain();
    setTries(tries + 1);
    setLook(off);
    // 두 번 틀리면 같이 채운다
    if (tries >= 1) {
      setBuilt(round.counts);
      setLook([]);
      setReady('together');
      return;
    }
    // 틀린 줄만 비우고 처음부터 다시 센다
    setBuilt(built.map((b, i) => (off.includes(i) ? 0 : b)));
    setAdded(added.filter((k) => !off.includes(k)));
  };
  const choose = (value: number) => {
    if (done || wrong.includes(value)) return;
    if (value === answer) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, value];
    setWrong(tried);
    if (tried.length >= 2) setDone('together');
  };

  const prefix = t((done ?? ready) === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const shown = isPick(round.ask) ? name(answer) : num(answer);
  const question = t(`graph.${round.ask}`);
  const text = done
    ? `${prefix} ${t(`graph.${round.ask}Is`, { x: shown })}`
    : ready
      ? wrong.length > 0
        ? `${t('graph.again')} ${question}`
        : `${prefix} ${question}`
      : look.length > 0
        ? t('graph.look')
        : hinted
          ? t('graph.hint')
          : t('graph.ask');
  const say = done || (ready && wrong.length === 0) ? [prefix] : wrong.length > 0 || look.length > 0 ? [t('math.tryAgain')] : [];
  // 그래프에서 돋보일 줄: 다시 셀 줄, 견줄 두 줄, 찾은 답
  const marked = ready ? (round.pair ?? (done && isPick(round.ask) ? [answer] : [])) : look;
  const state = done ?? (ready ? 'ask' : 'build');

  return (
    <AppShell background={ORCHARD} fit>
      <ScreenHeader title={t('graph.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-graph-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!ready && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done ?? (wrong.length > 0 ? null : ready), ready ? wrong.length : look.length > 0 ? tries : 0)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : look.length > 0 || wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={(hinted || index === 0) && tries === 0} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section data-graph-board={roundId(round)} data-graph-state={state} className="flex min-h-[150px] flex-1 justify-center gap-2 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="img" aria-label={t('graph.a11y.pile', { list: round.counts.map((n, k) => `${name(k)} ${num(n)}`).join(', ') })} className="flex min-w-0 flex-[4] flex-col items-center">
            {ready ? <AskArt ask={round.ask} /> : <Pile round={round} spots={spots} sorted={hinted || tries > 0} />}
          </div>
          <div className="flex min-w-0 flex-[6]">
            <Graph built={built} marked={marked} label={(k) => t('graph.a11y.column', { name: name(k), n: num(built[k]) })} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && ready === 'found' && tries === 0 && !hinted && wrong.length === 0)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : ready ? (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="flex gap-2">
              {choices.map((c) => (
                <BigButton key={c} size="lg" variant="soft" className={`min-w-0 flex-1 !px-1 !py-1 ${wrong.includes(c) ? TRIED : ''}`} disabled={wrong.includes(c)} aria-label={isPick(round.ask) ? name(c) : undefined} data-graph-choice={c} onClick={() => choose(c)}>
                  {wrong.includes(c) && <TriedMark />}
                  {isPick(round.ask) ? <Thing kind={c} size={40} /> : num(c)}
                </BigButton>
              ))}
            </div>
          ) : (
            <div className="grid gap-2">
              <div role="group" aria-label={t('graph.a11y.add')} className="flex gap-2">
                {built.map((n, k) => (
                  <BigButton key={k} variant="soft" className="min-w-0 flex-1 !px-0 !py-0 [@media(min-height:501px)_and_(max-height:700px)]:!min-h-[52px] [@media(max-height:500px)]:!min-h-[48px]" disabled={n >= TOP} aria-label={t('graph.a11y.addOne', { name: name(k), n: num(n) })} data-graph-add={k} onClick={() => add(k)}>
                    <span className="flex items-center justify-center gap-[2px]">
                      <Thing kind={k} size={30} />
                      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
                        <path d="M4 12 H20 M12 4 V20" />
                      </svg>
                    </span>
                  </BigButton>
                ))}
              </div>
              <div className="flex gap-2">
                <BigButton variant="soft" className={`!w-[56px] [@media(min-width:360px)_and_(min-height:501px)]:!w-[64px] shrink-0 !px-0 !py-0 ${LOW}`} aria-label={t('graph.a11y.undo')} data-graph-undo="" disabled={added.length === 0} onClick={undo}>
                  <RotateCcw size={26} aria-hidden />
                </BigButton>
                <BigButton variant="apricot" className={`min-w-0 flex-1 ${LOW}`} data-graph-check="" disabled={built.some((n) => n === 0)} onClick={check}>
                  {t('graph.check')}
                </BigButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Thing({ kind, size }: { kind: number; size: number }) {
  const item = MATH_ITEMS[KINDS[kind]];
  return <AssetIcon path={item.assetPath} emoji={item.emoji} size={size} />;
}

// 그림그래프: 아래 그림이 종류, 위로 한 칸에 하나씩
function Graph({ built, marked = [], label }: { built: number[]; marked?: number[]; label?: (kind: number) => string }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 gap-1">
      <div aria-hidden="true" className="flex w-[14px] shrink-0 flex-col-reverse text-center text-[13px] font-bold leading-none text-bark">
        <span className="h-[26px] shrink-0" />
        {Array.from({ length: TOP }, (_, i) => (
          <span key={i} className="flex min-h-0 flex-1 items-center justify-center">
            {i + 1}
          </span>
        ))}
      </div>
      {built.map((n, k) => {
        const url = assetUrl(MATH_ITEMS[KINDS[k]].assetPath);
        return (
          <div key={k} role={label ? 'img' : undefined} aria-label={label?.(k)} className={`flex min-h-0 min-w-0 flex-1 flex-col-reverse rounded-xl ${marked.includes(k) ? 'bg-apricot ring-4 ring-apricot' : ''}`} data-graph-column={k} data-graph-look={marked.includes(k) || undefined}>
            <span aria-hidden="true" className="flex h-[26px] shrink-0 items-center justify-center">
              <Thing kind={k} size={22} />
            </span>
            {Array.from({ length: TOP }, (_, i) => (
              <span key={i} aria-hidden="true" data-graph-cell={i < n ? 'full' : 'empty'} className={`flex min-h-0 flex-1 items-center justify-center border-x-2 border-t-2 border-bark/35 ${i === 0 ? 'border-b-2' : ''} ${i < n ? 'bg-sun/60' : 'bg-cream'}`}>
                {i < n && <img src={url} alt="" draggable={false} className="h-[88%] w-full object-contain" />}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// 섞여 있는 것들. sorted: 세기 쉽게 종류대로 줄 세운다
function Pile({ round, spots, sorted, faded }: { round: GraphRound; spots: { kind: number; spot: number }[]; sorted: boolean; faded?: boolean[] }) {
  const at = (i: number) => {
    const { kind, spot } = spots[i];
    if (sorted) {
      const nth = spots.slice(0, i).filter((s) => s.kind === kind).length;
      const height = 180 / round.counts.length;
      return { x: 14 + (nth % 3) * 42 + 10, y: kind * height + (Math.floor(nth / 3) + 0.5) * (height / 2), size: Math.min(28, height / 2 - 2) };
    }
    const column = spot % SPOTS.columns;
    const row = Math.floor(spot / SPOTS.columns);
    // 줄이 맞지 않게 조금씩 흩어 놓는다
    return { x: 18 + column * 32 + ((spot * 7) % 5) - 2, y: 19 + row * 35.5 + ((spot * 11) % 7) - 3, size: 29 };
  };
  return (
    <svg viewBox="0 0 132 180" className="min-h-0 w-full flex-1" aria-hidden="true" data-graph-pile={sorted ? 'sorted' : 'mixed'}>
      {spots.map(({ kind }, i) => {
        const p = at(i);
        return <image key={i} href={assetUrl(MATH_ITEMS[KINDS[kind]].assetPath)} x={p.x - p.size / 2} y={p.y - p.size / 2} width={p.size} height={p.size} opacity={faded?.[i] ? 0.3 : 1} />;
      })}
    </svg>
  );
}

// 무엇을 묻는지 그림으로: 제일 높은 막대, 제일 낮은 막대, 모두, 두 막대의 차이
export function AskArt({ ask }: { ask: Ask }) {
  const heights = ask === 'gap' ? [84, 44] : [58, 92, 30];
  const width = ask === 'gap' ? 34 : 28;
  const lit = (i: number) => ask === 'all' || (ask === 'most' && i === 1) || (ask === 'least' && i === 2);
  const left = 66 - (heights.length * width + (heights.length - 1) * 8) / 2;
  return (
    <svg viewBox="0 0 132 150" className="min-h-0 w-full flex-1" aria-hidden="true" data-graph-ask={ask}>
      {heights.map((h, i) => (
        <rect key={i} x={left + i * (width + 8)} y={138 - h} width={width} height={h} rx="5" fill={lit(i) ? '#F2A65A' : '#E9DCC3'} stroke="#6B5444" strokeWidth="2.5" />
      ))}
      {ask === 'gap' && <rect x={left + width + 8} y={54} width={width} height="40" rx="5" fill="#F9D9B4" stroke="#B0432F" strokeWidth="3" strokeDasharray="6 5" />}
      <path d="M10 138 H122" stroke="#6B5444" strokeWidth="3" strokeLinecap="round" />
      <text x="66" y="32" textAnchor="middle" fontSize="32" fontWeight="700" fill="#59483C">
        ?
      </text>
    </svg>
  );
}
