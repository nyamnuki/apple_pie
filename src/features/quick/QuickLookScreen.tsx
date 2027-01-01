import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import TriedMark, { TRIED } from '../../components/TriedMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import { RotateCcw, Star } from '../../components/icons';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { DICE_PIPS, RESHOW_MS, ROUNDS, SHOW_MS, frameFill, nextStage, quickRounds, readStage, writeStage, type QuickRound } from './quick';

// 반짝 세기: 점 묶음을 잠깐 보고 몇 개였는지 고르기 (quick.ts). 도토리 마을 놀이 목록 아래에서 연다.
// 한 판의 차례: 보기 단추 → 1.5초 보임 → 가려짐 → 고르기.
// 틀리면 '다시 보기'(3초)를 해야 다시 고를 수 있고, 두 번 틀리면 점을 보여 주며 같이 찾는다. 점수·벌칙은 없다.

type Phase = 'ready' | 'show' | 'ask' | 'done';

export default function QuickLookScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<QuickRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<QuickRound>('quick', stage, () => quickRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(quickRounds(stage), back.current, (r) => r.n), [stage, game]);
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
    rememberMissed('quick', next, next >= stage ? missed.current : []);
    noteBonus('quick');
    noteBonusScore('quick', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (result) {
    return (
      <AppShell background="bg-gradient-to-b from-sky/50 via-cream to-wheat" fit part="end">
        <ScreenHeader title={t('quick.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('quick.done')}${result.up ? ` ${t('quick.moreNext')}` : ''}`} say={[t('quick.done'), ...(result.up ? [t('quick.moreNext')] : [])]} />
          <Sparkles filled={ROUNDS} big />
        </BonusEndPicture>
        <BonusEndButtons screen="quick">
          <BigButton
            size="lg"
            variant="sky"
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

function Round({ round, index, onBack, onNext }: { round: QuickRound; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [phase, setPhase] = useState<Phase>('ready');
  const [long, setLong] = useState(false); // 다시 볼 때는 더 길게
  const [wrong, setWrong] = useState<number[]>([]);
  const [looks, setLooks] = useState(0); // 본 횟수 (처음 한 번이 넘으면 '한 번에'가 아니다)
  const [mustLook, setMustLook] = useState(false); // 틀린 뒤: 다시 봐야 고를 수 있다
  const [assisted, setAssisted] = useState(false);

  useEffect(() => {
    if (phase !== 'show') return;
    const ms = long ? RESHOW_MS : SHOW_MS;
    const id = window.setTimeout(() => setPhase('ask'), ms);
    return () => window.clearTimeout(id);
  }, [phase, long]);

  const look = (again: boolean) => {
    setLong(again);
    setLooks(looks + 1);
    setMustLook(false);
    setPhase('show');
  };
  const choose = (c: number) => {
    if (phase !== 'ask' || mustLook || wrong.includes(c)) return;
    if (c === round.n) {
      play.correct();
      setPhase('done');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, c];
    setWrong(tried);
    // 두 번 틀리면 (남은 보기가 정답 하나) 점을 보여 주며 같이 찾는다
    if (tried.length >= 2) {
      setAssisted(true);
      setPhase('done');
      return;
    }
    setMustLook(true);
  };
  const firstTry = wrong.length === 0 && looks <= 1;

  const n = formatNumber(round.n);
  const why = whyKey(round);
  const whyText = why ? t(why.key, { a: formatNumber(why.a), b: formatNumber(why.b), n }) : '';
  const text =
    phase === 'done'
      ? `${assisted ? t('quick.together', { n }) : t('quick.right', { n })}${whyText ? ` ${whyText}` : ''}`
      : phase === 'ready'
        ? index === 0
          ? t('quick.intro')
          : t('quick.ready')
        : phase === 'show'
          ? t('quick.watch')
          : mustLook
            ? t('quick.lookAgain')
            : t('quick.ask');
  const say =
    phase === 'done'
      ? [assisted ? t('math.foundTogether') : t('math.rightPrefix'), ...(why ? [t('quick.whySay')] : [])]
      : [phase === 'ready' ? (index === 0 ? t('quick.intro') : t('quick.ready')) : phase === 'show' ? t('quick.watch') : mustLook ? t('quick.lookAgain') : t('quick.ask')];

  return (
    <AppShell background="bg-gradient-to-b from-sky/50 via-cream to-wheat" fit>
      <ScreenHeader title={t('quick.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(min-height:501px)_and_(max-height:600px)]:gap-2">
        <div className="flex flex-wrap items-center gap-2 [grid-area:from]">
          <p data-quick-progress={index + 1} className="text-lg font-semibold text-wood">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(ROUNDS) })}
          </p>
          <Sparkles filled={index + (phase === 'done' ? 1 : 0)} />
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(phase === 'done' && (assisted ? 'together' : 'found'), mustLook ? wrong.length : 0)} waiting={phase === 'ready' || phase === 'ask'} inPlay compact speaker="lulu" expression={phase === 'done' ? 'happy' : mustLook ? 'cheer' : 'thinking'} text={text} say={say} soon={[t('quick.watch'), t('quick.ask'), t('math.rightPrefix'), t('quick.whySay'), t('quick.lookAgain'), t('math.foundTogether'), t('quick.ready')]} />
        </div>
        <section
          data-quick-phase={phase}
          className="flex min-h-[160px] flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-3 [grid-area:field] [@media(max-height:500px)]:!min-h-0"
        >
          {phase === 'show' || phase === 'done' ? (
            <div key={`${phase}-${looks}`} className="flex h-full w-full animate-pop items-center justify-center" role="img" aria-label={phase === 'done' ? t('quick.a11y.dots', { n }) : t('quick.a11y.flash')} data-quick-shape={round.shape} data-quick-n={phase === 'done' ? round.n : undefined}>
              <Pattern round={round} />
            </div>
          ) : (
            <Cover asking={phase === 'ask'} />
          )}
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {phase === 'ready' ? (
            <BigButton size="lg" variant="sky" className="w-full" data-quick-look="" onClick={() => look(false)}>
              {t('quick.look')}
            </BigButton>
          ) : phase === 'done' ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(firstTry)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid gap-3 [@media(min-height:501px)_and_(max-height:600px)]:gap-2">
              <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-3 gap-3">
                {round.choices.map((c) => {
                  const tried = wrong.includes(c);
                  return (
                    <BigButton
                      key={c}
                      size="lg"
                      variant="soft"
                      className={`!px-2 !text-3xl ${tried ? TRIED : ''}`}
                      disabled={phase !== 'ask' || mustLook || tried}
                      aria-label={formatNumber(c)}
                      onClick={() => choose(c)}
                    >
                      {tried && <TriedMark />}
                      {formatNumber(c)}
                    </BigButton>
                  );
                })}
              </div>
              {/* 다시 보기: 고르기 전에도 스스로 한 번 더 볼 수 있다 (그 판은 '한 번에'로 세지 않음). 틀린 뒤에는 이것을 눌러야 다시 고른다 */}
              <BigButton variant={mustLook ? 'sun' : 'soft'} className="w-full [@media(min-height:501px)_and_(max-height:600px)]:!min-h-[56px]" data-quick-again="" disabled={phase !== 'ask'} onClick={() => look(true)}>
                <RotateCcw size={24} aria-hidden />
                {t('quick.lookButton')}
              </BigButton>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 맞힌 뒤 짚어 주는 모양 (10칸 틀: 위 줄 5개와 몇 개 / 두 틀: 10개와 몇 개 / 두 주사위: 왼쪽과 오른쪽)
function whyKey(round: QuickRound): { key: 'quick.whyFrame' | 'quick.whyFrames' | 'quick.whyPair'; a: number; b: number } | null {
  if (round.shape === 'frame' && round.n > 5) return { key: 'quick.whyFrame', a: 5, b: round.n - 5 };
  if (round.shape === 'frames') return { key: 'quick.whyFrames', a: 10, b: round.n - 10 };
  if (round.shape === 'pair') return { key: 'quick.whyPair', a: round.parts[0], b: round.parts[1] };
  return null;
}

const DOT = '#E0796B';
const DOT_EDGE = '#8C6B52';

// 모양마다 SVG 하나. 너비는 정해 두고 높이는 놀이판 높이를 넘지 않게 (낮은 화면에서는 그림만 작아진다)
const FIT = { maxHeight: '100%', maxWidth: '100%', height: 'auto' } as const;

function Pattern({ round }: { round: QuickRound }) {
  if (round.shape === 'dice')
    return (
      <svg viewBox="0 0 120 120" style={{ ...FIT, width: 136 }} aria-hidden="true">
        <Die n={round.n} />
      </svg>
    );
  if (round.shape === 'pair')
    return (
      <svg viewBox="0 0 262 120" style={{ ...FIT, width: 290 }} aria-hidden="true">
        <Die n={round.parts[0]} />
        <Die n={round.parts[1]} x={142} />
      </svg>
    );
  if (round.shape === 'frame')
    return (
      <svg viewBox="0 0 250 104" style={{ ...FIT, width: 'min(80vw, 320px)' }} aria-hidden="true">
        <TenFrame filled={frameFill(round.n)} />
      </svg>
    );
  return (
    <svg viewBox="0 0 250 222" style={{ ...FIT, width: 'min(72vw, 290px)' }} aria-hidden="true">
      <TenFrame filled={frameFill(round.n, 0)} />
      <TenFrame filled={frameFill(round.n, 1)} y={118} />
    </svg>
  );
}

// 주사위 한 개: 둥근 판 위 3×3 자리
function Die({ n, x = 0 }: { n: number; x?: number }) {
  const pips = DICE_PIPS[n] ?? [];
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="4" y="4" width="112" height="112" rx="22" fill="#FBF1DF" stroke={DOT_EDGE} strokeWidth="4" />
      {pips.map((p) => (
        <circle key={p} data-dot="" cx={28 + (p % 3) * 32} cy={28 + Math.floor(p / 3) * 32} r="12" fill={DOT} stroke={DOT_EDGE} strokeWidth="2.5" />
      ))}
    </g>
  );
}

// 10칸 틀: 2줄 × 5칸. 위 줄부터 왼쪽에서 채운다
function TenFrame({ filled, y = 0 }: { filled: number; y?: number }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <rect x="2" y="2" width="246" height="100" rx="10" fill="#FBF1DF" stroke={DOT_EDGE} strokeWidth="4" />
      <line x1="2" y1="52" x2="248" y2="52" stroke={DOT_EDGE} strokeOpacity="0.5" strokeWidth="2.5" />
      {[1, 2, 3, 4].map((i) => (
        <line key={i} x1={2 + i * 49.2} y1="2" x2={2 + i * 49.2} y2="102" stroke={DOT_EDGE} strokeOpacity="0.5" strokeWidth="2.5" />
      ))}
      {Array.from({ length: filled }, (_, i) => (
        <circle key={i} data-dot="" cx={26.6 + (i % 5) * 49.2} cy={i < 5 ? 27 : 77} r="16" fill={DOT} stroke={DOT_EDGE} strokeWidth="2.5" />
      ))}
    </g>
  );
}

// 가린 판: 나뭇잎 덮개와 물음표 (고를 때) / 반짝 별 (보기 전)
function Cover({ asking }: { asking: boolean }) {
  return (
    <div aria-hidden="true" data-quick-cover="" className="flex h-40 w-40 items-center justify-center rounded-[2rem] border-4 border-dashed border-bark/25 bg-sage/40 [@media(max-height:500px)]:h-28 [@media(max-height:500px)]:w-28">
      {asking ? <span className="text-6xl font-bold text-bark/85">?</span> : <Star size={64} className="text-wood/70" />}
    </div>
  );
}

// 몇 판째인지: 별 5개 (끝낸 판은 채움, 남은 판은 점선)
function Sparkles({ filled, big = false }: { filled: number; big?: boolean }) {
  const size = big ? 44 : 24;
  return (
    <div aria-hidden="true" data-quick-stars={filled} className={`flex items-center gap-1 ${big ? 'my-4 justify-center' : ''}`}>
      {Array.from({ length: ROUNDS }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" width={size} height={size}>
          <path
            d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z"
            fill={i < filled ? '#F2C84B' : 'none'}
            stroke="#6B5444"
            strokeWidth="1.4"
            strokeDasharray={i < filled ? undefined : '2 1.5'}
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </div>
  );
}
