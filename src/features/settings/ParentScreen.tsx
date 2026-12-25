import { useState } from 'react';
import { ShieldCheck, BarChart3, BookOpen, Trash2, Clock, Chest } from '../../components/icons';
import AppShell from '../../components/AppShell';
import BigButton from '../../components/BigButton';
import ScreenHeader from '../../components/ScreenHeader';
import { useGame } from '../../app/GameProvider';
import { useRoom } from '../room/RoomProvider';
import { LESSONS, lessonKey } from '../../data/math/lessons';
import { REGIONS } from '../../data/regions/regions';
import RegionIcon from '../../components/RegionIcon';
import BackupSection from './BackupSection';
import InstallSection from './InstallSection';
import WeekChart from './WeekChart';
import WeekGlance from './WeekGlance';
import { clearPlayTime } from './playTime';
import { dropCopy } from '../../services/storage/safeCopy';
import { bonusesIn, clearBonus, stageAt } from '../bonus/bonus';
import { clearBonusDays } from '../bonus/bonusDays';
import { clearBonusGift } from '../bonus/gift';
import { clearBonusLast } from '../bonus/again';
import { clearMissed } from '../bonus/missed';
import { clearBonusScores, hardestBonus, isScored, readBonusScores, struggled } from '../bonus/score';
import { clearMistakes, oftenMistakes, readMistakes } from './mistakes';
import { clearDayLog } from '../wrapUp/dayLog';
import { clearBasket } from '../basket/basket';
import { foldRegions } from './foldRegions';
import { levelSuggestion, practiceSuggestions, skippedLessons } from './practice';
import { skillMap, weeklySuggestion } from './skills';
import LevelPicker from './LevelPicker';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n, type TranslationKey } from '../../i18n';
import type { SkillId } from './skills';

// 부모 설정: 개인정보 안내, 진행 요약, 진행 상황 지우기 (언어 설정은 그대로 둔다)
export default function ParentScreen({ onBack }: { onBack: () => void }) {
  const { t, tKey, formatNumber, formatDateTime } = useI18n();
  const { game, dispatch } = useGame();
  const { breakMinutes, setBreakMinutes, easyRead, setEasyRead, mathLevel } = useSound();
  const { dispatch: roomDispatch } = useRoom();
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle');
  const [folds, setFolds] = useState(() => foldRegions(REGIONS.map((r) => r.id), game.lessonStats)); // 들어올 때 한 번 정한다: 보는 동안 저절로 접히지 않게
  const furnitureCount = Object.values(game.furniture).reduce((a, b) => a + b, 0);

  const eraseAll = () => {
    dispatch({ type: 'reset' });
    roomDispatch({ type: 'reset' });
    void dropCopy();
    clearPlayTime();
    clearBonus();
    clearBonusDays();
    clearBonusLast();
    clearBonusGift();
    clearBonusScores();
    clearMissed();
    clearMistakes();
    clearDayLog();
    clearBasket();
    setFolds(foldRegions(REGIONS.map((r) => r.id), {}));
    setStep('done');
  };

  const mistakes = oftenMistakes(readMistakes());
  const practice = practiceSuggestions(game.lessonStats);
  const skipped = skippedLessons(game.completedLessons);
  const levelHint = levelSuggestion(game.lessonStats, mathLevel);
  const skills = skillMap(game.completedLessons, game.lessonStats);
  const week = weeklySuggestion(game.completedLessons, game.lessonStats, game.startRegion);
  // 힌트를 많이 본 수업이 없으면, 지난번에 어려워한 보너스 놀이가 다음 수업보다 먼저
  const weekBonus = week.reason === 'hints' ? null : hardestBonus((screen) => REGIONS.some((r) => bonusesIn(r.id).some((b) => b.screen === screen && stageAt(b.key) !== null)));
  const skillKey = (id: SkillId): TranslationKey => `parent.skills.${id}` as TranslationKey;
  const card = 'rounded-[2rem] border-2 border-bark/10 bg-wheat/60 p-5 shadow-[inset_0_2px_0_rgb(255_255_255/0.5)]';
  const heading = 'mb-2 flex items-center gap-2 text-2xl font-bold';

  return (
    <AppShell>
      <ScreenHeader title={t('parent.title')} onBack={onBack} />
      {/* 어른용 안내 화면: 글을 복사할 수 있게 글자 선택을 허용한다 (버튼은 그대로) */}
      <div className="selectable flex flex-col gap-4 pb-4">
        {/* 맨 위: 이번 주 한눈에 (개선 프롬프트 3-2) */}
        <WeekGlance className={card} />

        <section aria-labelledby="skills-h" className={card}>
          <h2 id="skills-h" className={heading}>
            {t('parent.skillsTitle')}
          </h2>
          <p data-skill-map className="text-lg leading-relaxed">
            {skills.map((s, i) => (
              <span key={s.id}>
                {i > 0 ? ' · ' : ''}
                {t(skillKey(s.id))} {s.status === 'done' ? '✓' : t(s.status === 'practicing' ? 'parent.skillPractice' : 'parent.skillLater')}
              </span>
            ))}
          </p>
          <h3 className="mb-1 mt-3 text-xl font-bold">{t('parent.weekSuggestTitle')}</h3>
          {weekBonus ? (
            <>
              <p data-week-suggest={weekBonus} className="text-lg font-bold">
                {t('quick.extra')}: {t(`${weekBonus}.title`)}
              </p>
              <p className="text-lg">
                {t('parent.bonusHome.intro')} {t(`parent.bonusHome.${weekBonus}`)}
              </p>
            </>
          ) : (
            <>
              <p data-week-suggest="" className="text-lg font-bold">{week.lessonId ? t(lessonKey(week.lessonId, 'title')) : t('parent.weekSuggestEnjoy')}</p>
              {week.reason !== 'enjoy' && <p className="text-lg">{t(week.reason === 'hints' ? 'parent.weekSuggestHints' : 'parent.weekSuggestNext')}</p>}
            </>
          )}
        </section>

        <section aria-labelledby="start-h" className={card}>
          <h2 id="start-h" className={heading}>
            {t('parent.startVillage')}
          </h2>
          <p className="mb-3 text-lg">{t('parent.startVillageHint')}</p>
          <div role="radiogroup" aria-labelledby="start-h" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              role="radio"
              aria-checked={game.startRegion === null}
              onClick={() => dispatch({ type: 'setStartRegion', region: null })}
              className={`min-h-[56px] rounded-3xl border-4 px-3 text-lg font-bold ${game.startRegion === null ? 'border-wood bg-apricot' : 'border-transparent bg-cream'}`}
            >
              {t('parent.startVillageAuto')}
            </button>
            {REGIONS.map((region) => (
              <button
                key={region.id}
                type="button"
                role="radio"
                aria-checked={game.startRegion === region.id}
                onClick={() => dispatch({ type: 'setStartRegion', region: region.id })}
                className={`min-h-[56px] rounded-3xl border-4 px-3 text-lg font-bold ${game.startRegion === region.id ? 'border-wood bg-apricot' : 'border-transparent bg-cream'}`}
              >
                {tKey(region.nameKey)}
              </button>
            ))}
          </div>
        </section>

        {/* 수의 크기: 아이 첫 화면에서 옮김. 처음 값은 보통. */}
        <section aria-labelledby="level-h" className={card}>
          <h2 id="level-h" className={heading}>
            {t('level.label')}
          </h2>
          <p className="mb-3 text-lg">{t('level.hint')}</p>
          {/* 최근 기록으로 본 한 줄 제안 (바꾸는 건 어른이) */}
          {levelHint && (
            <p data-level-suggest={levelHint} className="mb-3 rounded-2xl bg-sun/70 px-4 py-2 text-lg font-semibold">
              {t(levelHint === 'harder' ? 'level.suggestHarder' : 'level.suggestEasier')}
            </p>
          )}
          <LevelPicker />
        </section>

        <section aria-labelledby="easy-h" className={card}>
          <h2 id="easy-h" className={heading}>
            {t('parent.easyRead')}
          </h2>
          <p className="mb-3 text-lg">{t('parent.easyReadHint')}</p>
          <button
            type="button"
            role="switch"
            aria-checked={easyRead}
            aria-labelledby="easy-h"
            onClick={() => setEasyRead(!easyRead)}
            className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-3xl border-4 px-5 text-xl font-bold ${easyRead ? 'border-wood bg-apricot' : 'border-transparent bg-cream'}`}
          >
            <span className="min-w-0 flex-1 text-left leading-tight">{easyRead ? t('parent.easyReadOn') : t('parent.easyReadOff')}</span>
            <span className={`flex h-9 w-16 shrink-0 items-center rounded-full p-1 ${easyRead ? 'justify-end bg-wood' : 'justify-start bg-bark/30'}`} aria-hidden="true">
              <span className="h-7 w-7 rounded-full bg-cream shadow-pop-sm" />
            </span>
          </button>
        </section>

        <section aria-labelledby="progress-h" className={card}>
          <h2 id="progress-h" className={heading}>
            <BarChart3 size={28} aria-hidden />
            {t('parent.progressTitle')}
          </h2>
          <ul className="text-lg">
            <li>{t('parent.lessonsDone', { n: formatNumber(game.completedLessons.length), total: formatNumber(LESSONS.length) })}</li>
            <li>{t('parent.furnitureOwned', { n: formatNumber(furnitureCount) })}</li>
          </ul>
        </section>

        <WeekChart className={card} />

        {/* 놀이별 기록: 몇 번 했는지, 한 번에 맞혔는지, 힌트를 얼마나 봤는지 */}
        <section aria-labelledby="lessons-h" className={card}>
          <h2 id="lessons-h" className={heading}>
            <BookOpen size={28} aria-hidden />
            {t('parent.lessonsTitle')}
          </h2>
          <p className="mb-3 text-base">{t('parent.lessonsIntro')}</p>
          {/* 힌트를 많이 본 놀이: 탓하지 않고 '함께 해 보면 좋아요'로 */}
          {practice.length > 0 && (
            <div data-practice className="mb-3 rounded-2xl border-2 border-dashed border-oak/60 bg-cream/80 px-4 py-3">
              <p className="text-lg font-bold">{t('parent.practiceTitle')}</p>
              <ul className="list-disc pl-6 text-base">
                {practice.map((l) => (
                  <li key={l.id}>{t(lessonKey(l.id, 'title'))}</li>
                ))}
              </ul>
              <p className="mt-1 text-base">{t('parent.practiceTip')}</p>
            </div>
          )}
          {/* 같은 실수가 여러 번 나왔을 때만: 어떤 실수인지와 도와줄 말 (mistakes.ts) */}
          {mistakes.length > 0 && (
            <div data-mistakes className="mb-3 rounded-2xl border-2 border-dashed border-oak/60 bg-cream/80 px-4 py-3">
              <p className="text-lg font-bold">{t('parent.mistakesTitle')}</p>
              <ul className="flex flex-col gap-2 text-base">
                {mistakes.map((m) => (
                  <li key={m.kind} data-mistake={m.kind}>
                    <p className="font-bold">{t(`parent.mistakes.${m.kind}.what`)}</p>
                    <p>{t(`parent.mistakes.${m.kind}.tip`)}</p>
                    <p>{t('parent.mistakesFrom', { lessons: m.lessons.map((id) => t(lessonKey(id, 'title'))).join(', ') })}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* 뒤 마을로 먼저 간 경우: 앞 마을에서 아직 안 한 놀이 */}
          {skipped.length > 0 && (
            <div data-skipped className="mb-3 rounded-2xl border-2 border-dashed border-oak/60 bg-cream/80 px-4 py-3">
              <p className="text-lg font-bold">{t('parent.skippedTitle')}</p>
              <ul className="list-disc pl-6 text-base">
                {skipped.map((l) => (
                  <li key={l.id}>{t(lessonKey(l.id, 'title'))}</li>
                ))}
              </ul>
              <p className="mt-1 text-base">{t('parent.skippedTip')}</p>
            </div>
          )}
          {REGIONS.map((region) => (
            <details key={region.id} data-region-record={region.id} open={folds[region.id].open} className="mb-2 last:mb-0">
              <summary className="min-h-[48px] cursor-pointer py-1">
                <h3 className="inline text-xl font-bold">
                  <RegionIcon id={region.id} size={28} inline /> {tKey(region.nameKey)}
                </h3>
                <span className="block pl-1 text-base">{t('hall.progress', { total: formatNumber(folds[region.id].total), done: formatNumber(folds[region.id].done) })}</span>
              </summary>
              <ul className="flex flex-col gap-2">
                {LESSONS.filter((l) => l.region === region.id).map((lesson) => {
                  const s = game.lessonStats[lesson.id];
                  return (
                    <li key={lesson.id} data-lesson={lesson.id} className="rounded-2xl bg-cream/80 px-4 py-2">
                      <p className="text-lg font-bold">{t(lessonKey(lesson.id, 'title'))}</p>
                      {s ? (
                        <p className="text-base">
                          {t('parent.stats', { plays: formatNumber(s.plays), firstTry: formatNumber(s.firstTry), hints: formatNumber(s.hints), boost: (s.boost ?? 0) < 0 ? t('parent.gentleLevel') : formatNumber(s.boost ?? 0) })}
                          <br />
                          {t('parent.lastPlayed', { time: formatDateTime(new Date(s.lastPlayed)) })}
                        </p>
                      ) : (
                        <p className="text-base">{t('parent.notPlayed')}</p>
                      )}
                    </li>
                  );
                })}
                {/* 보너스 놀이: 무엇을 기르는 놀이인지와 지금 단계 */}
                {bonusesIn(region.id).map((b) => (
                  <BonusRow key={b.screen} bonus={b} />
                ))}
              </ul>
            </details>
          ))}
        </section>

        <details className={card}>
          <summary className="cursor-pointer">
            <h2 className={heading}>
              <ShieldCheck size={28} aria-hidden />
              {t('parent.privacyTitle')}
            </h2>
          </summary>
          <p className="text-lg">{t('parent.privacyBody')}</p>
        </details>

        <details className={card}>
          <summary className="cursor-pointer">
            <h2 className={heading}>
              <Chest size={28} aria-hidden />
              {t('parent.ledgerTitle')}
            </h2>
          </summary>
          <p className="text-lg">{t('parent.ledgerBody')}</p>
        </details>

        {/* 쉬어 가기 알림 */}
        <section aria-labelledby="break-h" className={card}>
          <h2 id="break-h" className={heading}>
            <Clock size={28} aria-hidden />
            {t('breaks.setting')}
          </h2>
          <p className="mb-3 text-lg">{t('breaks.settingBody')}</p>
          <div role="radiogroup" aria-labelledby="break-h" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([0, 15, 20, 30] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={breakMinutes === m}
                onClick={() => setBreakMinutes(m)}
                className={`min-h-[56px] rounded-3xl border-4 px-3 text-lg font-bold ${breakMinutes === m ? 'border-wood bg-apricot' : 'border-transparent bg-cream'}`}
              >
                {m === 0 ? t('breaks.off') : t('breaks.minutes', { n: formatNumber(m) })}
              </button>
            ))}
          </div>
        </section>

        <BackupSection className={card} />

        <InstallSection className={card} />

        <section aria-labelledby="reset-h" className="rounded-[2rem] border-4 border-dashed border-bark/30 p-5">
          <h2 id="reset-h" className={heading}>
            <Trash2 size={28} aria-hidden />
            {t('parent.resetTitle')}
          </h2>
          {step === 'done' ? (
            <p role="status" className="text-lg font-semibold">
              {t('parent.resetDone')}
            </p>
          ) : step === 'confirm' ? (
            <div role="alertdialog" aria-labelledby="reset-h" aria-describedby="reset-warning" className="flex flex-col gap-3">
              <p id="reset-warning" className="text-lg font-semibold">
                {t('parent.resetWarning')}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <BigButton variant="soft" onClick={() => setStep('idle')}>
                  {t('parent.cancel')}
                </BigButton>
                <BigButton onClick={eraseAll}>{t('parent.resetConfirm')}</BigButton>
              </div>
            </div>
          ) : (
            <>
              <p className="mb-3 text-lg">{t('parent.resetBody')}</p>
              <BigButton variant="soft" className="w-full" onClick={() => setStep('confirm')}>
                <Trash2 size={24} aria-hidden />
                {t('parent.resetButton')}
              </BigButton>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function BonusRow({ bonus }: { bonus: ReturnType<typeof bonusesIn>[number] }) {
  const { t, formatNumber } = useI18n();
  const stage = stageAt(bonus.key);
  const score = stage === null ? undefined : readBonusScores()[bonus.screen];
  return (
    <li data-bonus-row={bonus.screen} data-bonus-stage={stage ?? undefined} className="rounded-2xl border-2 border-dashed border-oak/60 bg-cream/80 px-4 py-2">
      <p className="text-lg font-bold">
        {t('quick.extra')}: {t(`${bonus.screen}.title`)}
      </p>
      <p className="text-base">
        {t(`parent.bonus.${bonus.screen}`)}
        <br />
        {stage === null ? t('parent.notPlayed') : t('parent.bonus.stage', { n: formatNumber(stage) })}
        {score && (
          <span data-bonus-score={`${score.first}/${score.of}`}>
            {' · '}
            {t('parent.bonus.score', { n: formatNumber(score.first), total: formatNumber(score.of) })}
          </span>
        )}
        {score && struggled(score) && isScored(bonus.screen) && (
          <span data-bonus-home="" className="mt-1 block font-semibold">
            {t('parent.bonusHome.intro')} {t(`parent.bonusHome.${bonus.screen}`)}
          </span>
        )}
      </p>
    </li>
  );
}
