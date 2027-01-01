import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { ArrowLeft, ArrowRight } from '../../components/icons';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { ROUNDS, STAGES, judge, nextStage, readStage, starTargets, ticks, writeStage, type StarStage, type Verdict } from './starLine';

// 별 걸기 (starLine.ts). 달빛 숲 놀이 목록 아래에서 연다.
// 줄을 누르거나 끌어 별을 놓고 (왼쪽·오른쪽 단추로 조금씩), '여기에 걸기'로 정한다.

export default function StarLineScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber } = useI18n();
  const { mathLevel } = useSound();
  const [stage, setStage] = useState(() => readStage(mathLevel));
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<number[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<number>('starLine', stage, () => starTargets(stage, mathLevel)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const targets = useMemo(() => withMissed(starTargets(stage, mathLevel), back.current, (n) => n), [stage, game]);
  const [index, setIndex] = useState(0);
  const firstTries = useRef(0);
  const [result, setResult] = useState<{ up: boolean; next: number } | null>(null);
  const { max } = STAGES[stage];

  const finishRound = (first: boolean) => {
    if (first) firstTries.current += 1;
    else missed.current.push(targets[index]);
    if (index + 1 < ROUNDS) {
      setIndex(index + 1);
      return;
    }
    const next = nextStage(stage, firstTries.current, mathLevel);
    writeStage(next);
    rememberMissed('starLine', next, next >= stage ? missed.current : []);
    noteBonus('starLine');
    noteBonusScore('starLine', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (result) {
    return (
      <AppShell background={SKY} fit part="end">
        <ScreenHeader title={t('starLine.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="momo" expression="happy" bounce="cheer" text={`${t('starLine.done')}${result.up ? ` ${t('starLine.moreNext')}` : ''}`} say={[t('starLine.done'), ...(result.up ? [t('starLine.moreNext')] : [])]} />
          {/* 오늘 건 별 다섯 개를 한 줄에 (이웃한 별의 숫자가 겹치지 않게 위아래로 번갈아) */}
          <div className="relative my-6 h-44 rounded-[2rem] border-2 border-bark/10 bg-cream/85" data-star-summary="">
            <Line max={max} shown={ticks(max).filter((x) => x.n === 0 || x.n === max)}>
              {[...targets]
                .sort((x, y) => x - y)
                .map((n, i) => (
                  <Hung key={n} pos={n / max} label={formatNumber(n)} low={i % 2 === 1} />
                ))}
            </Line>
          </div>
        </BonusEndPicture>
        <BonusEndButtons screen="starLine">
          <BigButton
            size="lg"
            variant="lavender"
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

  return <Round key={`${game}-${index}`} n={targets[index]} line={STAGES[stage]} index={index} onBack={onBack} onNext={finishRound} />;
}

const SKY = 'bg-gradient-to-b from-lavender/70 via-cream to-wheat';

function Round({ n, line, index, onBack, onNext }: { n: number; line: StarStage; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const { max } = line;
  const [pos, setPos] = useState<number | null>(null); // 별을 놓은 자리 0~1 (아직 안 놓았으면 null)
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState<Verdict | null>(null); // 방금 건 별이 어땠는지 (별을 다시 옮겨도 말은 그대로)
  const [hinted, setHinted] = useState(false); // 걸기 전에 스스로 본 힌트: 가운데 수, 가운데가 이미 있으면 눈금을 모두
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  const place = (p: number) => {
    if (!done) setPos(Math.max(0, Math.min(1, p)));
  };
  const nudge = (d: number) => place((pos ?? 0.5) + (pos === null ? 0 : d * 0.02));
  const hang = () => {
    if (pos === null || done) return;
    const v = judge(pos, n, max);
    setSaid(v);
    if (v === 'exact' || v === 'near') {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setTries(tries + 1);
    if (tries >= 1) setDone('together');
  };

  const num = formatNumber(n);
  const lines = done === 'together' ? [t('math.foundTogether'), t('starLine.here')] : done ? [t('math.rightPrefix'), t(said === 'exact' ? 'starLine.exact' : 'starLine.near')] : said ? [t(said === 'moreRight' ? 'starLine.moreRight' : 'starLine.moreLeft')] : [t(index === 0 ? 'starLine.intro' : 'starLine.ask')];
  const all = ticks(max);
  // 처음에는 양 끝만 (쉬운 단계는 가운데도). 한 번 멀면 가운데, 끝나면 모두
  const shown = done
    ? all
    : hinted && line.middle
      ? all.map((x) => ({ n: x.n, label: x.n === 0 || x.n === max / 2 || x.n === max }))
      : [0, ...(line.middle || hinted || tries > 0 ? [max / 2] : []), max].map((x) => ({ n: x, label: true }));

  return (
    <AppShell background={SKY} fit>
      <ScreenHeader title={t('starLine.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-star-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: formatNumber(index + 1), total: formatNumber(ROUNDS) })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said ? tries : 0)} waiting={!done} inPlay compact speaker="momo" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={lines.join(' ')} say={lines} soon={[t('math.rightPrefix'), t('starLine.exact'), t('starLine.near'), t('starLine.moreLeft'), t('starLine.moreRight'), t('math.foundTogether'), t('starLine.here'), t('starLine.ask')]} />
        </div>
        <section className="flex min-h-[200px] flex-1 flex-col items-center overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 pt-3 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          {/* 찾을 수 */}
          <p data-star-target={n} className="flex min-w-[4.5rem] items-center justify-center rounded-2xl border-2 border-bark/15 bg-lavender px-4 py-1 text-4xl font-bold leading-tight">
            {num}
          </p>
          <Track max={max} pos={pos} locked={done !== null} onPlace={place} onNudge={nudge}>
            <Line max={max} shown={shown.map((x) => ({ ...x, label: x.label || (done !== null && x.n === n) }))} mark={done ? n : null}>
              {/* 멀리 걸었던 별은 흐린 점선으로 남기고, 제자리에 노란 별 */}
              {pos !== null && done && said !== 'exact' && <Hung pos={pos} ghost />}
              {done ? <Hung pos={n / max} pop /> : pos !== null && <Hung pos={pos} />}
            </Line>
          </Track>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="flex gap-3">
              <BigButton variant="sky" className="!px-2 min-w-[56px] [@media(min-width:360px)_and_(min-height:501px)]:min-w-[64px]" aria-label={t('starLine.a11y.left')} onClick={() => nudge(-1)}>
                <ArrowLeft size={28} strokeWidth={3} aria-hidden />
              </BigButton>
              <BigButton size="lg" className="min-w-0 flex-1 !px-2 !text-[min(1.5rem,6.5vw)]" disabled={pos === null} data-star-hang="" onClick={hang}>
                {t('starLine.hang')}
              </BigButton>
              <BigButton variant="sky" className="!px-2 min-w-[56px] [@media(min-width:360px)_and_(min-height:501px)]:min-w-[64px]" aria-label={t('starLine.a11y.right')} onClick={() => nudge(1)}>
                <ArrowRight size={28} strokeWidth={3} aria-hidden />
              </BigButton>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 줄을 누르거나 끄는 넓은 자리 (놀이판의 남은 곳 전부). 줄의 양 끝은 안쪽으로 INSET 만큼 들어와 있다
const INSET = 34;

function Track({ max, pos, locked, onPlace, onNudge, children }: { max: number; pos: number | null; locked: boolean; onPlace: (p: number) => void; onNudge: (d: number) => void; children: ReactNode }) {
  const { t, formatNumber } = useI18n();
  const held = useRef(false);
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPlace((e.clientX - r.left - INSET) / (r.width - INSET * 2));
  };
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!d || locked) return;
    e.preventDefault();
    onNudge(d);
  };
  const percent = Math.round((pos ?? 0.5) * 100);
  return (
    <div
      role="slider"
      tabIndex={locked ? -1 : 0}
      aria-label={t('starLine.a11y.line', { max: formatNumber(max) })}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={pos === null ? t('starLine.a11y.empty') : `${formatNumber(percent)}%`}
      aria-disabled={locked}
      data-star-track=""
      onKeyDown={key}
      onPointerDown={(e) => {
        if (locked) return;
        held.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        at(e);
      }}
      onPointerMove={(e) => held.current && !locked && at(e)}
      onPointerUp={() => (held.current = false)}
      onPointerCancel={() => (held.current = false)}
      className="relative min-h-[110px] w-full flex-1 cursor-pointer touch-none select-none rounded-[2rem] [@media(max-height:500px)]:min-h-0"
    >
      {children}
    </div>
  );
}

// 두 나무 사이의 줄과 눈금. mark: 답 자리의 숫자를 크게
function Line({ max, shown, mark = null, children }: { max: number; shown: { n: number; label: boolean }[]; mark?: number | null; children?: ReactNode }) {
  const { formatNumber } = useI18n();
  return (
    <div className="pointer-events-none absolute inset-y-0" style={{ left: INSET, right: INSET }} aria-hidden="true">
      <Tree side="left" />
      <Tree side="right" />
      <div className="absolute -left-3 -right-3 top-[58%] h-[5px] -translate-y-1/2 rounded-full bg-oak" />
      {shown.map((x) => {
        // 답 숫자 바로 옆 숫자는 숨긴다 (좁은 화면에서 겹치지 않게)
        const crowded = mark !== null && x.n !== mark && Math.abs(x.n - mark) / max < (max > 10 ? 0.12 : 0.09);
        return (
          <span key={x.n} data-star-tick={x.n} className="absolute top-[58%] -translate-x-1/2" style={{ left: `${(x.n / max) * 100}%` }}>
            <span className={`mx-auto block w-[3px] -translate-y-1/2 rounded-full bg-bark ${x.label ? 'h-5' : 'h-3 opacity-60'}`} />
            {x.label && !crowded && <span className={`absolute left-1/2 top-3 -translate-x-1/2 font-bold leading-none ${x.n === mark ? 'text-[min(1.5rem,27px)] text-bark' : 'text-[min(1.125rem,20px)] text-bark'}`}>{formatNumber(x.n)}</span>}
          </span>
        );
      })}
      {children}
    </div>
  );
}

function Tree({ side }: { side: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 40 110" className="absolute bottom-0 h-full max-h-[150px]" width="40" preserveAspectRatio="xMidYMax meet" style={{ [side]: -INSET + 2 }}>
      <path d="M16 110 L18 40 L23 40 L25 110 Z" fill="#B9855A" fillOpacity="0.55" />
      <ellipse cx="20" cy="28" rx="17" ry="25" fill="#B3C58C" fillOpacity="0.6" />
    </svg>
  );
}

// 줄에 건 별 (줄 바로 위). ghost: 아까 걸었던 자리 / low: 숫자를 줄 아래에
function Hung({ pos, ghost = false, pop = false, label, low = false }: { pos: number; ghost?: boolean; pop?: boolean; label?: string; low?: boolean }) {
  return (
    <span data-star={ghost ? 'ghost' : 'on'} data-star-pos={pos.toFixed(3)} className="absolute top-[58%]" style={{ left: `${pos * 100}%` }}>
      <span className="absolute bottom-0 left-0 block -translate-x-1/2">
        <svg viewBox="0 0 24 34" width="44" height="62" className={`max-w-none ${pop ? 'animate-pop' : ''}`}>
          <path d="M12 34 V20" stroke="#8C6B52" strokeWidth="1.6" strokeDasharray={ghost ? '2 2' : undefined} />
          <path
            d="M12 1.8 C12.9 4 13.6 5.6 14.5 7.4 C16.4 7.6 18.2 7.8 20.2 8.1 C18.8 9.5 17.5 10.8 16.1 12.1 C16.5 14.1 16.8 16 17.1 18 C15.3 17 13.7 16.1 12 15.2 C10.3 16.1 8.6 17 6.9 18 C7.2 16 7.5 14.1 7.9 12.1 C6.5 10.8 5.2 9.5 3.8 8.1 C5.8 7.8 7.6 7.6 9.5 7.4 C10.4 5.6 11.1 4 12 1.8 Z"
            fill={ghost ? 'none' : '#F2C84B'}
            stroke="#6B5444"
            strokeWidth="1.3"
            strokeDasharray={ghost ? '2 1.6' : undefined}
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {label && <span className={`absolute left-0 -translate-x-1/2 text-xl font-bold leading-none text-bark ${low ? 'top-8' : 'top-3'}`}>{label}</span>}
    </span>
  );
}
