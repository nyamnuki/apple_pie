import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { allRecorded } from '../../services/speech/pieces';
import { countWord } from '../../services/speech/speech';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { isNewAsk } from '../bonus/newAsk';
import Example, { useScenes } from '../bonus/Example';
import { CUBES_KEY, ROUNDS, cubeRounds, cubesOf, nextStage, readStage, roundValue, spotOf, topOf, totalOf, writeStage, type Base, type CubeRound, type Pile } from './cubes';

// 블록 더미 세기 (cubes.ts). 햇살 들판 놀이 목록 아래에서 연다.
// 안내 문장은 글로만 보이고, 소리는 이미 녹음된 말(수 이름, '맞아요!')만 쓴다.

const FIELD = 'bg-gradient-to-b from-sky/45 via-cream to-wheat';

export default function CubesScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('cubes', CUBES_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<CubeRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<CubeRound>('cubes', stage, () => cubeRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(cubeRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('cubes', next, next >= stage ? missed.current : []);
    noteBonus('cubes');
    noteBonusScore('cubes', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <CubesExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={FIELD} fit>
        <ScreenHeader title={t('cubes.title')} onBack={onBack} />
        <GuideBubble speaker="lulu" expression="happy" bounce="cheer" text={`${t('cubes.done')}${result.up ? ` ${t('cubes.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
        <BonusEndPicture>
          {/* 오늘 센 더미 다섯 개 */}
          <ul data-cubes-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} aria-label={t('cubes.a11y.total', { n: num(totalOf(r.pile)) })} className="flex items-center gap-2 rounded-2xl border-2 border-bark/15 bg-cream px-3 py-1 text-xl font-bold">
                <PileArt pile={r.pile} width={64} height={52} />
                {num(totalOf(r.pile))}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="cubes">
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

  return <Counting key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, (r) => r.ask)} index={index} onBack={onBack} onNext={finishRound} />;
}

// 보기: 뒤에 두 층, 앞에 한 층. 자리마다 몇 개인지 적고 모두 더한다
const SHOWN: Pile = [[2, 1], [1, 0]];
const SHOWN_TIMES = [1800, 2400, 2800];
function CubesExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  return (
    <Example title={t('cubes.title')} text={t('cubes.example')} label={t('cubes.example')} background={FIELD} onBack={onBack} onStart={onStart}>
      <PileArt pile={SHOWN} numbers={scene > 0} />
      <p className={`shrink-0 text-[min(1.75rem,7vw)] font-bold leading-tight ${scene < 2 ? 'invisible' : ''}`}>{`${num(2)} + ${num(1)} + ${num(1)} = ${num(4)}`}</p>
    </Example>
  );
}

function Counting({ round, fresh, index, onBack, onNext }: { round: CubeRound; fresh: boolean; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [wrong, setWrong] = useState<string[]>([]);
  const [hinted, setHinted] = useState(false); // 자리마다 쌓인 수를 적거나 윗면을 칠해 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const count = round.ask === 'count';
  const total = totalOf(round.pile);
  const answer = count ? String(total) : topOf(round.pile);

  const choose = (c: string) => {
    if (done || wrong.includes(c)) return;
    if (c === answer) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, c];
    setWrong(tried);
    if (tried.length >= 2) setDone('together'); // 두 번 틀리면 같이 본다
  };

  const helped = hinted || wrong.length > 0 || done !== null;
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const exact = count ? t('cubes.exact', { n: num(total) }) : t('cubes.exactTop');
  const text = done ? `${prefix} ${exact}` : helped ? t(count ? 'cubes.hint' : 'cubes.hintTop') : t(count ? 'cubes.ask' : 'cubes.askTop');
  const answerWord = countWord(total, locale);
  // 답을 말하는 문장이 녹음되어 있으면 말풍선이 이어 읽고, 없으면 답인 수만 녹음으로 말한다
  const say = done ? (allRecorded(exact, locale) || !count ? [prefix] : [prefix, answerWord]) : wrong.length > 0 ? [t('math.tryAgain')] : [];

  return (
    <AppShell background={FIELD} fit>
      <ScreenHeader title={t('cubes.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-cubes-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} asked={hinted || fresh} tapReads say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), exact, answerWord]} />
        </div>
        <section
          data-cubes-board={round.pile.map((c) => c.join('')).join('/')}
          data-cubes-ask={round.ask}
          data-cubes-state={done ?? 'open'}
          className="flex min-h-[150px] flex-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0"
        >
          <PileArt pile={round.pile} numbers={count && helped} tint={!count && helped} label={t('cubes.a11y.pile')} />
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && wrong.length === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : count ? (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-4 gap-2">
              {round.counts.map((c) => (
                <BigButton key={c} size="lg" variant="soft" className={`!px-1 !text-[min(1.875rem,8.5vw,32px)] ${wrong.includes(String(c)) ? 'line-through' : ''}`} disabled={wrong.includes(String(c))} aria-label={num(c)} data-cubes-choice={c} onClick={() => choose(String(c))}>
                  {num(c)}
                </BigButton>
              ))}
            </div>
          ) : (
            <div role="group" aria-label={t('math.a11y.choicesLabel')} className="grid grid-cols-3 gap-2">
              {round.tops.map((b, i) => (
                <BigButton key={b} variant="soft" className={`min-w-0 !px-1 !py-1 ${wrong.includes(b) ? 'opacity-50' : ''}`} disabled={wrong.includes(b)} aria-label={t('cubes.a11y.top', { n: num(i + 1) })} data-cubes-choice={b} onClick={() => choose(b)}>
                  <TopArt base={b} />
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
const LEFT = '#D98E4A'; // 왼쪽 앞면
const RIGHT = '#B9743A'; // 오른쪽 앞면
const TOP = '#F6C88B'; // 윗면
const MARK = '#8FC1E8'; // 칠해 준 윗면

const point = ([x, y]: [number, number]) => `${x.toFixed(2)},${y.toFixed(2)}`;
const face = (corners: [number, number, number][]) => corners.map((c) => point(spotOf(...c))).join(' ');

// 블록 더미. numbers: 자리마다 맨 위에 쌓인 개수를 적는다. tint: 위에서 보이는 면을 칠한다
function PileArt({ pile, numbers = false, tint = false, label, width, height }: { pile: Pile; numbers?: boolean; tint?: boolean; label?: string; width?: number; height?: number }) {
  const { formatNumber: num } = useI18n();
  const cubes = cubesOf(pile);
  const xs = cubes.flatMap((c) => [spotOf(c.x, c.y + 1, c.z)[0], spotOf(c.x + 1, c.y, c.z)[0]]);
  const ys = cubes.flatMap((c) => [spotOf(c.x, c.y, c.z + 1)[1], spotOf(c.x + 1, c.y + 1, c.z)[1]]);
  const [x0, y0, x1, y1] = [Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3];
  return (
    <svg
      viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
      {...(width ? { width, height } : { className: 'h-full max-h-[320px] min-h-0 w-full flex-1' })}
      preserveAspectRatio="xMidYMid meet"
      strokeLinejoin="round"
      stroke={INK}
      strokeWidth="1.3"
      data-cubes-pile={cubes.length}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {cubes.map(({ x, y, z, top }) => (
        <g key={`${x}-${y}-${z}`}>
          <polygon points={face([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]])} fill={LEFT} />
          <polygon points={face([[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]])} fill={RIGHT} />
          <polygon points={face([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]])} fill={tint && top ? MARK : TOP} />
        </g>
      ))}
      {numbers &&
        cubes
          .filter((c) => c.top)
          .map(({ x, y, z }) => {
            const [cx, cy] = spotOf(x + 0.5, y + 0.5, z + 1);
            return (
              <text key={`${x}-${y}`} x={cx} y={cy + 4.6} textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#4A3A2F" stroke="#FFF8EA" strokeWidth="2.4" paintOrder="stroke" data-cubes-height={z + 1}>
                {num(z + 1)}
              </text>
            );
          })}
    </svg>
  );
}

// 위에서 곧바로 내려다본 모양. 더미와 같은 쪽을 보고 있어 뒤쪽 모서리가 위로 온다
function TopArt({ base }: { base: Base }) {
  const cells = base.split('/').map((r) => [...r]);
  const s = 12;
  const at = (x: number, y: number): [number, number] => [(x - y) * s * Math.SQRT1_2, (x + y) * s * Math.SQRT1_2];
  const n = cells.length;
  const half = n * s * Math.SQRT1_2 + 1.5;
  return (
    <svg viewBox={`${-half} -1.5 ${half * 2} ${half * 2}`} className="h-[min(84px,13vh)] min-h-[44px] w-full" aria-hidden="true" stroke={INK} strokeWidth="1.1" strokeLinejoin="round">
      {cells.map((row, x) =>
        row.map((c, y) => <polygon key={`${x}-${y}`} points={[at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)].map(point).join(' ')} fill={c === '1' ? MARK : 'none'} strokeOpacity={c === '1' ? 1 : 0.25} />),
      )}
    </svg>
  );
}
