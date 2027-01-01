import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { RotateCcw } from '../../components/icons';
import { useSound } from '../../services/audio/SoundProvider';
import { preloadNumbers, speakNumber } from '../../services/speech/speech';
import { useCanSpeak } from '../../services/speech/useCanSpeak';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import PictureArt, { points } from './PictureArt';
import { BOX, PICTURES, ROUNDS, dotRounds, lengthOf, nextStage, numberAt, readStage, tapCells, writeStage, type Round } from './dots';

// 점 이어 그림 그리기 (dots.ts). 바람 언덕 놀이 목록 아래에서 연다.
// 안내 문장은 글로만 보이고, 소리는 이미 녹음된 말(수 이름, '맞아요!')만 쓴다. 글을 못 읽어도 시작할 점은 반짝여서 안다.

const SKY = 'bg-gradient-to-b from-sky/50 via-cream to-wheat';
const DOT = 48; // 반짝이는 빛의 크기. 손가락으로 죽 그을 때 이만큼 가까이 가면 이어진다

export default function DotsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 그림 3개
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => dotRounds(stage), [stage, game]);
  const [index, setIndex] = useState(0);
  const wrong = useRef(0); // 세 그림에서 잘못 누른 횟수
  const [result, setResult] = useState<number | null>(null); // 다음 단계

  const finishPicture = (misses: number) => {
    wrong.current += misses;
    if (index + 1 < ROUNDS) {
      setIndex(index + 1);
      return;
    }
    const next = nextStage(stage, wrong.current);
    writeStage(next);
    noteBonus('dots');
    setResult(next);
  };

  if (result !== null) {
    return (
      <AppShell background={SKY} fit>
        <ScreenHeader title={t('dots.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('dots.done')}${result > stage ? ` ${t('dots.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 찾은 그림들 */}
          <ul data-dots-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r) => (
              <li key={r.picture} aria-label={t(`dots.pictures.${r.picture}`)} className="rounded-2xl border-2 border-bark/15 bg-cream p-1">
                <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} width="100" height="70" aria-hidden="true">
                  <PictureArt id={r.picture} />
                </svg>
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="dots">
          <BigButton
            size="lg"
            variant="apricot"
            onClick={() => {
              wrong.current = 0;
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

  return <Picture key={`${game}-${index}`} round={rounds[index]} index={index} onBack={onBack} onNext={finishPicture} />;
}

function Picture({ round, index, onBack, onNext }: { round: Round; index: number; onBack: () => void; onNext: (misses: number) => void }) {
  const { t, locale, formatNumber } = useI18n();
  const { play, voiceOn } = useSound();
  const speakable = useCanSpeak(locale);
  const spots = PICTURES[round.picture];
  const total = lengthOf(round);
  const [linked, setLinked] = useState(0); // 차례대로 이은 점의 수
  const linkedNow = useRef(0); // 손가락으로 죽 그을 때 화면을 다시 그리기 전에도 이어지게
  const misses = useRef(0);
  const [slips, setSlips] = useState(0); // 지금 찾는 점에서 잘못 누른 횟수
  const [shaken, setShaken] = useState<{ n: number; time: number } | null>(null);
  const [hinted, setHinted] = useState(false);
  const done = linked >= total;
  // 시작할 점은 늘, 그다음부터는 힌트를 눌렀거나 두 번 잘못 눌렀을 때 반짝인다
  const glow = !done && (linked === 0 || hinted || slips >= 2);

  useEffect(() => {
    if (speakable && voiceOn) preloadNumbers(round.start, numberAt(round, total - 1), locale);
  }, [speakable, voiceOn, locale, round, total]);

  const link = () => {
    const at = linkedNow.current;
    if (at >= total) return;
    linkedNow.current = at + 1;
    setLinked(at + 1);
    setSlips(0);
    setHinted(false);
    setShaken(null);
    play.count(at);
    if (at + 1 >= total) play.correct();
    else if (voiceOn && speakable) speakNumber(numberAt(round, at), locale);
  };
  const press = (n: number) => {
    if (n === numberAt(round, linkedNow.current)) link();
    else if (n < numberAt(round, linkedNow.current) && (n - round.start) % round.step === 0 && n >= round.start) return; // 이미 이은 점
    else {
      play.tryAgain();
      misses.current += 1;
      setSlips(slips + 1);
      setShaken({ n, time: Date.now() });
    }
  };

  // 놀이판에 들어가는 가장 큰 그림 칸
  const boardRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const measure = () => setScale(Math.max(0.5, Math.min(el.clientWidth / BOX.w, el.clientHeight / BOX.h)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 점마다 누르는 자리: 이웃한 점과 겹치지 않게 한가운데에서 나눈다 (dots.ts)
  const cells = useMemo(() => tapCells([...spots, ...round.extras.map((e) => e.at)].map((q) => ({ x: q.x * scale, y: q.y * scale })), { w: BOX.w * scale, h: BOX.h * scale }), [spots, round, scale]);
  const closest = Math.min(...cells.map((c) => c.apart)); // 큰 글씨에서도 보이는 동그라미끼리 겹치지 않게

  // 손가락을 떼지 않고 다음 점까지 그어도 이어진다 (엉뚱한 점을 지나가는 것은 틀린 것으로 치지 않는다)
  const sheet = useRef<HTMLDivElement>(null);
  const slide = (e: PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0 || linkedNow.current >= total || !sheet.current) return;
    const r = sheet.current.getBoundingClientRect();
    const q = spots[linkedNow.current];
    if (Math.hypot(e.clientX - r.left - q.x * scale, e.clientY - r.top - q.y * scale) < Math.min(DOT, cells[linkedNow.current].apart) / 2) link();
  };

  const name = (n: number) => formatNumber(n);
  const skip = round.step > 1;
  const before = linked > 0 ? numberAt(round, linked - 1) : null;
  const text = done
    ? t(`dots.found.${round.picture}`)
    : slips > 0 && before !== null
      ? t(skip ? 'dots.moreSkip' : 'dots.more', { n: name(before), step: name(round.step) })
      : t(skip ? 'dots.askSkip' : 'dots.ask', { n: name(round.start), step: name(round.step) });

  const dot = (n: number, i: number) => {
    const on = i < linked; // 차례에 없는 수는 맨 뒤에 있어 이어지지 않는다
    const lit = glow && i === linked;
    const { left, top, width, height, at, shape } = cells[i];
    return (
      <button
        key={n}
        type="button"
        data-dot={n}
        data-dot-on={on ? '' : undefined}
        data-dot-glow={lit ? '' : undefined}
        aria-label={t(on ? 'dots.a11y.linked' : 'dots.a11y.dot', { n: name(n) })}
        onClick={() => press(n)}
        style={{ left, top, width, height, clipPath: `polygon(${shape.map((v) => `${v.x.toFixed(2)}px ${v.y.toFixed(2)}px`).join(', ')})` }}
        className="tap tap-cell absolute touch-none font-bold leading-none text-bark"
      >
        {lit && <span aria-hidden="true" className="absolute animate-pulse rounded-full bg-sun" style={{ left: at.x - DOT / 2, top: at.y - DOT / 2, width: DOT, height: DOT }} />}
        {/* 가운데 맞춤은 겉 상자가, 흔들림은 안의 동그라미가: 누르는 자리는 흔들려도 그대로다 */}
        <span className="absolute flex h-0 w-0 items-center justify-center" style={{ left: at.x, top: at.y }}>
          <span
            data-dot-face=""
            style={{ width: `min(2.5rem, ${closest - 1}px)`, height: `min(2.5rem, ${closest - 1}px)`, fontSize: `min(1.15rem, ${closest / 2}px)` }}
            className={`tap-face flex shrink-0 items-center justify-center rounded-full border-[3px] ${on ? 'border-bark/60 bg-apricot' : lit ? 'border-bark/70 bg-cream' : 'border-bark/35 bg-cream'} ${shaken?.n === n ? 'animate-shake' : ''}`}
          >
            {name(n)}
          </span>
        </span>
      </button>
    );
  };

  return (
    <AppShell background={SKY} fit>
      <ScreenHeader title={t('dots.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-dots-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(ROUNDS) })}
          </p>
          {!done && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, slips)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : slips > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || slips > 0 || index === 0} tapReads say={done ? [t('math.rightPrefix')] : []} soon={[t('math.rightPrefix')]} />
        </div>
        <section className="flex min-h-[150px] flex-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-1 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div ref={boardRef} data-dots-board={round.picture} data-dots-linked={linked} data-dots-state={done ? 'done' : 'play'} className="flex min-h-0 min-w-0 flex-1 touch-none select-none items-center justify-center" onPointerMove={slide}>
            <div ref={sheet} role="group" aria-label={done ? t(`dots.pictures.${round.picture}`) : t('dots.a11y.board')} className="relative shrink-0" style={{ width: BOX.w * scale, height: BOX.h * scale }}>
              <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} width={BOX.w * scale} height={BOX.h * scale} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-visible ${done ? 'animate-pop' : ''}`}>
                {done ? <PictureArt id={round.picture} /> : linked > 1 && <polyline data-dots-line="" points={points(spots.slice(0, linked))} fill="none" stroke="#C65F55" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
              {!done && [...spots.map((_, i) => numberAt(round, i)), ...round.extras.map((e) => e.n)].map(dot)}
            </div>
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(misses.current)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <BigButton
              size="lg"
              variant="soft"
              className="w-full"
              data-dots-clear=""
              disabled={linked === 0}
              onClick={() => {
                linkedNow.current = 0;
                setLinked(0);
                setSlips(0);
                setHinted(false);
              }}
            >
              <RotateCcw size={24} aria-hidden />
              {t('dots.clear')}
            </BigButton>
          )}
        </div>
      </div>
    </AppShell>
  );
}
