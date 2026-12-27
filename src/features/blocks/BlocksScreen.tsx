import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import { RotateCcw } from '../../components/icons';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { allRecorded } from '../../services/speech/pieces';
import { countWord, preloadNumbers, speakNumber } from '../../services/speech/speech';
import { useCanSpeak } from '../../services/speech/useCanSpeak';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { BLOCKS_KEY, MOST, ROUNDS, addOne, answerOf, blockRounds, canAdd, judge, nextStage, onesOf, readStage, regroups, roundValue, takeOne, tensOf, trayOf, valueOf, writeStage, type BlockRound, type Tray } from './blocks';

// 막대로 더하고 빼기 (blocks.ts). 수정 동굴 놀이 목록 아래에서 연다.
// 막대나 낱개를 놓을 때마다 지금까지의 수를 읽는다 (수와 '맞아요!'는 이미 녹음된 말만)

const CAVE = 'bg-gradient-to-b from-sky/50 via-cream to-wheat';
const LOW = '[@media(min-height:336px)_and_(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]'; // 낮은 화면에서는 단추도 낮게
const FIRST = '#F2A65A'; // 앞의 수
const SECOND = '#8FB8E0'; // 뒤의 수
const EMPTY: Tray = { tens: 0, ones: 0 };

export default function BlocksScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('blocks', BLOCKS_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<BlockRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<BlockRound>('blocks', stage, () => blockRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(blockRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('blocks', next, next >= stage ? missed.current : []);
    noteBonus('blocks');
    noteBonusScore('blocks', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <BlocksExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={CAVE} fit>
        <ScreenHeader title={t('blocks.title')} onBack={onBack} />
        <GuideBubble speaker="momo" expression="happy" bounce="cheer" text={`${t('blocks.done')}${result.up ? ` ${t('blocks.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
        <BonusEndPicture>
          {/* 오늘 셈한 다섯 가지 */}
          <ul data-blocks-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="rounded-2xl border-2 border-bark/15 bg-cream px-4 py-2 text-xl font-bold">
                {`${num(r.a)} ${r.op === '+' ? '+' : '−'} ${num(r.b)} = ${num(answerOf(r))}`}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="blocks">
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

  return <Building key={`${game}-${index}`} round={rounds[index]} index={index} showFirst={stage === 0} onBack={onBack} onNext={finishRound} />;
}

// 보기: 23 + 14 의 막대끼리, 낱개끼리 모은다
const SHOWN: BlockRound = { a: 23, b: 14, op: '+' };
const SHOWN_TRAYS: Tray[] = [EMPTY, { tens: 2, ones: 0 }, { tens: 3, ones: 0 }, { tens: 3, ones: 3 }, { tens: 3, ones: 7 }];
const SHOWN_TIMES = [1300, 1000, 1200, 1000, 2600];
function BlocksExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const tray = SHOWN_TRAYS[useScenes(SHOWN_TIMES)];
  return (
    <Example title={t('blocks.title')} text={t('blocks.example')} label={t('blocks.example')} background={CAVE} onBack={onBack} onStart={onStart}>
      <Sum round={SHOWN} total={valueOf(tray) === answerOf(SHOWN) ? answerOf(SHOWN) : null} />
      <div className="flex min-h-0 w-full flex-1 gap-2">
        <Problem round={SHOWN} />
        <TrayArt tray={tray} />
      </div>
    </Example>
  );
}

// 식. total: 다 만들었을 때의 답
function Sum({ round, total }: { round: BlockRound; total: number | null }) {
  const { formatNumber: num } = useI18n();
  return (
    <p data-blocks-sum={`${round.a}${round.op}${round.b}`} className="shrink-0 rounded-2xl border-2 border-bark/15 bg-cream px-4 py-1 text-center text-[min(1.75rem,7vw)] font-bold leading-tight">
      {`${num(round.a)} ${round.op === '+' ? '+' : '−'} ${num(round.b)} = ${total === null ? '?' : num(total)}`}
    </p>
  );
}

function Building({ round, index, showFirst, onBack, onNext }: { round: BlockRound; index: number; showFirst: boolean; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play, voiceOn } = useSound();
  const speakable = useCanSpeak(locale);
  const answer = answerOf(round);
  const [tray, setTray] = useState<Tray>(EMPTY);
  const [added, setAdded] = useState<('tens' | 'ones')[]>([]); // 놓은 차례
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState<'tens' | 'ones' | null>(null); // 방금 확인했을 때 다시 볼 쪽 (바꾸면 처음 말로)
  const [merged, setMerged] = useState(false); // 방금 낱개 열 개가 막대 하나로 바뀌었는지
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const pictures = showFirst || hinted || tries > 0; // 문제를 막대와 낱개로 보여 줄지

  useEffect(() => {
    if (speakable && voiceOn) preloadNumbers(1, MOST, locale);
  }, [speakable, voiceOn, locale]);

  const add = (part: 'tens' | 'ones') => {
    if (done || !canAdd(tray, part)) return;
    const next = addOne(tray, part);
    setTray(next);
    setAdded([...added, part]);
    setMerged(part === 'ones' && next.ones === 0);
    setSaid(null);
    play.count(tray[part]);
    if (voiceOn && speakable) speakNumber(valueOf(next), locale);
  };
  // 잘못 놓았으면 방금 놓은 것부터 하나씩 뺀다
  const undo = () => {
    const part = added[added.length - 1];
    if (done || !part) return;
    play.place();
    setTray(takeOne(tray, part));
    setMerged(false);
    setAdded(added.slice(0, -1));
    setSaid(null);
  };
  const check = () => {
    const v = judge(tray, round);
    if (v === 'right') {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setTries(tries + 1);
    setSaid(v);
    // 두 번 틀리면 같이 놓는다
    if (tries >= 1) {
      setTray(trayOf(answer));
      setDone('together');
      return;
    }
    // 틀린 쪽만 비우고 다시 놓는다
    const kept = { ...tray, [v]: 0 };
    setTray(kept);
    setMerged(false);
    setAdded([...Array.from({ length: kept.tens }, () => 'tens' as const), ...Array.from({ length: kept.ones }, () => 'ones' as const)]);
  };

  const plus = round.op === '+';
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const exact = t('blocks.exact', { n: num(answer) });
  const text = done ? `${prefix} ${exact}` : said ? t(`blocks.${said}`) : merged ? t('blocks.merged') : hinted ? t(regroups(round) ? (plus ? 'blocks.hintCarry' : 'blocks.hintBorrow') : plus ? 'blocks.hintPlus' : 'blocks.hintMinus') : t(plus ? 'blocks.askPlus' : 'blocks.askMinus');
  // 답을 말하는 문장이 녹음되어 있으면 말풍선이 이어 읽고, 없으면 답인 수만 녹음으로 말한다
  const say = done ? (allRecorded(exact, locale) ? [prefix] : [prefix, countWord(answer, locale)]) : said ? [t('math.tryAgain')] : [];

  return (
    <AppShell background={CAVE} fit>
      <ScreenHeader title={t('blocks.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-blocks-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble waiting={!done} inPlay compact speaker="momo" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={text} asked={(hinted || index === 0) && tries === 0} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), exact, countWord(answer, locale)]} />
        </div>
        <section data-blocks-board={`${tray.tens}:${tray.ones}`} data-blocks-state={done ?? 'open'} className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <Sum round={round} total={done ? answer : null} />
          <div className="flex min-h-0 w-full flex-1 gap-2">
            {pictures && <Problem round={round} />}
            <div role="img" aria-label={t('blocks.a11y.tray', { tens: num(tray.tens), ones: num(tray.ones) })} className="flex min-w-0 flex-1">
              <TrayArt tray={tray} look={said} merged={merged} />
            </div>
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid gap-2">
              <div role="group" aria-label={t('blocks.a11y.add')} className="flex gap-2">
                {(['tens', 'ones'] as const).map((part) => (
                  <BigButton key={part} variant="soft" className={`min-w-0 flex-1 !px-2 !py-0 ${LOW}`} disabled={!canAdd(tray, part)} aria-label={t(part === 'tens' ? 'blocks.a11y.addTen' : 'blocks.a11y.addOne')} data-blocks-add={part} onClick={() => add(part)}>
                    <AddArt part={part} />
                  </BigButton>
                ))}
              </div>
              <div className="flex gap-2">
                <BigButton variant="soft" className={`!w-[56px] shrink-0 !px-0 !py-0 ${LOW}`} aria-label={t('blocks.a11y.undo')} data-blocks-undo="" disabled={added.length === 0} onClick={undo}>
                  <RotateCcw size={26} aria-hidden />
                </BigButton>
                {/* 틀린 뒤에는 고치기 전까지 누를 수 없다: 연달아 두 번 눌러도 한 번 틀린 것 */}
                <BigButton variant="apricot" className={`min-w-0 flex-1 ${LOW}`} data-blocks-check="" disabled={valueOf(tray) === 0 || said !== null} onClick={check}>
                  {t('blocks.check')}
                </BigButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const INK = '#6B5444';

// 10막대 하나 (눈금 10칸)
function Bar({ x, y, h, fill, faded = false }: { x: number; y: number; h: number; fill: string; faded?: boolean }) {
  const cell = h / 10;
  return (
    <g transform={`translate(${x} ${y})`} opacity={faded ? 0.28 : 1} stroke={INK}>
      <rect width={cell} height={h} rx="1.2" fill={fill} strokeWidth="1.2" />
      <path d={Array.from({ length: 9 }, (_, i) => `M0 ${(i + 1) * cell} H${cell}`).join(' ')} strokeWidth="0.7" />
    </g>
  );
}
function Cube({ x, y, s, fill, faded = false }: { x: number; y: number; s: number; fill: string; faded?: boolean }) {
  return <rect x={x} y={y} width={s} height={s} rx="1.2" fill={fill} stroke={INK} strokeWidth="1.2" opacity={faded ? 0.28 : 1} />;
}

// 한 수를 막대와 낱개로 (낱개는 셋씩 한 줄). gone: 덜어 낸 만큼은 흐리게
function NumberArt({ n, y, fill, gone = 0 }: { n: number; y: number; fill: string; gone?: number }) {
  // 낱개가 모자라면 막대 하나를 낱개 열 개로 풀어 그린다
  const open = onesOf(n) < onesOf(gone) ? 1 : 0;
  const tens = tensOf(n) - open;
  const ones = onesOf(n) + open * 10;
  return (
    <g data-blocks-number={n} data-blocks-open-bar={open || undefined}>
      {Array.from({ length: tens }, (_, i) => (
        <Bar key={i} x={2 + i * 9.4} y={y} h={62} fill={fill} faded={i >= tens - tensOf(gone)} />
      ))}
      {Array.from({ length: ones }, (_, i) => (
        <Cube key={i} x={92 + (i % 3) * 10} y={y + 53 - Math.floor(i / 3) * 10} s={8} fill={fill} faded={i >= ones - onesOf(gone)} />
      ))}
    </g>
  );
}

// 문제 그림: 더하기는 두 수를 위아래로, 빼기는 앞의 수에서 덜어 낸 것을 흐리게
export function Problem({ round }: { round: BlockRound }) {
  const plus = round.op === '+';
  return (
    <svg viewBox={plus ? '0 0 124 136' : '0 0 124 68'} className="h-full min-h-0 w-full min-w-0 flex-1" preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-blocks-problem="">
      <NumberArt n={round.a} y={3} fill={FIRST} gone={plus ? 0 : round.b} />
      {plus && <NumberArt n={round.b} y={71} fill={SECOND} />}
    </svg>
  );
}

// 아이가 놓는 판: 왼쪽은 막대 자리, 오른쪽은 낱개 자리. look: 다시 볼 쪽
export function TrayArt({ tray, look = null, merged = false }: { tray: Tray; look?: 'tens' | 'ones' | null; merged?: boolean }) {
  const { formatNumber: num } = useI18n();
  const mark = (part: 'tens' | 'ones') => (look === part ? { stroke: '#B0432F', strokeWidth: 3.5 } : { stroke: INK, strokeWidth: 1.8, strokeOpacity: 0.55 });
  return (
    <svg viewBox="0 0 164 122" className="h-full min-h-0 w-full min-w-0 flex-1" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x="3" y="3" width="106" height="92" rx="9" fill="#FFF8EA" {...mark('tens')} />
      <rect x="114" y="3" width="47" height="92" rx="9" fill="#FFF8EA" {...mark('ones')} />
      {Array.from({ length: tray.tens }, (_, i) => (
        // 방금 낱개가 모여 생긴 막대는 톡 내려앉는다
        <g key={`${i}-${merged && i === tray.tens - 1}`} className={merged && i === tray.tens - 1 ? 'animate-settle' : undefined}>
          <Bar x={9 + i * 11} y={10} h={78} fill={merged && i === tray.tens - 1 ? '#F2C84B' : '#C9D36B'} />
        </g>
      ))}
      {Array.from({ length: tray.ones }, (_, i) => (
        <Cube key={i} x={120 + (i % 3) * 12.4} y={77 - Math.floor(i / 3) * 13} s={10.5} fill="#C9D36B" />
      ))}
      <g textAnchor="middle" fontSize="21" fontWeight="700" fill="#59483C">
        <text x="56" y="117">
          {num(tray.tens * 10)}
        </text>
        <text x="137.5" y="117">
          {num(tray.ones)}
        </text>
      </g>
    </svg>
  );
}

// 놓기 단추의 그림: 10막대 하나 더, 낱개 하나 더
function AddArt({ part }: { part: 'tens' | 'ones' }) {
  const { formatNumber: num } = useI18n();
  return (
    <span className="flex items-center justify-center gap-2 text-2xl font-bold leading-none">
      <svg viewBox="0 0 10 44" width="10" height="44" aria-hidden="true">
        {part === 'tens' ? <Bar x={2.8} y={1} h={42} fill="#C9D36B" /> : <Cube x={1} y={18} s={8} fill="#C9D36B" />}
      </svg>
      {`+${num(part === 'tens' ? 10 : 1)}`}
    </span>
  );
}
