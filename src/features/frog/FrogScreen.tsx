import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import TriedMark, { TRIED } from '../../components/TriedMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { countWord } from '../../services/speech/speech';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { FROG_KEY, ROUNDS, SIGNS, frogRounds, nextStage, readStage, roundId, sideText, signOf, valueOf, writeStage, type FrogRound, type Side, type Sign } from './frog';

// 개구리 입은 어느 쪽? (frog.ts). 햇살 들판 놀이 목록 아래에서 연다.
// 안내 문장은 글로만 보이고, 소리는 이미 녹음된 말(수 이름, '맞아요!')만 쓴다.

const MEADOW = 'bg-gradient-to-b from-sage/45 via-cream to-wheat';
const SIGN_KEY = { '>': 'left', '=': 'same', '<': 'right' } as const;

// 다시 낼 문제는 답(>, =, <)이 같고 크기가 비슷한 새 문제와 바꾼다: 세 답이 고르게 남는다
const sameKind = (r: FrogRound) => SIGNS.indexOf(signOf(r)) * 1000 + valueOf(r.a) + valueOf(r.b);

export default function FrogScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('frog', FROG_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 6판
  const missed = useRef<FrogRound[]>([]); // 이번 6판에서 한 번에 못 맞힌 문제
  const back = useBack<FrogRound>('frog', stage, () => frogRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(frogRounds(stage), back.current, sameKind), [stage, game]);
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
    rememberMissed('frog', next, next >= stage ? missed.current : []);
    noteBonus('frog');
    noteBonusScore('frog', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <FrogExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={MEADOW} fit part="end">
        <ScreenHeader title={t('frog.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('frog.done')}${result.up ? ` ${t('frog.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 비교한 수 여섯 쌍 */}
          <ul data-frog-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="flex items-center gap-2 rounded-2xl border-2 border-bark/15 bg-cream px-3 py-2 text-lg font-bold">
                {sideText(r.a, num)}
                <SignArt sign={signOf(r)} size={30} label={t(`frog.a11y.${SIGN_KEY[signOf(r)]}`)} />
                {sideText(r.b, num)}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="frog">
          <BigButton
            size="lg"
            variant="apricot"
            onClick={() => {
              // 새 6판은 방금 정한 다음 단계로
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

  return <Compare key={`${game}-${index}`} round={rounds[index]} stage={stage} index={index} onBack={onBack} onNext={finishRound} />;
}

// 보기: 두 수가 나오고, 개구리 입이 큰 수 쪽으로 열린다 (7과 4, 3과 8, 5와 5)
const SHOWN: FrogRound[] = [
  { a: [7], b: [4] },
  { a: [3], b: [8] },
  { a: [5], b: [5] },
];
const SHOWN_TIMES = [1100, 2200, 1100, 2200, 1100, 2200];
function FrogExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  const round = SHOWN[Math.floor(scene / 2)];
  return (
    <Example title={t('frog.title')} text={t('frog.example')} label={t('frog.example')} background={MEADOW} onBack={onBack} onStart={onStart}>
      <Scene round={round} sign={scene % 2 ? signOf(round) : null} pictures />
    </Example>
  );
}

function Compare({ round, stage, index, onBack, onNext }: { round: FrogRound; stage: number; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<Sign[]>([]);
  const [hinted, setHinted] = useState(false); // 두 수만큼의 그림을 보여 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const answer = signOf(round);
  const pictures = stage === 0 || hinted || wrong.length > 0 || done !== null;

  const choose = (s: Sign) => {
    if (done || wrong.includes(s)) return;
    if (s === answer) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, s];
    setWrong(tried);
    // 두 번 틀리면 남은 하나를 같이 본다
    if (tried.length >= 2) setDone('together');
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const meaning = answer === '=' ? t('frog.same') : t('frog.bigger', { n: num(Math.max(valueOf(round.a), valueOf(round.b))) });
  const look = t(stage === 1 || stage === 2 ? 'frog.bars' : 'frog.look');
  const text = done ? `${prefix} ${meaning}` : wrong.length > 0 ? `${t('frog.again')} ${look}` : hinted ? look : t('frog.ask');
  const plain = round.a.length === 1 && round.b.length === 1;
  const say = done ? [prefix] : wrong.length > 0 ? [t('math.tryAgain')] : hinted ? [] : [...(index === 0 ? [t('frog.ask')] : []), ...(plain ? [countWord(valueOf(round.a), locale), countWord(valueOf(round.b), locale)] : [])]; // 첫 문제에서는 무엇을 묻는지도
  const both = { a: sideText(round.a, num), b: sideText(round.b, num) };

  return (
    <AppShell background={MEADOW} fit>
      <ScreenHeader title={t('frog.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-frog-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!pictures && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), meaning]} />
        </div>
        <section className="flex min-h-[150px] flex-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="img" aria-label={done ? `${both.a}, ${both.b}. ${meaning}` : t('frog.a11y.board', both)} data-frog-board={roundId(round)} data-frog-state={done ?? 'open'} className="flex min-h-0 w-full flex-1 items-center justify-center">
            <Scene round={round} sign={done ? answer : null} pictures={pictures} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && wrong.length === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-3 gap-2">
              {SIGNS.map((s) => (
                <BigButton key={s} size="lg" variant="soft" className={`!px-1 !py-1 ${wrong.includes(s) ? TRIED : ''}`} disabled={wrong.includes(s)} aria-label={t(`frog.a11y.${SIGN_KEY[s]}`)} data-frog-choice={s} onClick={() => choose(s)}>
                  {wrong.includes(s) && <TriedMark picture />}
                  <SignArt sign={s} size={52} />
                </BigButton>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const INK = '#4F7A3A';

// 개구리 입: 두 턱이 그대로 부등호. 눈은 위턱 위에. 같으면 입을 다물어 등호
function Mouth({ sign }: { sign: Sign }) {
  if (sign === '=')
    return (
      <g data-frog-mouth="=">
        <path d="M-20 -7 H20 M-20 10 H20" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
        <Eye x={0} y={-17} />
      </g>
    );
  // '>' 는 왼쪽으로 벌린 입 (꼭짓점이 오른쪽)
  const d = sign === '>' ? 1 : -1;
  return (
    <g data-frog-mouth={sign}>
      <path d={`M${-19 * d} -19 L${17 * d} 1 L${-19 * d} 21`} stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Eye x={5 * d} y={-17} />
    </g>
  );
}
function Eye({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="7" fill="#FFFDF6" stroke={INK} strokeWidth="2.5" />
      <circle cx={x} cy={y} r="2.8" fill="#3F342C" />
    </>
  );
}
export function SignArt({ sign, size, label }: { sign: Sign; size: number; label?: string }) {
  return (
    <svg viewBox="-30 -29 60 58" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <Mouth sign={sign} />
    </svg>
  );
}

// 놀이판: 왼쪽 수, 개구리, 오른쪽 수. 그림을 보일 때는 수 아래에 그 수만큼
export function Scene({ round, sign, pictures }: { round: FrogRound; sign: Sign | null; pictures: boolean }) {
  return (
    <svg viewBox="0 0 300 150" className="h-full max-h-[320px] w-full" aria-hidden="true">
      <Card x={0} side={round.a} pictures={pictures} />
      <Card x={184} side={round.b} pictures={pictures} />
      <g transform={`translate(150 ${pictures ? 40 : 75})`}>
        {sign ? (
          <Mouth sign={sign} />
        ) : (
          <>
            <circle r="21" fill="#F3C6D2" stroke="#6B5444" strokeWidth="2.5" />
            <text y="10" textAnchor="middle" fontSize="28" fontWeight="700" fill="#59483C">
              ?
            </text>
          </>
        )}
      </g>
    </svg>
  );
}

function Card({ x, side, pictures }: { x: number; side: Side; pictures: boolean }) {
  const size = side.length === 1 ? 46 : 33;
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="2" y="2" width="112" height="146" rx="18" fill="#FFF5DF" stroke="#6B5444" strokeWidth="2.5" />
      <text x="58" y={(pictures ? 38 : 75) + size * 0.35} textAnchor="middle" fontSize={size} fontWeight="700" fill="#59483C">
        {side.join(' + ')}
      </text>
      {pictures && <Blocks side={side} />}
    </g>
  );
}

// 그 수만큼의 그림: 10개씩 긴 막대, 낱개는 한 줄에 셋씩 (한 자리 수와 더하기는 다섯씩 점으로)
function Blocks({ side }: { side: Side }) {
  const n = valueOf(side);
  if (side.length === 2 || n < 10) {
    return (
      <g data-frog-dots={n}>
        {Array.from({ length: n }, (_, i) => (
          <circle key={i} cx={20 + (i % 5) * 19} cy={78 + Math.floor(i / 5) * 18.5} r="7.4" fill={i < side[0] ? '#F2A65A' : '#8FB8E0'} stroke="#6B5444" strokeWidth="1.5" />
        ))}
      </g>
    );
  }
  const tens = Math.floor(n / 10);
  return (
    <g data-frog-bars={n} stroke="#6B5444" strokeWidth="1">
      {Array.from({ length: tens }, (_, i) => (
        <g key={i} transform={`translate(${9 + i * 7.6} 70)`}>
          <rect width="6.4" height="66" rx="1.5" fill="#F2A65A" />
          <path d="M0 6.6 H6.4 M0 13.2 H6.4 M0 19.8 H6.4 M0 26.4 H6.4 M0 33 H6.4 M0 39.6 H6.4 M0 46.2 H6.4 M0 52.8 H6.4 M0 59.4 H6.4" strokeWidth="0.6" />
        </g>
      ))}
      {Array.from({ length: n % 10 }, (_, i) => (
        <rect key={i} x={82 + (i % 3) * 9} y={129 - Math.floor(i / 3) * 9} width="7.4" height="7.4" rx="1.5" fill="#8FB8E0" />
      ))}
    </g>
  );
}
