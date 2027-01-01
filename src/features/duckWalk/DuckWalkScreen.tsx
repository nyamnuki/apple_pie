import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import { RotateCcw } from '../../components/icons';
import HintButton from '../math/components/HintButton';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { isNewAsk } from '../bonus/newAsk';
import Example, { useScenes } from '../bonus/Example';
import { ArrowArt, WalkBoard } from './WalkArt';
import { DIRS, DUCK_WALK_KEY, LONGEST, ROUNDS, answerPath, nextStage, readStage, roundValue, runsOf, walk, walkRounds, writeStage, type Dir, type Stop, type WalkRound } from './duckWalk';

// 아기 오리 길 찾기 (duckWalk.ts). 무지개 호수 놀이 목록 아래에서 연다.

const LAKE = 'bg-gradient-to-b from-sky/50 via-cream to-wheat';
const STEP_MS = 380; // 오리가 한 칸 걷는 시간

export default function DuckWalkScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('duckWalk', DUCK_WALK_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<WalkRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<WalkRound>('duckWalk', stage, () => walkRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(walkRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('duckWalk', next, next >= stage ? missed.current : []);
    noteBonus('duckWalk');
    noteBonusScore('duckWalk', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <WalkExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={LAKE} fit part="end">
        <ScreenHeader title={t('duckWalk.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('duckWalk.done')}${result.up ? ` ${t('duckWalk.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 찾은 길 다섯 개 */}
          <ul data-walk-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => {
              const path = answerPath(r)!;
              return (
                <li key={i} aria-label={t('duckWalk.steps', { n: num(path.length) })} className="rounded-2xl border-2 border-bark/15 bg-cream p-1">
                  <WalkBoard round={r} duck={r.goal} trail={walk(r, path).cells} home className="h-20 w-24" />
                </li>
              );
            })}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="duckWalk">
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

  return <Walking key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => r.apple >= 0)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 놓은 화살표: 같은 쪽끼리 묶어 몇 칸인지 함께
function Queue({ dirs }: { dirs: readonly Dir[] }) {
  const { t, formatNumber: num } = useI18n();
  const runs = runsOf(dirs);
  return (
    <ol aria-label={t('duckWalk.a11y.queue')} data-walk-queue={dirs.join(' ')} className="flex min-h-[40px] w-full shrink-0 flex-wrap items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-bark/25 px-1 py-0.5">
      {runs.map((r, i) => (
        <li key={i} aria-label={t(`duckWalk.go.${r.dir}`, { n: num(r.n) })} className="flex items-center rounded-xl bg-cream px-1 text-lg font-bold leading-tight ring-1 ring-bark/20">
          <ArrowArt dir={r.dir} className="h-6 w-6" />
          {num(r.n)}
        </li>
      ))}
    </ol>
  );
}

// 보기: 오른쪽 두 칸, 아래로 한 칸을 놓고 걸어간다
const SHOWN: WalkRound = { cols: 3, rows: 2, start: 0, goal: 5, rocks: [], apple: -1 };
const SHOWN_DIRS: Dir[] = ['right', 'right', 'down'];
const SHOWN_TIMES = [1100, 800, 800, 1200, 500, 500, 2600];
function WalkExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  const { cells } = walk(SHOWN, SHOWN_DIRS.slice(0, Math.max(0, scene - 3)));
  return (
    <Example title={t('duckWalk.title')} text={t('duckWalk.example')} label={t('duckWalk.example')} background={LAKE} onBack={onBack} onStart={onStart}>
      <WalkBoard round={SHOWN} duck={cells[cells.length - 1]} trail={cells} home={scene === 6} className="min-h-0 w-full flex-1" />
      <Queue dirs={SHOWN_DIRS.slice(0, scene)} />
    </Example>
  );
}

function Walking({ round, fresh, index, total, onBack, onNext }: { round: WalkRound; fresh: boolean; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const calm = useReduceMotion();
  const [dirs, setDirs] = useState<Dir[]>([]);
  const [tries, setTries] = useState(0);
  const [hinted, setHinted] = useState(false);
  const [said, setSaid] = useState<Exclude<Stop, 'home'> | null>(null); // 방금 걸었을 때 멈춘 까닭 (화살표를 고치면 처음 말로)
  const [going, setGoing] = useState<{ dirs: Dir[]; at: number; together: boolean } | null>(null); // 걷는 중: 몇 칸째인지
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  // 한 칸씩 걷고, 다 걸으면 어디에 왔는지 본다
  useEffect(() => {
    if (!going) return;
    const { cells, stop } = walk(round, going.dirs);
    const timer = setTimeout(() => {
      if (going.at < cells.length - 1) {
        play.place();
        setGoing({ ...going, at: going.at + 1 });
        return;
      }
      if (stop === 'home') {
        if (!going.together) play.correct();
        setGoing(null);
        setDone(going.together ? 'together' : 'found');
        return;
      }
      play.tryAgain();
      setTries(tries + 1);
      // 두 번 틀리면 같이 걷는다
      if (tries >= 1) {
        const path = answerPath(round)!;
        setDirs(path);
        setGoing({ dirs: path, at: 0, together: true });
        return;
      }
      setSaid(stop);
      if (stop === 'block') setDirs(going.dirs.slice(0, cells.length - 1)); // 막힌 화살표부터 뺀다
      setGoing(null);
    }, calm ? 60 : STEP_MS);
    return () => clearTimeout(timer);
    // play 는 소리 설정이 바뀔 때만 새로 생긴다: 걷는 도중에 시계를 다시 맞추지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [going]);

  const edit = (next: Dir[]) => {
    if (going || done) return;
    play.place();
    setDirs(next);
    setSaid(null);
  };

  const helped = hinted || tries > 0;
  const path = walk(round, dirs).cells; // 지금 놓은 화살표대로 갔을 때의 칸들
  const walked = going ? walk(round, going.dirs).cells.slice(0, going.at + 1) : done || said ? path : [];
  const duck = walked.length > 0 ? walked[walked.length - 1] : round.start;
  const trail = going || done || said ? walked : helped ? path : [];

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  // 걸어온 길을 말로: 많이 꺾었으면 모두 몇 칸인지만
  const runs = runsOf(dirs);
  const way = runs.length > 4 ? t('duckWalk.steps', { n: num(dirs.length) }) : runs.map((r) => t(`duckWalk.go.${r.dir}`, { n: num(r.n) })).join('! ');
  const text = done ? `${prefix} ${way}!` : said ? t(`duckWalk.stop.${said}`) : going ? t(going.together ? 'duckWalk.together' : 'duckWalk.going') : hinted && tries === 0 ? t('duckWalk.hint') : t(round.apple >= 0 ? 'duckWalk.askApple' : 'duckWalk.ask');
  const say = done ? [prefix] : said ? [t('math.tryAgain')] : [];

  return (
    <AppShell background={LAKE} fit>
      <ScreenHeader title={t('duckWalk.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-duck-walk-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !going && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said ? tries : 0)} waiting={!done && !going} inPlay compact speaker="lulu" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={text} asked={(hinted || fresh) && tries === 0 && !going} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div
            role="img"
            aria-label={t('duckWalk.a11y.board')}
            data-walk-board={JSON.stringify(round)}
            data-walk-state={done ?? (going ? 'going' : said ? 'stopped' : 'open')}
            className="flex min-h-0 w-full flex-1 items-center justify-center"
          >
            <WalkBoard round={round} duck={duck} trail={trail} eaten={walked.includes(round.apple)} home={done !== null} bump={said === 'block'} className="h-full w-full" />
          </div>
          <Queue dirs={going?.dirs ?? dirs} />
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && !helped)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid gap-2">
              <div role="group" aria-label={t('duckWalk.a11y.arrows')} className="grid grid-cols-4 gap-2">
                {DIRS.map((d) => (
                  <BigButton key={d} variant="soft" className="!min-h-[52px] [@media(min-height:701px)]:!min-h-[64px] min-w-0 !px-0 !py-0 [@media(max-height:500px)]:!min-h-[48px]" disabled={going !== null || dirs.length >= LONGEST} aria-label={t(`duckWalk.a11y.${d}`)} data-walk-arrow={d} onClick={() => edit([...dirs, d])}>
                    <ArrowArt dir={d} className="h-9 w-9" />
                  </BigButton>
                ))}
              </div>
              <div className="flex gap-2">
                <BigButton variant="soft" className="!min-h-[52px] [@media(min-height:701px)]:!min-h-[64px] !w-[64px] shrink-0 !px-0 !py-0 [@media(max-height:500px)]:!min-h-[48px]" disabled={going !== null || dirs.length === 0} aria-label={t('duckWalk.a11y.undo')} data-walk-undo="" onClick={() => edit(dirs.slice(0, -1))}>
                  <RotateCcw size={26} aria-hidden />
                </BigButton>
                <BigButton variant="apricot" className="!min-h-[52px] [@media(min-height:701px)]:!min-h-[64px] min-w-0 flex-1 !py-0 [@media(max-height:500px)]:!min-h-[48px]" disabled={going !== null || said !== null || dirs.length === 0} data-walk-go="" onClick={() => setGoing({ dirs, at: 0, together: false })}>
                  {t('duckWalk.start')}
                </BigButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
