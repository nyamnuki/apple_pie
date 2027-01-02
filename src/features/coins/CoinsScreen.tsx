import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import AssetIcon from '../../components/AssetIcon';
import HintButton from '../math/components/HintButton';
import { MATH_ITEMS } from '../../data/math/items';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { COINS_KEY, MAX_COINS, ROUNDS, coinRounds, fewest, judge, kindsOf, nextStage, readStage, sumOf, writeStage, type CoinRound, type Verdict } from './coins';

// 동전으로 딱 맞게 (coins.ts). 수정 동굴 놀이 목록 아래에서 연다.
// 안내 문장은 글로만 보이고, 소리는 이미 녹음된 말('맞아요!')만 쓴다.

const CAVE = 'bg-gradient-to-b from-coral/45 via-cream to-wheat';

export default function CoinsScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('coins', COINS_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<CoinRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<CoinRound>('coins', stage, () => coinRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(coinRounds(stage), back.current, (r) => r.price), [stage, game]);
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
    rememberMissed('coins', next, next >= stage ? missed.current : []);
    noteBonus('coins');
    noteBonusScore('coins', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <CoinsExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={CAVE} fit part="end">
        <ScreenHeader title={t('coins.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('coins.done')}${result.up ? ` ${t('coins.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 값을 맞춘 물건 다섯 개 */}
          <ul data-coins-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r, i) => (
              <li key={i} className="flex flex-col items-center rounded-2xl border-2 border-bark/15 bg-cream px-3 py-2 text-lg font-bold">
                <AssetIcon path={MATH_ITEMS[r.item].assetPath} emoji={MATH_ITEMS[r.item].emoji} size={36} />
                {t('coins.won', { n: num(r.price) })}
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="coins">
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

  return <Purse key={`${game}-${index}`} round={rounds[index]} stage={stage} index={index} onBack={onBack} onNext={finishRound} />;
}

// 보기: 30원에 10원을 하나씩 넣어 딱 맞춘다
const PUT_TIMES = [1000, 1000, 1000, 2600];
function CoinsExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const put = useScenes(PUT_TIMES);
  const coins = Array<number>(put).fill(10);
  return (
    <Example title={t('coins.title')} text={t('coins.example')} label={t('coins.example')} background={CAVE} onBack={onBack} onStart={onStart}>
      <div aria-hidden="true" className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 text-[min(1.5rem,6vw)] font-bold leading-tight">
        <p className="flex items-center gap-2 rounded-2xl border-2 border-bark/15 bg-sun px-3 py-1">
          <AssetIcon path={MATH_ITEMS.cookie.assetPath} emoji={MATH_ITEMS.cookie.emoji} size={30} />
          {t('coins.won', { n: num(30) })}
        </p>
        <p>{t('coins.now', { sum: t('coins.won', { n: num(sumOf(coins)) }) })}</p>
      </div>
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <Tray coins={coins} />
      </div>
    </Example>
  );
}

function Purse({ round, stage, index, onBack, onNext }: { round: CoinRound; stage: number; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber: num } = useI18n();
  const { play } = useSound();
  const kinds = kindsOf(stage);
  const [coins, setCoins] = useState<number[]>([]); // 넣은 차례대로
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState<Verdict | 'full' | null>(null); // 방금 한 말 (동전을 바꾸면 처음 말로)
  const [hinted, setHinted] = useState(false); // 지금까지 넣은 합과 뛰어 세는 법을 보여 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  const add = (kind: number) => {
    if (coins.length >= MAX_COINS) {
      play.tryAgain();
      setSaid('full');
      return;
    }
    play.place();
    setCoins([...coins, kind]);
    setSaid(null);
  };
  const takeBack = () => {
    play.place();
    setCoins(coins.slice(0, -1));
    setSaid(null);
  };
  // 틀린 뒤에는 고치기 전까지 누를 수 없다: 연달아 두 번 눌러도 한 번 틀린 것
  const check = () => {
    const v = judge(coins, round.price);
    if (v === 'right') {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setSaid(v);
    setTries(tries + 1);
    // 두 번 틀리면 맞게 넣은 동전을 보여 주며 같이 찾는다
    if (tries >= 1) {
      setCoins(fewest(round.price, kinds));
      setDone('together');
    }
  };

  const won = (n: number) => t('coins.won', { n: num(n) });
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${t('coins.exact', { price: won(round.price) })}` : said && said !== 'right' ? t(`coins.${said}`) : hinted ? t(`coins.hint${stage as 0 | 1 | 2 | 3}`) : t('coins.ask', { price: won(round.price) });
  const total = hinted || tries > 0 || done !== null;
  const item = MATH_ITEMS[round.item];

  return (
    <AppShell background={CAVE} fit>
      <ScreenHeader title={t('coins.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from] [@media(max-height:335px)]:pt-2">
          <p data-coins-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!total && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said && said !== 'full' ? tries : 0)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={text} asked={(hinted || index === 0) && tries === 0} tapReads say={done ? [prefix] : said && said !== 'full' ? [t('math.tryAgain')] : []} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain'), t('coins.exact', { price: won(round.price) })]} />
        </div>
        <section className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 text-[min(1.5rem,6vw)] font-bold leading-tight">
            {/* 물건과 값 */}
            <p data-coins-price={round.price} className="flex items-center gap-2 rounded-2xl border-2 border-bark/15 bg-sun px-3 py-1">
              <AssetIcon path={item.assetPath} emoji={item.emoji} size={30} />
              {won(round.price)}
            </p>
            {/* 지금까지 넣은 합: 힌트를 봤거나 한 번 틀린 뒤, 그리고 다 넣었을 때 */}
            {total && (
              <p data-coins-total={sumOf(coins)} aria-live="polite">
                {t('coins.now', { sum: won(sumOf(coins)) })}
              </p>
            )}
          </div>
          <div role="img" aria-label={t('coins.a11y.purse', { n: num(coins.length) })} data-coins-board={done ?? 'open'} className="flex min-h-0 w-full flex-1 items-center justify-center">
            <Tray coins={coins} />
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid gap-2">
              <div role="group" aria-label={t('coins.a11y.kinds')} className="flex gap-2">
                {kinds.map((k) => (
                  <BigButton key={k} variant="soft" className="!min-h-[56px] [@media(min-height:701px)]:!min-h-[64px] min-w-0 flex-1 !px-0 !py-0 [@media(max-height:335px)]:!min-h-[48px]" aria-label={t('coins.a11y.add', { coin: won(k) })} data-coin-add={k} onClick={() => add(k)}>
                    <svg viewBox="-25 -25 50 50" width="50" height="50" aria-hidden="true">
                      <Coin kind={k} />
                    </svg>
                  </BigButton>
                ))}
              </div>
              <div className="flex gap-2">
                <BigButton variant="soft" className="min-w-0 flex-1 !px-2 !text-[min(1.25rem,5.4vw,24px)] [@media(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]" data-coin-back="" disabled={coins.length === 0} onClick={takeBack}>
                  {t('coins.takeBack')}
                </BigButton>
                <BigButton variant="apricot" className="min-w-0 flex-1 !px-2 !text-[min(1.25rem,5.4vw,24px)] [@media(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]" data-coins-check="" disabled={coins.length === 0 || (said !== null && said !== 'full')} onClick={check}>
                  {t('coins.check')}
                </BigButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 동전을 넣는 접시: 넣은 차례대로 한 줄에 여섯 개, 두 줄까지
export function Tray({ coins }: { coins: number[] }) {
  return (
    <svg viewBox="0 0 312 112" className="h-full max-h-[220px] w-full" aria-hidden="true">
      <rect x="2" y="2" width="308" height="108" rx="26" fill="#EBCFA6" stroke="#8C6B52" strokeWidth="3" />
      <rect x="9" y="9" width="294" height="94" rx="20" fill="#F7E6C8" />
      {coins.map((kind, i) => (
        <g key={i} data-coin={kind} transform={`translate(${36 + (i % 6) * 48} ${i < 6 ? 32.5 : 79.5})`}>
          <Coin kind={kind} />
        </g>
      ))}
    </svg>
  );
}

// 동전: 값이 클수록 조금씩 크다. 10원만 구릿빛
const SIZE: Record<number, number> = { 10: 18, 50: 19.5, 100: 21, 500: 22.8 };
export function Coin({ kind }: { kind: number }) {
  const r = SIZE[kind];
  const [face, rim] = kind === 10 ? ['#E9AE84', '#9A5B38'] : ['#DFE4E8', '#6F7B86'];
  return (
    <>
      <circle r={r} fill={face} stroke={rim} strokeWidth="2" />
      <circle r={r - 3.4} fill="none" stroke={rim} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="1.5 2" />
      <text y="5.4" textAnchor="middle" fontSize={kind >= 100 ? 15.5 : 17} fontWeight="700" fill="#3F342C">
        {kind}
      </text>
    </>
  );
}
