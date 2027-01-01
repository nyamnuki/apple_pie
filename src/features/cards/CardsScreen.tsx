import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { isNewAsk } from '../bonus/newAsk';
import { TrayArt } from '../blocks/BlocksScreen';
import Example, { useScenes } from '../bonus/Example';
import { CARDS_KEY, ROUNDS, answer, askOf, cardsRounds, nextStage, readStage, roundValue, writeStage, type CardsRound } from './cards';

// 숫자 카드로 수 만들기 (cards.ts). 햇살 들판 놀이 목록 아래에서 연다.

const MEADOW = 'bg-gradient-to-b from-sun/60 via-cream to-wheat';

export default function CardsScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('cards', CARDS_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<CardsRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<CardsRound>('cards', stage, () => cardsRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(cardsRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('cards', next, next >= stage ? missed.current : []);
    noteBonus('cards');
    noteBonusScore('cards', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <CardsExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={MEADOW} fit>
        <ScreenHeader title={t('cards.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('cards.done')}${result.up ? ` ${t('cards.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 만든 수 다섯 개 */}
          <ul data-cards-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="flex gap-1 rounded-2xl border-2 border-bark/15 bg-sun/50 p-2">
                {[...String(answer(r))].map((d, k) => (
                  <span key={k} className="flex h-12 w-10 items-center justify-center rounded-lg border-2 border-bark/20 bg-cream text-2xl font-bold">
                    {num(Number(d))}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="cards">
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

  return <Making key={`${game}-${index}`} round={rounds[index]} fresh={isNewAsk(rounds, index, askOf)} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 이미 놓은 카드: 흐리게 지우지 않고 빈자리처럼 평평한 점선으로. 어떤 수였는지는 계속 읽힌다
const USED = '!bg-cream/40 !shadow-none outline-dashed outline-2 outline-bark/40 outline-offset-[-5px]';
const CARD = 'flex items-center justify-center rounded-2xl font-bold leading-none';
// 놓는 자리 둘: 앞자리(긴 막대)와 뒷자리(낱개). 수를 놓으면 아래 판에 그만큼 보인다
const trayFor = (put: readonly (number | null)[]) => ({ tens: put[0] ?? 0, ones: put[1] ?? 0 });

// 보기: 3과 7로 가장 큰 수를 만들려면 7을 앞에 놓는다
const SHOWN = [3, 7];
const SHOWN_TIMES = [1500, 1300, 2800]; // 카드 보기, 7을 앞에, 3을 뒤에
function CardsExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  const put = [scene >= 1 ? 7 : null, scene >= 2 ? 3 : null];
  return (
    <Example title={t('cards.title')} text={t('cards.example')} label={t('cards.example')} background={MEADOW} onBack={onBack} onStart={onStart}>
      <div className="flex min-h-0 w-full max-w-[420px] flex-1 items-center justify-center gap-3">
        <div className="flex shrink-0 gap-2" data-example-picked={scene >= 2 ? 73 : undefined}>
          {put.map((n, i) => (
            <span key={i} className={`${CARD} h-16 w-12 border-4 text-3xl ${n === null ? 'border-dashed border-bark/40' : 'animate-settle border-moss bg-cream'}`}>
              {n === null ? '' : num(n)}
            </span>
          ))}
        </div>
        <TrayArt tray={trayFor(put)} />
      </div>
      <div className="mt-1 flex shrink-0 justify-center gap-2">
        {SHOWN.map((n) => (
          <span key={n} className={`${CARD} h-12 w-12 border-2 text-2xl ${put.includes(n) ? 'border-dashed border-bark/40 bg-cream/40 text-bark/80' : 'border-bark/20 bg-cream'}`}>
            {num(n)}
          </span>
        ))}
      </div>
    </Example>
  );
}

function Making({ round, fresh, index, total, onBack, onNext }: { round: CardsRound; fresh: boolean; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const [put, setPut] = useState<(number | null)[]>([null, null]); // 앞자리, 뒷자리
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState<'zero' | 'front' | 'again' | null>(null); // 방금 한 말 (카드를 바꾸면 처음 말로)
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const right = answer(round);
  const target = num(round.target);

  const place = (n: number) => {
    const at = put.indexOf(null);
    if (at < 0 || put.includes(n)) return;
    // 0을 맨 앞에 놓으면 두 자리 수가 아니다: 틀린 것으로 세지 않고 까닭만 말해 준다
    if (at === 0 && n === 0) {
      play.tryAgain();
      setSaid('zero');
      return;
    }
    play.place();
    setPut(put.map((p, i) => (i === at ? n : p)));
    setSaid(null);
  };
  const takeBack = (i: number) => {
    if (done || put[i] === null) return;
    play.place();
    setPut(put.map((p, k) => (k === i ? null : p)));
    setSaid(null);
  };
  // 틀린 뒤에는 고치기 전까지 누를 수 없다: 연달아 두 번 눌러도 한 번 틀린 것
  const check = () => {
    const [a, b] = put;
    if (a === null || b === null) return;
    if (a * 10 + b === right) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setSaid(a === Math.floor(right / 10) ? 'front' : 'again');
    setTries(tries + 1);
    // 두 번 틀리면 맞는 카드를 놓아 보여 주며 같이 찾는다
    if (tries >= 1) {
      setPut([Math.floor(right / 10), right % 10]);
      setDone('together');
    }
  };

  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const hint = t(`cards.hint.${round.goal}`, { target });
  const text = done
    ? `${prefix} ${t(`cards.exact.${round.goal}`, { n: num(right), target })}`
    : said === 'zero'
      ? t('cards.zero')
      : said === 'front'
        ? t('cards.front')
        : said === 'again' || hinted
          ? hint
          : t(`cards.ask.${round.goal}`, { target });
  const wrong = said === 'front' || said === 'again';
  const full = !put.includes(null);

  return (
    <AppShell background={MEADOW} fit>
      <ScreenHeader title={t('cards.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-cards-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, wrong ? tries : 0)} dense waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong ? 'cheer' : 'thinking'} text={text} asked={said === 'zero' || (hinted && tries === 0) || fresh} tapReads say={done ? [prefix] : wrong ? [t('math.tryAgain')] : []} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), t(`cards.exact.${round.goal}`, { n: num(right), target })]} />
        </div>
        <section data-cards-board={JSON.stringify(round)} data-cards-state={done ?? 'open'} className="flex min-h-[110px] flex-1 items-center justify-center gap-3 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div role="group" aria-label={t('cards.a11y.places')} className={`flex shrink-0 gap-2 ${done === 'found' ? 'animate-hop' : ''}`}>
            {put.map((n, i) => (
              <button
                key={i}
                type="button"
                data-cards-slot={n ?? ''}
                aria-label={t(i === 0 ? 'cards.a11y.tens' : 'cards.a11y.ones', { n: n === null ? t('cards.a11y.empty') : num(n) })}
                disabled={done !== null || n === null}
                onClick={() => takeBack(i)}
                className={`${CARD} h-[76px] w-[56px] border-4 text-4xl text-bark ${n === null ? 'border-dashed border-bark/40' : done ? 'border-moss bg-cream' : 'border-wood bg-cream shadow-pop-sm active:translate-y-0.5'}`}
              >
                {n === null ? '' : num(n)}
              </button>
            ))}
          </div>
          <div className="flex h-full max-h-[240px] min-w-0 max-w-[340px] flex-1">
            <TrayArt tray={trayFor(put)} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid gap-2">
              <div role="group" aria-label={t('cards.a11y.cards')} className="flex justify-center gap-2">
                {round.cards.map((n) => {
                  const off = full || put.includes(n);
                  return (
                    <button key={n} type="button" data-cards-pick={n} aria-label={num(n)} disabled={off} onClick={() => place(n)} className={`${CARD} min-h-[64px] min-w-0 max-w-[96px] flex-1 bg-sun text-4xl text-bark shadow-pop active:translate-y-1 active:shadow-pop-sm [@media(max-height:335px)]:!min-h-[52px] ${off ? USED : ''}`}>
                      {num(n)}
                    </button>
                  );
                })}
              </div>
              <BigButton variant="apricot" className="w-full [@media(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]" data-cards-check="" disabled={!full || wrong} onClick={check}>
                {t('cards.check')}
              </BigButton>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
