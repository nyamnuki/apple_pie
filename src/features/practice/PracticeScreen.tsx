import { useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import BigButton from '../../components/BigButton';
import AssetIcon from '../../components/AssetIcon';
import SpeakButton from '../../components/SpeakButton';
import { Puzzle } from '../../components/icons';
import ProblemScreen from '../math/components/ProblemScreen';
import { MATH_ITEMS } from '../../data/math/items';
import { getLesson } from '../../data/math/lessons';
import { useGame } from '../../app/GameProvider';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n, type TranslationKey } from '../../i18n';
import { sceneVars } from '../math/answers';
import { spokenPart } from '../math/speech';
import type { MathLesson } from '../../types/math';
import { newDeck, nextProblem, poolOf, practiceGroups, REST_EVERY, type Deck, type PracticeKind } from './practice';

const TONES = ['bg-apricot/70', 'bg-sky/70', 'bg-petal/70', 'bg-sun/60', 'bg-lavender/70'];

// 마음껏 풀기: 종류를 고르면 설명 없이 문제가 바로, 그만할 때까지 이어진다 (규칙은 practice.ts).
// 긴 이야기 대신 짧은 질문만, 맞히면 저절로 다음 문제 (ProblemScreen quick).
// 스무 문제마다, 또는 '그만하기'를 누르면 더 할지 쉴지 물어본다. ← 는 언제나 내 방으로.
export default function PracticeScreen({ onBack }: { onBack: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const { mathLevel } = useSound();
  const [groups] = useState(() => practiceGroups(game.completedLessons));
  const [now, setNow] = useState<{ deck: Deck; lesson: MathLesson; quiet: boolean } | null>(null);
  const [solved, setSolved] = useState(0); // 이 화면에서 푼 문제 = 모은 사과
  const [turn, setTurn] = useState(0); // 문제마다 새로 시작하게
  const [resting, setResting] = useState(false);

  const varsOf = (lesson: MathLesson) => sceneVars(lesson.apply, formatNumber, tKey);
  const asked = (lesson: MathLesson) => spokenPart(lesson.id, 'apply', varsOf(lesson), (key, v) => t(key as TranslationKey, v));
  // before: 바로 앞 문제. 소리 내어 읽을 질문이 똑같으면 다시 읽지 않는다
  const draw = (deck: Deck, before?: MathLesson) => {
    const next = nextProblem(deck, mathLevel, (id) => game.lessonStats[id]?.boost ?? 0);
    setNow({ ...next, quiet: before !== undefined && asked(before) === asked(next.lesson) });
    setTurn((n) => n + 1);
    setResting(false);
  };
  const choose = (kind: PracticeKind) => draw(newDeck(poolOf(groups, kind)));
  // 그만하기: 하나라도 풀었으면 칭찬하며 물어보고, 아직이면 종류 고르기로 (맞히고 '다음' 전이면 그 문제도 센다)
  const stop = (done: boolean) => {
    const n = solved + (done ? 1 : 0);
    setSolved(n);
    if (n > 0) setResting(true);
    else if (groups.length > 1) setNow(null);
    else onBack();
  };
  const apple = MATH_ITEMS.apple;

  if (now && resting) {
    const row = solved % REST_EVERY || REST_EVERY;
    return (
      <AppShell background="bg-gradient-to-b from-sage/50 via-cream to-wheat" fit>
        <ScreenHeader title={t('practice.title')} onBack={onBack} />
        {/* 화면이 낮으면 가운데만 밀어 보고, 단추는 늘 보이게 */}
        <div tabIndex={0} className="min-h-0 flex-1 overflow-y-auto rounded-2xl">
          <GuideBubble speaker="lulu" expression="happy" bounce="cheer" text={t('practice.rest')} say={[t('practice.rest')]} />
          <div className="my-4 [@media(max-height:500px)]:my-2" data-practice-rest={solved}>
            <div aria-hidden="true" className="mx-auto flex max-w-[280px] flex-wrap items-center justify-center gap-1 [@media(max-height:500px)]:max-w-none">
              {Array.from({ length: row }, (_, i) => (
                <AssetIcon key={i} path={apple.assetPath} emoji={apple.emoji} size={row > 10 ? 34 : 44} />
              ))}
            </div>
            <p className="mt-2 text-center text-xl font-bold">{t('practice.apples', { n: formatNumber(solved) })}</p>
          </div>
        </div>
        <div className="mt-3 grid shrink-0 gap-3 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:grid-cols-2 [@media(max-height:700px)]:gap-2 [@media(max-height:700px)]:[&>button]:!px-2 [@media(max-height:700px)]:[&>button]:!py-1.5 [@media(max-height:700px)]:[&>button]:!text-lg [@media(max-height:500px)]:!grid-cols-3">
          <BigButton size="lg" className="[@media(max-height:700px)]:col-span-2 [@media(max-height:500px)]:!col-span-1" onClick={() => draw(now.deck)}>
            {t('practice.more')}
          </BigButton>
          {groups.length > 1 && (
            <BigButton
              variant="soft"
              onClick={() => {
                setNow(null);
                setResting(false);
              }}
            >
              {t('practice.other')}
            </BigButton>
          )}
          <BigButton variant="soft" onClick={onBack}>
            {t('daily.back')}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  if (now) {
    return (
      <ProblemScreen
        key={turn}
        lesson={now.lesson}
        title={t('practice.title')}
        status={(done) => {
          const n = solved + (done ? 1 : 0);
          return (
            <p data-practice-apples={n} className="flex items-center gap-1 text-xl font-bold">
              <AssetIcon path={apple.assetPath} emoji={apple.emoji} size={32} />
              <span aria-hidden="true">{formatNumber(n)}</span>
              <span className="sr-only">{t('practice.apples', { n: formatNumber(n) })}</span>
            </p>
          );
        }}
        actions={(done) => (
          <BigButton variant="soft" className="shrink-0 !min-h-[48px] !px-3 !py-1 !text-base" onClick={() => stop(done)}>
            {t('practice.stop')}
          </BigButton>
        )}
        nextLabel={t('math.next')}
        quick={{ question: t(`practice.short.${now.lesson.id}` as TranslationKey, varsOf(now.lesson)), quiet: now.quiet }}
        onBack={onBack}
        onNext={() => {
          const n = solved + 1;
          setSolved(n);
          if (n % REST_EVERY === 0) setResting(true);
          else draw(now.deck, now.lesson);
        }}
      />
    );
  }

  const card = 'flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-3xl py-2 pl-3 pr-2 text-left text-lg font-bold leading-tight shadow-pop transition-transform active:translate-y-1 active:shadow-pop-sm';
  return (
    <AppShell background="bg-gradient-to-b from-sage/50 via-cream to-wheat">
      <ScreenHeader title={t('practice.title')} onBack={onBack} />
      <div className="mb-4">
        <GuideBubble compact speaker="lulu" expression="happy" text={t('practice.pick')} say={[t('practice.pick')]} />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {groups.length > 1 && (
          <li className="flex items-center gap-2 sm:col-span-2">
            <button type="button" data-practice-kind="mix" onClick={() => choose('mix')} className={`${card} bg-sage/70`}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cream">
                <Puzzle size={36} aria-hidden />
              </span>
              <span className="min-w-0">{t('practice.mix')}</span>
            </button>
            <SpeakButton text={t('practice.mix')} />
          </li>
        )}
        {groups.map((g, i) => {
          const icon = MATH_ITEMS[getLesson(g.lessons[0]).icon];
          return (
            <li key={g.id} className="flex items-center gap-2">
              <button type="button" data-practice-kind={g.id} onClick={() => choose(g.id)} className={`${card} bg-cream`}>
                <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${TONES[i % TONES.length]}`}>
                  <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={42} />
                </span>
                <span className="min-w-0">{t(`parent.skills.${g.id}`)}</span>
              </button>
              <SpeakButton text={t(`parent.skills.${g.id}`)} />
            </li>
          );
        })}
      </ul>
    </AppShell>
  );
}
