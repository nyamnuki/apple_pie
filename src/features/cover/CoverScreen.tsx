import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import TriedMark, { TRIED } from '../../components/TriedMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { assetUrl } from '../../data/assets/assetRegistry';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { COVER_KEY, ROUNDS, answerOf, coverRounds, nextStage, readStage, writeStage, type CoverRound } from './cover';

// 바구니 속 도토리 (cover.ts). 달빛 숲 놀이 목록 아래에서 연다.
// 안내 문장은 글로만 보이고, 소리는 이미 녹음된 말(수 이름, '맞아요!')만 쓴다.

const WOODS = 'bg-gradient-to-b from-apricot/45 via-cream to-wheat';

export default function CoverScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('cover', COVER_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<CoverRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<CoverRound>('cover', stage, () => coverRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(coverRounds(stage), back.current, answerOf), [stage, game]);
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
    rememberMissed('cover', next, next >= stage ? missed.current : []);
    noteBonus('cover');
    noteBonusScore('cover', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <CoverExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={WOODS} fit part="end">
        <ScreenHeader title={t('cover.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="momo" expression="happy" bounce="cheer" text={`${t('cover.done')}${result.up ? ` ${t('cover.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 가른 수 다섯 개 */}
          <ul data-cover-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={t('cover.a11y.sum', { a: r.shown, b: answerOf(r), n: r.total })} className="rounded-2xl border-2 border-bark/15 bg-cream p-1">
                <svg viewBox="36 0 128 56" width="96" height="42" aria-hidden="true">
                  <Bond total={r.total} shown={r.shown} hidden={answerOf(r)} />
                </svg>
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="cover">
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

  return <Covered key={`${game}-${index}`} round={rounds[index]} index={index} onBack={onBack} onNext={finishRound} />;
}

// 보기: 도토리 다섯 개, 두 개를 바구니에, 빈칸, 바구니에서 나온 두 개
const FIVE: CoverRound = { total: 5, shown: 3, choices: [] };
const COVER_TIMES = [1500, 1600, 2000, 2600];
function CoverExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(COVER_TIMES);
  return (
    <Example title={t('cover.title')} text={t('cover.example')} label={t('cover.example')} background={WOODS} onBack={onBack} onStart={onStart}>
      <Scene round={FIVE} covered={scene > 0} slots={scene === 2} done={scene === 3} />
    </Example>
  );
}

function Covered({ round, index, onBack, onNext }: { round: CoverRound; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [covered, setCovered] = useState(false); // 바구니에 담았는지 (담기 전에는 모두 보인다)
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false); // 전체만큼의 칸에 남은 도토리를 담아 본다: 빈칸이 담은 수
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const answer = answerOf(round);
  const num = formatNumber;

  const choose = (c: number) => {
    if (done || wrong.includes(c)) return;
    if (c === answer) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, c];
    setWrong(tried);
    // 두 번 틀리면 바구니에서 꺼내 같이 본다
    if (tried.length >= 2) setDone('together');
  };

  const whole = t('cover.whole', { a: num(round.shown), b: num(answer), n: num(round.total) });
  const total = t('cover.total', { n: num(round.total) });
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${whole}` : !covered ? t('cover.look', { total }) : hinted ? t('cover.hint') : wrong.length > 0 ? t('cover.again', { n: num(round.total) }) : t('cover.ask');
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : covered || index === 0 ? [] : [total];
  const slots = hinted || wrong.length > 0;

  return (
    <AppShell background={WOODS} fit>
      <ScreenHeader title={t('cover.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-cover-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {covered && !done && !slots && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="momo" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || (!covered && index === 0)} tapReads brief={!covered && index > 0} say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), whole]} />
        </div>
        <section className="flex min-h-[170px] flex-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div
            role="img"
            aria-label={done ? whole : covered ? t(slots ? 'cover.a11y.slots' : 'cover.a11y.covered', { a: num(round.shown), n: num(round.total) }) : t('cover.a11y.all', { n: num(round.total) })}
            data-cover-board={round.total}
            data-cover-state={done ? 'done' : covered ? 'covered' : 'look'}
            className="flex min-h-0 w-full flex-1 items-center justify-center"
          >
            <Scene round={round} covered={covered} slots={slots} done={done !== null} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && wrong.length === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : !covered ? (
            <BigButton
              size="lg"
              variant="apricot"
              className="w-full"
              data-cover-now=""
              onClick={() => {
                play.place();
                setCovered(true);
              }}
            >
              {t('cover.cover')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-4 gap-2">
              {round.choices.map((c) => (
                <BigButton key={c} size="lg" variant="soft" className={`!px-1 !text-[min(1.875rem,8.5vw,32px)] ${wrong.includes(c) ? TRIED : ''}`} disabled={wrong.includes(c)} aria-label={num(c)} data-cover-choice={c} onClick={() => choose(c)}>
                  {wrong.includes(c) && <TriedMark />}
                  {num(c)}
                </BigButton>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const INK = '#6B5444';

function Ring({ x, y, text, fill }: { x: number; y: number; text: number | string; fill: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r="12.5" fill={fill} stroke={INK} strokeWidth="2" />
      <text x={x} y={y + 5.6} textAnchor="middle" fontSize="16" fontWeight="700" fill="#59483C">
        {text}
      </text>
    </g>
  );
}

// 놀이판 그림: 넣기 전에는 도토리 전체, 넣은 뒤에는 가르기 그림과 남은 도토리와 바구니
export function Scene({ round, covered, slots, done }: { round: CoverRound; covered: boolean; slots: boolean; done: boolean }) {
  return (
    <svg viewBox="0 0 200 140" className="h-full max-h-[340px] w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {covered ? (
        <>
          <Bond total={round.total} shown={round.shown} hidden={done ? answerOf(round) : null} />
          <Acorns n={round.shown} slots={slots && !done ? round.total : 0} x={7} y={60} cell={17} />
          {done && <Acorns n={answerOf(round)} x={108} y={60} cell={17} pop />}
          <Basket empty={done} />
        </>
      ) : (
        <>
          <Ring x={100} y={15} text={round.total} fill="#F8DD8A" />
          {round.total <= 10 ? (
            <Acorns n={round.total} x={35} y={50} cell={26} />
          ) : (
            <>
              <Acorns n={10} x={9} y={58} cell={17.5} />
              <Acorns n={round.total - 10} x={104} y={58} cell={17.5} />
            </>
          )}
        </>
      )}
    </svg>
  );
}

// 가르기 그림: 위에 전체, 아래에 두 부분
function Bond({ total, shown, hidden }: { total: number; shown: number; hidden: number | null }) {
  return (
    <g data-cover-bond={`${total}=${shown}+${hidden ?? '?'}`}>
      <path d="M100 15 L52 41 M100 15 L148 41" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <Ring x={100} y={15} text={total} fill="#F8DD8A" />
      <Ring x={52} y={41} text={shown} fill="#FFF5DF" />
      <Ring x={148} y={41} text={hidden ?? '?'} fill={hidden === null ? '#F3C6D2' : '#FFF5DF'} />
    </g>
  );
}

// 도토리를 한 줄에 다섯씩. slots: 이만큼의 칸을 두고 남는 칸은 점선으로
function Acorns({ n, slots = 0, x, y, cell, pop = false }: { n: number; slots?: number; x: number; y: number; cell: number; pop?: boolean }) {
  return (
    <>
      {Array.from({ length: Math.max(n, slots) }, (_, i) => {
        const left = x + (i % 5) * cell;
        const top = y + Math.floor(i / 5) * cell;
        return i < n ? (
          <image key={i} data-cover-acorn="" href={assetUrl('items/acorn.png')} x={left + 0.5} y={top + 0.5} width={cell - 1} height={cell - 1} className={pop ? 'animate-pop' : undefined} style={pop ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined} />
        ) : (
          <circle key={i} data-cover-slot="" cx={left + cell / 2} cy={top + cell / 2} r={cell / 2 - 1.8} fill="#F3C6D2" fillOpacity="0.45" stroke={INK} strokeWidth="1.4" strokeDasharray="3 2.4" />
        );
      })}
    </>
  );
}

// 속이 안 보이는 바구니. 도토리를 꺼내면 작아져 오른쪽 아래로 비킨다
function Basket({ empty }: { empty: boolean }) {
  return (
    <g data-cover-basket={empty ? 'empty' : 'full'} transform={empty ? 'translate(120 100) scale(0.36)' : 'translate(106 58)'}>
      <path d="M18 24 Q44 -14 70 24" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M4 26 L14 74 Q44 82 74 74 L84 26 Z" fill="#C98B5E" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M7 42 H81 M11 59 H77 M22 28 L28 77 M44 28 V79 M66 28 L60 77" stroke={INK} strokeOpacity="0.45" strokeWidth="2" fill="none" />
      <rect x="0" y="20" width="88" height="11" rx="5.5" fill="#E3B98C" stroke={INK} strokeWidth="2.5" />
      {!empty && (
        <g className="animate-pop" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <circle cx="44" cy="54" r="16" fill="#FFF5DF" stroke={INK} strokeWidth="2.5" />
          <text x="44" y="62" textAnchor="middle" fontSize="23" fontWeight="700" fill="#59483C">
            ?
          </text>
        </g>
      )}
    </g>
  );
}
