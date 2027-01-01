import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { RotateCcw } from '../../components/icons';
import { assetUrl } from '../../data/assets/assetRegistry';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { useSound } from '../../services/audio/SoundProvider';
import { countWord } from '../../services/speech/speech';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { ROUNDS, START, boxOf, drag, guided, nextStage, nudge, readStage, strokesOf, traceRounds, writeStage, written, type Pen, type Pt } from './trace';

// 숫자 따라 그리기 (trace.ts). 도토리 마을 놀이 목록 아래에서 연다.
// 안내 문장은 글로만 보이고, 소리는 이미 녹음된 말(수 이름, '맞아요!')만 쓴다. 쓰는 차례는 움직이는 별이 보여 준다.

const MEADOW = 'bg-gradient-to-b from-petal/50 via-cream to-wheat';
// 0은 녹음된 수 이름이 없다 → 조용히 (한 놀이 안에서 목소리가 바뀌지 않게)
const nameOf = (n: number, locale: 'ko' | 'en') => [countWord(n, locale)];

export default function TraceScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 숫자 5개
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => traceRounds(stage), [stage, game]);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<number | null>(null); // 다음 단계

  const finishDigit = () => {
    if (index + 1 < ROUNDS) {
      setIndex(index + 1);
      return;
    }
    const next = nextStage(stage);
    writeStage(next);
    noteBonus('trace');
    setResult(next);
  };

  if (result !== null) {
    return (
      <AppShell background={MEADOW} fit part="end">
        <ScreenHeader title={t('trace.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('trace.done')}${result > stage ? ` ${t('trace.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 쓴 숫자들 */}
          <ul data-trace-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((n) => (
              <li key={n} aria-label={formatNumber(n)} className="rounded-2xl border-2 border-bark/15 bg-cream p-1">
                <svg viewBox={`0 0 ${boxOf(n).digits} 140`} width={n >= 10 ? 78 : 56} height={n >= 10 ? 60 : 78} aria-hidden="true">
                  <Ink n={n} pen={{ stroke: strokesOf(n).length, at: 0 }} />
                </svg>
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="trace">
          <BigButton
            size="lg"
            variant="apricot"
            onClick={() => {
              setStage(result);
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

  return <Digit key={`${game}-${index}`} n={rounds[index]} index={index} dotted={guided(stage)} onBack={onBack} onNext={finishDigit} />;
}

function Digit({ n, index, dotted, onBack, onNext }: { n: number; index: number; dotted: boolean; onBack: () => void; onNext: () => void }) {
  const { t, locale, formatNumber } = useI18n();
  const { play } = useSound();
  const calm = useReduceMotion();
  const [pen, setPen] = useState<Pen>(START);
  const penNow = useRef(pen); // 한 번 그리는 사이에 손가락 소식이 여러 번 와도 이어지게
  const finger = useRef<{ id: number; at: Pt; began: Pen } | null>(null);
  const [demo, setDemo] = useState<Pen | null>(dotted && !calm ? START : null); // 별이 쓰는 차례를 보여 주는 중 (처음 배우는 단계에서는 숫자마다 먼저 한 번: 글을 못 읽어도 알게)
  const misses = useRef(0); // 손을 댔다 뗐는데 조금도 못 나아간 횟수
  const done = written(n, pen);
  const box = boxOf(n);
  const name = formatNumber(n);

  useEffect(() => {
    if (!demo) return;
    const pts = strokesOf(n)[demo.stroke];
    const step = calm ? 8 : 2;
    const id = window.setTimeout(
      () => {
        if (demo.at < pts.length - 1) setDemo({ stroke: demo.stroke, at: Math.min(demo.at + step, pts.length - 1) });
        else setDemo(demo.stroke + 1 < strokesOf(n).length ? { stroke: demo.stroke + 1, at: 0 } : null);
      },
      demo.at === 0 || demo.at === pts.length - 1 ? 450 : calm ? 300 : 50,
    );
    return () => window.clearTimeout(id);
  }, [demo, n, calm]);

  const write = (next: Pen) => {
    if (next === penNow.current) return;
    penNow.current = next;
    setPen(next);
    if (written(n, next)) {
      finger.current = null;
      play.correct();
    }
  };
  // 화면 자리 → 그림 칸 자리 (그림은 칸 가운데에 비율대로 들어 있다)
  const place = (e: { clientX: number; clientY: number }, el: Element): Pt => {
    const r = el.getBoundingClientRect();
    const scale = Math.min(r.width / box.w, r.height / box.h);
    return { x: (e.clientX - r.left - (r.width - box.w * scale) / 2) / scale, y: (e.clientY - r.top - (r.height - box.h * scale) / 2) / scale };
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (done || finger.current) return;
    setDemo(null);
    const at = place(e, e.currentTarget);
    finger.current = { id: e.pointerId, at, began: penNow.current };
    e.currentTarget.setPointerCapture(e.pointerId);
    write(drag(n, penNow.current, at, at));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    const from = f.at;
    f.at = place(e, e.currentTarget);
    write(drag(n, penNow.current, from, f.at));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    finger.current = null;
    if (penNow.current !== f.began) {
      misses.current = 0;
      return;
    }
    // 다른 곳에서 시작했거나 거꾸로 그렸다: 두 번 그러면 별이 어디서 어느 쪽으로 가는지 다시 보여 준다
    misses.current += 1;
    if (misses.current < 2) return;
    misses.current = 0;
    setDemo(penNow.current);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    setDemo(null);
    write(nudge(n, penNow.current));
  };

  const text = done ? t(n >= 10 ? 'trace.rightTens' : 'trace.right', { n: name }) : index === 0 ? t('trace.intro') : t('trace.ask', { n: name });
  const say = done ? [t('math.rightPrefix')] : nameOf(n, locale);

  return (
    <AppShell background={MEADOW} fit>
      <ScreenHeader title={t('trace.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-trace-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(ROUNDS) })}
          </p>
          {/* 힌트: 별이 남은 길을 보여 준다 */}
          {!done && !demo && <HintButton slim onHint={() => setDemo({ stroke: pen.stroke, at: pen.at })} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : 'thinking'} text={text} tapReads brief={!done && index > 0} say={say} soon={[t('math.rightPrefix')]} />
        </div>
        <section className="flex min-h-[150px] flex-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div
            role={done ? 'img' : 'button'}
            tabIndex={done ? undefined : 0}
            aria-label={done ? t('trace.a11y.done', { n: name }) : t('trace.a11y.board', { n: name })}
            data-trace-board={n}
            data-trace-stroke={pen.stroke}
            data-trace-at={pen.at}
            data-trace-state={done ? 'done' : demo ? 'demo' : 'write'}
            className="min-h-0 w-full flex-1 touch-none select-none rounded-[1.6rem]"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={done ? undefined : key}
          >
            <svg viewBox={`0 0 ${box.w} ${box.h}`} className="pointer-events-none h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <Road n={n} pen={pen} dotted={dotted} done={done} />
              <Ink n={n} pen={pen} />
              {!done && !demo && <StartDot n={n} pen={pen} />}
              {demo && <Star at={strokesOf(n)[demo.stroke][demo.at]} />}
              {n >= 10 ? <Rods n={n} /> : <Apples n={n} />}
            </svg>
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={onNext}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <BigButton
              size="lg"
              variant="soft"
              className="w-full"
              data-trace-clear=""
              disabled={pen.stroke === 0 && pen.at === 0}
              onClick={() => {
                setDemo(null);
                write(START);
              }}
            >
              <RotateCcw size={24} aria-hidden />
              {t('trace.clear')}
            </BigButton>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const line = (pts: readonly Pt[]) => pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
const ROUND = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// 따라 쓸 길: 넓은 흙길, 가운데 점선, 지금 쓸 획의 화살표
function Road({ n, pen, dotted, done }: { n: number; pen: Pen; dotted: boolean; done: boolean }) {
  const strokes = strokesOf(n);
  const pts = strokes[pen.stroke];
  return (
    <>
      {strokes.map((s, i) => (
        <polyline key={i} points={line(s)} {...ROUND} stroke="#8C6B52" strokeOpacity="0.45" strokeWidth="21" />
      ))}
      {strokes.map((s, i) => (
        <polyline key={i} points={line(s)} {...ROUND} stroke="#F6E3C4" strokeWidth="18" />
      ))}
      {dotted && !done && strokes.map((s, i) => <polyline key={i} points={line(s)} {...ROUND} stroke="#8C6B52" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="1 6" />)}
      {dotted && !done && [5, Math.floor(pts.length / 2)].filter((i) => i > pen.at && i < pts.length - 1).map((i) => <Arrow key={i} from={pts[i - 1]} to={pts[i + 1]} />)}
    </>
  );
}

function Arrow({ from, to }: { from: Pt; to: Pt }) {
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return <path data-trace-arrow="" transform={`translate(${((from.x + to.x) / 2).toFixed(1)} ${((from.y + to.y) / 2).toFixed(1)}) rotate(${angle.toFixed(0)})`} d="M-4 -5.5 L5 0 L-4 5.5 Z" fill="#6B5444" />;
}

// 지금까지 쓴 만큼
function Ink({ n, pen }: { n: number; pen: Pen }) {
  return (
    <>
      {strokesOf(n).map((s, i) => {
        const pts = i < pen.stroke ? s : i === pen.stroke && pen.at > 0 ? s.slice(0, pen.at + 1) : null;
        return pts && <polyline key={i} data-trace-ink="" points={line(pts)} {...ROUND} stroke="#C65F55" strokeWidth="13" />;
      })}
    </>
  );
}

// 손가락을 댈 곳
function StartDot({ n, pen }: { n: number; pen: Pen }) {
  const q = strokesOf(n)[pen.stroke][pen.at];
  return <circle data-trace-dot="" cx={q.x} cy={q.y} r="9" fill="#F2C84B" stroke="#6B5444" strokeWidth="2.5" className="animate-pulse" />;
}

function Star({ at }: { at: Pt }) {
  return <path data-trace-star="" transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) scale(1.35) translate(-10 -10)`} d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.4" strokeLinejoin="round" />;
}

// 그 수만큼의 사과: 5칸씩 두 줄 (0이면 빈칸만)
function Apples({ n }: { n: number }) {
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        const x = 122 + Math.floor(i / 5) * 30;
        const y = 4 + (i % 5) * 27;
        return i < n ? <image key={i} data-trace-apple="" href={assetUrl('items/apple.png')} x={x} y={y} width="25" height="25" /> : <circle key={i} cx={x + 12.5} cy={y + 12.5} r="9" fill="none" stroke="#8C6B52" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 3" />;
      })}
    </>
  );
}

// 두 자리 수만큼의 10막대와 낱개: 앞자리는 막대 수, 뒷자리는 낱개 수
function Rods({ n }: { n: number }) {
  const cell = { stroke: '#6B5444', strokeWidth: 1.2 } as const;
  return (
    <>
      {Array.from({ length: Math.floor(n / 10) }, (_, r) => (
        <g key={r} data-trace-rod="">
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={198 + r * 16} y={8 + i * 12.4} width="12.4" height="12.4" fill="#9BB8DE" {...cell} />
          ))}
        </g>
      ))}
      {Array.from({ length: n % 10 }, (_, i) => (
        <rect key={i} data-trace-one="" x={219 + Math.floor(i / 5) * 17} y={119.6 - (i % 5) * 15.6} width="12.4" height="12.4" rx="1.5" fill="#F2C84B" {...cell} />
      ))}
    </>
  );
}
