import { useMemo, useRef, useState, type PointerEvent } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import { RotateCcw, RotateCw } from '../../components/icons';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { ROUNDS, SET_CLOCK_KEY, START, clockRounds, hourAngle, judge, minuteAngle, minuteStep, nearestHand, nextStage, pointHand, readStage, sameTime, startOf, timeValue, turnHour, turnMinute, writeStage, type Hand, type Time, type Verdict } from './setClock';

// 시계 맞추기 (setClock.ts). 무지개 호수 놀이 목록 아래에서 연다.
// 소리는 이미 녹음된 말만 쓴다: 정각과 30분은 시각을 말해 주고, 5분 단위 시각은 글로만 (스피커를 누르면 기기 음성)

// 하나씩 바꾸는 단추: 두 묶음이 나란히 들어가는 폭에서는 더 넓게, 키 큰 화면에서는 더 높게
const STEP = '!min-h-[52px] !w-[48px] shrink-0 !px-0 !py-0 [@media(min-width:360px)_and_(max-width:389px)_and_(min-height:501px)]:!w-[56px] [@media(min-width:390px)_and_(min-height:501px)]:!w-[64px] [@media(min-width:740px)_and_(max-height:500px)]:!w-[56px] [@media(min-height:701px)]:!min-h-[60px] [@media(max-height:600px)]:!min-h-[48px]';
const LAKE = 'bg-gradient-to-b from-lavender/55 via-cream to-wheat';
// 짧은바늘과 '몇 시', 긴바늘과 '몇 분'은 같은 색
const SHORT = '#B0432F';
const LONG = '#2B6796';

export default function SetClockScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('setClock', SET_CLOCK_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<Time[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<Time>('setClock', stage, () => clockRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(clockRounds(stage), back.current, timeValue), [stage, game]);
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
    rememberMissed('setClock', next, next >= stage ? missed.current : []);
    noteBonus('setClock');
    noteBonusScore('setClock', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <ClockExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={LAKE} fit part="end">
        <ScreenHeader title={t('setClock.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('setClock.done')}${result.up ? ` ${t('setClock.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 맞춘 시계 다섯 개 */}
          <ul data-set-clock-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="flex flex-col items-center gap-1 rounded-2xl border-2 border-bark/15 bg-cream px-3 py-2 text-lg font-bold">
                <Clock time={r} className="h-16 w-16" />
                <TimeText time={r} />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="setClock">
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

  return <Setting key={`${game}-${index}`} want={rounds[index]} stage={stage} index={index} onBack={onBack} onNext={finishRound} />;
}

// '3시 30분' (영어는 3:30). 색은 바늘과 같다
function useTimeParts(time: Time) {
  const { t, locale, formatNumber } = useI18n();
  const hour = t('setClock.hour', { h: formatNumber(time.hour) });
  // 한국어는 '3시', '3시 5분', 영어는 '3:00', '3:05'
  const minute = locale === 'ko' && time.minute === 0 ? '' : t('setClock.minute', { m: locale === 'ko' ? time.minute : String(time.minute).padStart(2, '0') });
  // 말풍선에서 읽는 한 문장: '3시 20분이에요!'
  const now = time.minute === 0 ? t('setClock.nowHour', { h: formatNumber(time.hour) }) : time.minute === 30 ? t('setClock.nowHalf', { h: formatNumber(time.hour) }) : t('setClock.nowMinute', { h: formatNumber(time.hour), m: locale === 'ko' ? time.minute : String(time.minute).padStart(2, '0') });
  return { hour, minute, text: `${hour}${minute}`, now };
}
function TimeText({ time }: { time: Time }) {
  const { hour, minute } = useTimeParts(time);
  return (
    <span className="whitespace-pre">
      <span style={{ color: SHORT }}>{hour}</span>
      <span style={{ color: LONG }}>{minute}</span>
    </span>
  );
}

// 보기: 3시를 보고 짧은바늘을 1, 2, 3으로 돌린다
const THREE: Time = { hour: 3, minute: 0 };
const TURN_TIMES = [1200, 800, 800, 2600];
function ClockExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const turned = useScenes(TURN_TIMES);
  return (
    <Example title={t('setClock.title')} text={t('setClock.example')} label={t('setClock.example')} background={LAKE} onBack={onBack} onStart={onStart}>
      <p aria-hidden="true" className="shrink-0 rounded-2xl border-2 border-bark/15 bg-cream px-4 py-1 text-[min(1.75rem,7vw)] font-bold leading-tight">
        <TimeText time={THREE} />
      </p>
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <Clock time={turnHour(START, turned)} right={turned === 3} className="h-full w-full" />
      </div>
    </Example>
  );
}

function Setting({ want, stage, index, onBack, onNext }: { want: Time; stage: number; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const step = minuteStep(stage);
  const from = startOf(want);
  const later = want.after !== undefined; // '1시간 뒤' 문제
  const [now, setNow] = useState<Time>(from);
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState<Exclude<Verdict, 'right'> | null>(null); // 방금 확인했을 때 다시 볼 바늘 (돌리면 처음 말로)
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  const move = (next: Time) => {
    if (done || sameTime(next, now)) return;
    play.place();
    setNow(next);
    setSaid(null);
  };
  // 틀린 뒤에는 고치기 전까지 누를 수 없다: 연달아 두 번 눌러도 한 번 틀린 것
  const check = () => {
    const v = judge(now, want);
    if (v === 'right') {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setSaid(v);
    setTries(tries + 1);
    // 두 번 틀리면 바늘을 맞춰 보여 주며 같이 찾는다
    if (tries >= 1) {
      setNow(want);
      setDone('together');
    }
  };

  // 바늘을 손가락으로 돌리기
  const face = useRef<HTMLDivElement>(null);
  const held = useRef<Hand | null>(null);
  const aim = (e: PointerEvent) => {
    const r = face.current!.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    const unit = Math.min(r.width, r.height) / 200; // 시계 그림의 한 칸
    return { angle: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, from: Math.hypot(x, y) / unit };
  };
  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (done) return;
    const { angle, from } = aim(e);
    if (from < 8 || from > 100) return;
    held.current = nearestHand(now, angle, from > 40, step);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    move(pointHand(now, held.current, angle, step, later));
  };
  const turn = (e: PointerEvent<HTMLDivElement>) => {
    if (held.current) move(pointHand(now, held.current, aim(e).angle, step, later));
  };
  const drop = () => {
    held.current = null;
  };

  const target = useTimeParts(want);
  const shown = useTimeParts(now);
  const start = useTimeParts(from);
  const wait = want.after === undefined ? '' : want.after < 60 ? t('setClock.waitMinutes', { m: num(want.after) }) : want.after === 60 ? t('setClock.waitHour') : t('setClock.waitHours', { h: num(want.after / 60) });
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${t('setClock.exact', { now: target.now })}` : said ? t(said === 'swap' ? 'setClock.swap' : `setClock.${said}Again`) : hinted ? t(`setClock.hint${stage as 0 | 1 | 2 | 3}`) : later ? t('setClock.askLater', { now: start.now, wait }) : t('setClock.ask', { now: target.now });
  // 첫 문제와 '1시간 뒤' 문제는 묻는 말을 모두, 나머지는 몇 시인지만 저절로 읽는다
  const whole = index === 0 || later || hinted;
  const say = done ? [prefix] : said ? [t('math.tryAgain')] : whole ? [] : [target.now];

  const stepper = (hand: Hand, by: number) => (
    <div role="group" aria-label={t(`setClock.a11y.${hand}`)} className="flex min-w-0 flex-1 items-center justify-between rounded-3xl bg-cream/80 p-[2px] ring-2 ring-bark/10">
      {([-1, 1] as const).map((d) => (
        <BigButton key={d} variant="soft" className={`${STEP} ${d === 1 ? 'order-3' : ''}`} aria-label={t(`setClock.a11y.${d === 1 ? 'forward' : 'back'}`)} data-clock-turn={`${hand}${d === 1 ? '+' : '-'}`} onClick={() => move(hand === 'hour' ? turnHour(now, d) : turnMinute(now, d * by, later))}>
          {d === 1 ? <RotateCw size={26} aria-hidden /> : <RotateCcw size={26} aria-hidden />}
        </BigButton>
      ))}
      <svg viewBox="0 0 44 14" className="order-2 h-[14px] w-[40px] min-w-0 shrink" aria-hidden="true">
        <path d={hand === 'hour' ? 'M12 7 H31' : 'M4 7 H40'} stroke={hand === 'hour' ? SHORT : LONG} strokeWidth={hand === 'hour' ? 9 : 5} strokeLinecap="round" />
      </svg>
    </div>
  );

  return (
    <AppShell background={LAKE} fit>
      <ScreenHeader title={t('setClock.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-set-clock-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said ? tries : 0)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={text} asked={whole} tapReads brief={!done && said === null && !whole} say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), t('setClock.exact', { now: target.now })]} />
        </div>
        <section className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0 [@media(max-height:500px)]:!p-1.5">
          {/* 맞출 시각. 옆으로 돌린 폰에서도 시계 위에 둔다: 옆에 두면 '2시간 뒤' 문제에서 시계가 아주 작아졌다 (2027-01-02) */}
          <p data-clock-want={`${want.hour}:${want.minute}`} className="shrink-0 rounded-2xl border-2 border-bark/15 bg-cream px-4 py-1 text-center text-[min(1.75rem,7vw)] font-bold leading-tight [@media(max-height:500px)]:!py-0 [@media(max-height:500px)]:!text-xl">
            {later && !done ? (
              <span className="flex flex-wrap items-center justify-center gap-x-2 text-[min(1.375rem,5.6vw)] [@media(max-height:500px)]:!text-lg">
                <TimeText time={from} />
                <span data-clock-wait={want.after} className="flex items-center gap-1">
                  <RotateCw size={22} aria-hidden /> {t('setClock.later', { wait })}
                </span>
              </span>
            ) : (
              <TimeText time={want} />
            )}
          </p>
          <div
            ref={face}
            role="img"
            aria-label={t('setClock.a11y.clock', { time: shown.text })}
            data-clock-now={`${now.hour}:${now.minute}`}
            data-clock-state={done ?? 'open'}
            className={`flex min-h-0 w-full min-w-0 flex-1 touch-none select-none items-center justify-center self-stretch ${done ? '' : 'cursor-grab'}`}
            onPointerDown={grab}
            onPointerMove={turn}
            onPointerUp={drop}
            onPointerCancel={drop}
          >
            <Clock time={now} right={done !== null} marks={step === 5 && (hinted || tries > 0)} look={said === 'hour' || said === 'minute' ? said : null} className="h-full w-full" />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              <div className="flex gap-2">
                {stepper('hour', 0)}
                {step > 0 && stepper('minute', step)}
              </div>
              <BigButton variant="apricot" className="w-full [@media(min-height:336px)_and_(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]" data-clock-check="" disabled={said !== null} onClick={check}>
                {t('setClock.check')}
              </BigButton>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const spot = (deg: number, r: number) => ({ x: 100 + Math.sin((deg * Math.PI) / 180) * r, y: 100 - Math.cos((deg * Math.PI) / 180) * r });

// 시계. marks: 숫자마다 몇 분인지 (5, 10, 15…). look: 다시 볼 바늘을 굵은 테두리로
export function Clock({ time, right = false, marks = false, look = null, className }: { time: Time; right?: boolean; marks?: boolean; look?: Hand | null; className?: string }) {
  const hand = (kind: Hand) => {
    const tip = spot(kind === 'hour' ? hourAngle(time) : minuteAngle(time), kind === 'hour' ? 34 : 51);
    const width = kind === 'hour' ? 10 : 6;
    return (
      <g data-clock-look={look === kind ? kind : undefined}>
        {look === kind && <path d={`M100 100 L${tip.x} ${tip.y}`} stroke="#F2C14E" strokeWidth={width + 12} strokeLinecap="round" />}
        <path d={`M100 100 L${tip.x} ${tip.y}`} stroke={kind === 'hour' ? SHORT : LONG} strokeWidth={width} strokeLinecap="round" />
      </g>
    );
  };
  return (
    <svg viewBox="0 0 200 200" className={className} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <circle cx="100" cy="100" r="96" fill={right ? '#B9CF8E' : '#B9855A'} stroke="#6B5444" strokeWidth="3" />
      <circle cx="100" cy="100" r="84" fill="#FFF8EA" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = spot(i * 6, i % 5 === 0 ? 76 : 79);
        const b = spot(i * 6, 83);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#6B5444" strokeOpacity={i % 5 === 0 ? 0.8 : 0.35} strokeWidth={i % 5 === 0 ? 3 : 1.4} />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const p = spot((i + 1) * 30, 62);
        const m = spot((i + 1) * 30, 90);
        return (
          <g key={i} textAnchor="middle" fontWeight="700">
            <text x={p.x} y={p.y + 6.5} fontSize="19" fill="#59483C">
              {i + 1}
            </text>
            {marks && (
              <>
                <circle cx={m.x} cy={m.y} r="9.5" fill="#FFF8EA" stroke={LONG} strokeWidth="1.5" />
                <text data-clock-mark="" x={m.x} y={m.y + 4} fontSize="11" fill={LONG}>
                  {((i + 1) * 5) % 60}
                </text>
              </>
            )}
          </g>
        );
      })}
      {hand('minute')}
      {hand('hour')}
      <circle cx="100" cy="100" r="7" fill="#F5D0AD" stroke="#6B5444" strokeWidth="2" />
    </svg>
  );
}
