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
import { allRecorded } from '../../services/speech/pieces';
import { useCanSpeak, useDeviceVoice } from '../../services/speech/useCanSpeak';
import { useI18n } from '../../i18n';
import { noteBonus } from '../wrapUp/dayLog';
import { noteBonusScore, wantsExample } from '../bonus/score';
import { rememberMissed, useBack, withMissed } from '../bonus/missed';
import Example, { useScenes } from '../bonus/Example';
import { HEAR_NUMBER_KEY, ROUNDS, hearRounds, nextStage, readStage, roundValue, sinoWord, writeStage, type HearRound } from './hearNumber';

// 번호 사과 따기 (hearNumber.ts). 사과 과수원 놀이 목록 아래에서 연다.
// 스물셋 같은 우리말 수와 영어 수는 물론 이십삼 같은 수도 녹음된 목소리로 들려준다 (녹음이 없는 수만 기기 음성으로).
// 소리를 끈 아이와, 힌트를 보거나 틀린 아이에게는 들은 말을 글로도 보여 준다.

const ORCHARD = 'bg-gradient-to-b from-coral/35 via-cream to-wheat';
// '쉰, 예순, 일흔'의 몇 글자는 앱 글꼴에 없다: 섞여 보이지 않게 이 말만 통째로 기기 글꼴로
const WORD_FONT = { fontFamily: 'system-ui, sans-serif' } as const;

export default function HearNumberScreen({ onBack }: { onBack: () => void }) {
  const { t, formatNumber: num } = useI18n();
  const [stage, setStage] = useState(readStage);
  const [example, setExample] = useState(() => wantsExample('hearNumber', HEAR_NUMBER_KEY)); // 처음 하거나 지난번에 어려워한 아이에게는 푸는 모습부터
  const [game, setGame] = useState(0); // '한 번 더' 를 누를 때마다 새 5판
  const missed = useRef<HearRound[]>([]); // 이번 5판에서 한 번에 못 맞힌 문제
  const back = useBack<HearRound>('hearNumber', stage, () => hearRounds(stage)); // 다시 낼 문제: 처음에는 지난번에 못 맞힌 것 (missed.ts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => withMissed(hearRounds(stage), back.current, roundValue), [stage, game]);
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
    rememberMissed('hearNumber', next, next >= stage ? missed.current : []);
    noteBonus('hearNumber');
    noteBonusScore('hearNumber', firstTries.current, ROUNDS);
    setResult({ up: next > stage, next });
  };

  if (example) return <AppleExample onBack={onBack} onStart={() => setExample(false)} />;

  if (result) {
    return (
      <AppShell background={ORCHARD} fit part="end">
        <ScreenHeader title={t('hearNumber.title')} onBack={onBack} />
        <BonusEndPicture>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={`${t('hearNumber.done')}${result.up ? ` ${t('hearNumber.moreNext')}` : ''}`} tapReads say={[t('math.completeTitle')]} />
          {/* 오늘 딴 사과 다섯 개 */}
          <ul data-hear-summary="" className="my-4 flex flex-wrap justify-center gap-2">
            {rounds.map((r) => (
              <li key={r.n} className="h-20 w-20">
                <NumberApple n={num(r.n)} />
              </li>
            ))}
          </ul>
        </BonusEndPicture>
        <BonusEndButtons screen="hearNumber">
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

  return <Listening key={`${game}-${index}`} round={rounds[index]} index={index} total={num(ROUNDS)} onBack={onBack} onNext={finishRound} />;
}

// 번호표가 붙은 사과
function NumberApple({ n }: { n: string }) {
  return (
    <span className="relative flex h-full w-full items-center justify-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" stroke="#6B5444" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M32 15 C31 9 33 5 37 3" fill="none" strokeWidth="3" />
        <path d="M36 10 C41 4 49 5 52 9 C47 14 40 14 36 10 Z" fill="#8FB070" />
        <path d="M32 16 C24 9 5 12 5 33 C5 50 17 61 25 60 C29 59.5 30 58 32 58 C34 58 35 59.5 39 60 C47 61 59 50 59 33 C59 12 40 9 32 16 Z" fill="#E0796B" />
        <ellipse cx="32" cy="37" rx="21" ry="13.5" fill="#FFF8EA" />
      </svg>
      <span className="relative pt-[14%] text-[min(1.75rem,7.5vw)] font-bold leading-none text-bark">{n}</span>
    </span>
  );
}

// 10막대 t개와 낱개 o개
function TensAndOnes({ n }: { n: number }) {
  const t = Math.floor(n / 10);
  const o = n % 10;
  const width = t * 11 + 8 + Math.min(o, 5) * 11;
  return (
    <svg viewBox={`0 0 ${width} 44`} className="h-[min(56px,9vh)] min-h-[36px] shrink-0" data-hear-rods={`${t}:${o}`} aria-hidden="true" stroke="#6B5444" strokeWidth="1">
      {Array.from({ length: t }, (_, i) => (
        <g key={i}>
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={k} x={i * 11 + 1} y={2 + k * 4} width="8" height="4" fill="#8FC1E8" />
          ))}
        </g>
      ))}
      {Array.from({ length: o }, (_, i) => (
        <rect key={i} x={t * 11 + 8 + (i % 5) * 11} y={i < 5 ? 33 : 21} width="9" height="9" rx="1.5" fill="#F2C14E" />
      ))}
    </svg>
  );
}

// 보기: '열둘'이라는 소리가 나오고 12 사과를 딴다
const SHOWN = [21, 12, 20, 13];
const SHOWN_TIMES = [1400, 1600, 2600];
function AppleExample({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const scene = useScenes(SHOWN_TIMES);
  return (
    <Example title={t('hearNumber.title')} text={t('hearNumber.example')} label={t('hearNumber.example')} background={ORCHARD} onBack={onBack} onStart={onStart}>
      <p aria-hidden="true" className={`shrink-0 rounded-3xl border-2 border-bark/15 bg-cream px-4 py-1 text-2xl font-bold transition-opacity ${scene === 0 ? 'opacity-0' : ''}`} style={WORD_FONT}>
        {countWord(12, locale).replace('.', '')}
      </p>
      <div className="grid min-h-0 w-full max-w-[280px] flex-1 grid-cols-2 grid-rows-2 gap-1">
        {SHOWN.map((n) => (
          <span key={n} data-example-picked={scene === 2 && n === 12 ? n : undefined} className={`min-h-0 rounded-3xl border-4 ${scene === 2 && n === 12 ? 'border-moss bg-sage/40' : 'border-transparent'}`}>
            <NumberApple n={num(n)} />
          </span>
        ))}
      </div>
    </Example>
  );
}

function Listening({ round, index, total, onBack, onNext }: { round: HearRound; index: number; total: string; onBack: () => void; onNext: (firstTry: boolean) => void }) {
  const { t, locale, formatNumber: num } = useI18n();
  const { play, voiceOn } = useSound();
  const speakable = useCanSpeak(locale);
  const deviceVoice = useDeviceVoice(locale);
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<'found' | 'together' | null>(null);
  const { n } = round;
  const sino = round.form === 'sino' && locale === 'ko';
  const word = sino ? sinoWord(n) : countWord(n, locale);
  // 들을 수 없으면 처음부터 글로 보여 준다
  const heard = voiceOn && speakable && (!sino || deviceVoice || allRecorded(word, locale));
  const helped = hinted || wrong.length > 0;

  const pick = (x: number) => {
    if (done || wrong.includes(x)) return;
    if (x === n) {
      play.correct();
      setDone('found');
      return;
    }
    play.tryAgain();
    const tried = [...wrong, x];
    setWrong(tried);
    if (tried.length >= 2) setDone('together'); // 두 번 틀리면 같이 찾는다
  };

  const parts = { t: num(Math.floor(n / 10)), o: num(n % 10) };
  const prefix = t(done === 'together' ? 'math.foundTogether' : 'math.rightPrefix');
  const text = done ? `${prefix} ${t('hearNumber.exact', { n: num(n), ...parts })}` : helped ? t('hearNumber.hint', parts) : t('hearNumber.ask');
  // 도와줄 때: 수를 한 번 더 들려주고, 막대 그림 보는 법도 읽어 준다 (글을 못 읽는 아이도 힌트를 듣게)
  const say = done ? [prefix, word] : [...(wrong.length > 0 ? [t('math.tryAgain')] : []), word, ...(helped ? [t('hearNumber.hintSay')] : [])];

  return (
    <AppShell background={ORCHARD} fit>
      <ScreenHeader title={t('hearNumber.title')} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[auto_1fr_auto] play-split [@media(max-height:700px)]:gap-2">
        <div className="flex min-h-[32px] items-center justify-between gap-2 [grid-area:from]">
          <p data-hear-number-progress={index + 1} className="min-w-0 text-lg font-semibold leading-tight text-bark">
            {t('quick.progress', { n: num(index + 1), total })}
          </p>
          {!done && !helped && <HintButton slim onHint={() => setHinted(true)} />}
        </div>
        <div className="[grid-area:guide]">
          {/* 스피커를 누르면 수를 다시 들려준다 */}
          <GuideBubble answer={answerMark(done, wrong.length)} waiting={!done} inPlay compact speaker="lulu" expression={done ? 'happy' : wrong.length > 0 ? 'cheer' : 'thinking'} text={text} say={say} soon={[t('math.rightPrefix'), t('math.foundTogether'), t('math.tryAgain')]} />
        </div>
        <section
          data-hear-board={n}
          data-hear-form={sino ? 'sino' : 'native'}
          data-hear-state={done ?? 'open'}
          className="flex min-h-[150px] flex-1 flex-col items-center gap-1 overflow-hidden rounded-[2rem] border-2 border-bark/10 bg-sage/45 p-2 [grid-area:field] [@media(max-height:500px)]:!min-h-0"
        >
          {(!heard || helped || done) && (
            <div className="flex w-full shrink-0 items-center justify-center gap-4 rounded-2xl bg-cream/90 px-3 py-1">
              <p data-hear-word="" className="text-[min(1.6rem,7vw)] font-bold leading-tight" style={WORD_FONT}>
                {word.replace('.', '')}
              </p>
              {(helped || done) && <TensAndOnes n={n} />}
            </div>
          )}
          <div role="group" aria-label={t('math.a11y.choicesLabel')} className={`grid min-h-0 w-full max-w-[460px] flex-1 grid-rows-2 gap-2 ${round.picks.length > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {round.picks.map((x) => {
              const on = done !== null && x === n;
              const off = wrong.includes(x);
              return (
                <button key={x} type="button" data-hear-pick={x} aria-label={num(x)} disabled={off} onClick={() => pick(x)} className={`flex min-h-[52px] min-w-0 items-center justify-center rounded-3xl border-4 p-0.5 ${on ? 'border-moss bg-cream' : 'border-transparent'} ${off ? TRIED : ''}`}>
                  {off && <TriedMark picture />}
                  <NumberApple n={num(x)} />
                </button>
              );
            })}
          </div>
        </section>
        <div className="min-w-0 [grid-area:controls]">
          {done && (
            <BigButton size="lg" className="w-full" onClick={() => onNext(done === 'found' && !helped)}>
              {index + 1 >= ROUNDS ? t('math.finish') : t('math.next')}
            </BigButton>
          )}
        </div>
      </div>
    </AppShell>
  );
}
