import { useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import { answerMark } from '../../components/AnswerMark';
import BigButton from '../../components/BigButton';
import { BonusEndButtons, BonusEndPicture } from '../bonus/BonusEnd';
import HintButton from '../math/components/HintButton';
import AssetIcon from '../../components/AssetIcon';
import { getResource } from '../../data/resources/resources';
import { MATH_ITEMS } from '../../data/math/items';
import { assetUrl } from '../../data/assets/assetRegistry';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import { MAX_COUNT, ROUNDS, basketRounds, judge, nextStage, readStage, startPacked, sumText, writeStage, type BasketRound, type Packed, type Verdict } from './fillBaskets';

// 사과 똑같이 넣기 (fillBaskets.ts). 사과 과수원 놀이 목록 아래에서 연다.
// 바구니 수와 한 바구니의 사과 수를 단추로 바꾸면 그림이 바로 바뀐다.

// 하나씩 바꾸는 단추: 두 묶음이 나란히 들어가는 폭에서는 더 넓게, 키 큰 화면에서는 더 높게
const STEP = '!min-h-[52px] !w-[48px] shrink-0 !px-0 !py-0 [@media(min-width:360px)_and_(max-width:389px)_and_(min-height:501px)]:!w-[56px] [@media(min-width:390px)_and_(min-height:501px)]:!w-[64px] [@media(min-width:740px)_and_(max-height:500px)]:!w-[56px] [@media(min-height:701px)]:!min-h-[60px] [@media(max-height:600px)]:!min-h-[48px]';
const ORCHARD = 'bg-gradient-to-b from-sun/55 via-cream to-wheat';

export default function FillBasketsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<BasketRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<BasketRound>('fillBaskets', stage, () => basketRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(basketRounds(stage), back.current, (r) => r.groups * r.size), [stage, game]);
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
    rememberMissed('fillBaskets', next, next >= stage ? missed.current : []);
    noteBonus('fillBaskets');
    noteBonusScore('fillBaskets', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (result) {
    return (
      <AppShell background={ORCHARD} fit part="end">
        <ScreenHeader title={t('fillBaskets.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('fillBaskets.done')}${result.up ? ` ${t('fillBaskets.moreNext')}` : ''}`} say={[t('fillBaskets.done'), ...(result.up ? [t('fillBaskets.moreNext')] : [])]} />
          {/* 오늘 넣은 다섯 판 */}
          <ul className="my-4 grid gap-1 self-center text-[min(1.5rem,6vw)] font-bold" data-fill-summary="">
            {rounds.map((r, i) => (
              <li key={i}>{`${sumText(r)} = ${r.groups * r.size}`}</li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="fillBaskets">
          <BigButton
            size="lg"
            variant="sun"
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

  return <Round key={`${game}-${index}`} round={rounds[index]} index={index} onBack={onBack} onNext={finishRound} />;
}

function Round({ round, index, onBack, onNext }: { round: BasketRound; index: number; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const [packed, setPacked] = useState<Packed>(() => startPacked(round));
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState<Verdict | null>(null); // 방금 확인했을 때 어디가 달랐는지 (바꾸면 처음 말로)
  const [hinted, setHinted] = useState(false); // 틀리기 전에 스스로 본 힌트: 지금 넣은 것을 식으로 보여 준다
  const [done, setDone] = useState<'found' | 'together' | null>(null);

  const change = (part: 'groups' | 'size', d: number) => {
    if (done) return;
    const n = packed[part] + d;
    if (n < 1 || n > MAX_COUNT) return;
    play.place();
    setPacked({ ...packed, [part]: n });
    setSaid(null);
  };
  // 틀린 뒤에는 고치기 전까지 누를 수 없다: 연달아 두 번 눌러도 한 번 틀린 것
  const check = () => {
    if (done) return;
    const v = judge(packed, round);
    if (v === 'right') {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    setSaid(v);
    setTries(tries + 1);
    // 두 번 틀리면 맞게 넣어 보여 주며 같이 찾는다
    if (tries >= 1) {
      setPacked({ groups: round.groups, size: round.size });
      setDone('together');
    }
  };

  const num = formatNumber;
  const lines = done
    ? [t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix'), t(index === 0 || done === 'together' ? 'fillBaskets.meaning' : 'fillBaskets.same')]
    : said
      ? [t(said === 'groups' ? 'fillBaskets.groups' : 'fillBaskets.size')]
      : hinted
        ? [t(round.share ? 'fillBaskets.hintShare' : 'fillBaskets.hint')]
        : [t(round.share ? 'fillBaskets.askShare' : index === 0 && tries === 0 ? 'fillBaskets.intro' : 'fillBaskets.ask')];
  const clue = round.share ? t('fillBaskets.clue', { n: num(round.groups * round.size), g: num(round.groups) }) : sumText(round, num);
  const now = `${sumText(packed, num)} = ${num(packed.groups * packed.size)}`;
  const stepper = (part: 'groups' | 'size') => (
    <div role="group" aria-label={t(`fillBaskets.a11y.${part}`)} className="flex min-w-0 flex-1 items-center justify-between rounded-3xl bg-cream/80 p-[2px] ring-2 ring-bark/10">
      <BigButton variant="soft" className={STEP} aria-label={t(`fillBaskets.a11y.${part}Less`)} data-fill-less={part} disabled={packed[part] <= 1} onClick={() => change(part, -1)}>
        <Sign />
      </BigButton>
      {/* 좁은 화면·큰 글씨·눕힌 작은 폰에서도 두 묶음이 나란히 들어가게 그림 아래에 수 (크기는 화면 점으로) */}
      <span className="flex min-w-0 flex-col items-center text-[22px] font-bold leading-none min-[640px]:flex-row min-[640px]:gap-1 [@media(min-width:420px)_and_(min-height:501px)]:flex-row [@media(min-width:420px)_and_(min-height:501px)]:gap-1" aria-live="polite">
        {part === 'groups' ? <AssetIcon path={getResource('basket').assetPath} emoji={getResource('basket').placeholder.emoji} size={24} /> : <AssetIcon path={MATH_ITEMS.apple.assetPath} emoji={MATH_ITEMS.apple.emoji} size={24} />}
        <span data-fill-count={part}>{num(packed[part])}</span>
      </span>
      <BigButton variant="soft" className={STEP} aria-label={t(`fillBaskets.a11y.${part}More`)} data-fill-more={part} disabled={packed[part] >= MAX_COUNT} onClick={() => change(part, 1)}>
        <Sign plus />
      </BigButton>
    </div>
  );

  return (
    <AppShell background={ORCHARD} fit>
      <ScreenHeader title={t('fillBaskets.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2 [@media(max-height:335px)]:!gap-1">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-fill-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total: num(ROUNDS) })}
          </p>
          {!done && !hinted && tries === 0 && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          <GuideBubble answer={answerMark(done, said ? tries : 0)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : said ? 'cheer' : 'thinking'} text={lines.join(' ')} say={lines} soon={[t('math.rightPrefix'), t('fillBaskets.same'), t('fillBaskets.meaning'), t('fillBaskets.groups'), t('fillBaskets.size'), t(round.share ? 'fillBaskets.hintShare' : 'fillBaskets.hint'), t('math.foundTogether'), t(round.share ? 'fillBaskets.askShare' : 'fillBaskets.ask')]} />
        </div>
        <section className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-cream/85 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0">
          {/* 넣을 것: 식 또는 '사과 12개를 바구니 3개에' */}
          <p data-fill-clue={`${round.groups}x${round.size}`} data-fill-share={round.share || undefined} className="shrink-0 rounded-2xl border-2 border-bark/15 bg-sun px-3 py-1 text-center text-[min(1.5rem,6vw)] font-bold leading-tight">
            {clue}
          </p>
          <div role="img" aria-label={t('fillBaskets.a11y.picture', { g: num(packed.groups), n: num(packed.size) })} data-fill-board={done ?? 'open'} className="flex min-h-0 w-full flex-1 items-center justify-center">
            <Baskets packed={packed} />
          </div>
          {/* 지금 넣은 것의 식: 힌트를 봤거나 한 번 틀린 뒤, 그리고 다 넣었을 때 */}
          {(hinted || tries > 0 || done) && (
            <p data-fill-now="" className="shrink-0 text-[min(1.375rem,5.4vw)] font-bold leading-tight">
              {now}
            </p>
          )}
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done ? (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && tries === 0 && !hinted)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          ) : (
            <div className="grid gap-2">
              <div className="flex gap-2">
                {!round.share && stepper('groups')}
                {stepper('size')}
              </div>
              <BigButton variant="apricot" className="w-full [@media(min-height:336px)_and_(max-height:700px)]:!min-h-[52px] [@media(max-height:335px)]:!min-h-[48px]" data-fill-check="" disabled={said !== null} onClick={check}>
                {t('fillBaskets.check')}
              </BigButton>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

// 더하기·빼기 표시 (글꼴마다 모양이 달라 그림으로)
function Sign({ plus = false }: { plus?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round">
      <path d={plus ? 'M4 12 H20 M12 4 V20' : 'M4 12 H20'} />
    </svg>
  );
}

// 바구니들: 한 줄에 3개까지. 사과는 윗줄 3개, 아랫줄 2개
function Baskets({ packed }: { packed: Packed }) {
  const rows = packed.groups > 3 ? [3, packed.groups - 3] : [packed.groups];
  const apple = assetUrl(MATH_ITEMS.apple.assetPath);
  return (
    <svg viewBox={`0 0 300 ${rows.length * 96}`} className="h-full w-full" aria-hidden="true">
      {rows.map((count, row) =>
        Array.from({ length: count }, (_, c) => {
          const x = 150 - count * 50 + c * 100;
          return (
            <g key={`${row}-${c}`} transform={`translate(${x} ${row * 96})`} data-basket={packed.size}>
              <path d="M14 44 C14 -2 86 -2 86 44" fill="none" stroke="#8C6B52" strokeWidth="4" />
              <path d="M8 44 H92 L84 88 C83 91 81 92 78 92 H22 C19 92 17 91 16 88 Z" fill="#E3B98C" stroke="#8C6B52" strokeWidth="3" strokeLinejoin="round" />
              {Array.from({ length: packed.size }, (_, i) => {
                const top = i < 3;
                const inRow = top ? Math.min(3, packed.size) : packed.size - 3;
                const at = top ? i : i - 3;
                return <image key={i} href={apple} x={50 - inRow * 12.5 + at * 25} y={packed.size > 3 ? (top ? 36 : 61) : 50} width="25" height="25" />;
              })}
            </g>
          );
        }),
      )}
    </svg>
  );
}
