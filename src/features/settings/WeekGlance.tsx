import { Star } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n, type TranslationKey } from '../../i18n';
import { weekGlance } from './weekGlance';
import { readBonusDays } from '../bonus/bonusDays';
import { countingIsNew, playMinutes, playTimeSince, readPlayTime } from './playTime';
import type { SkillId } from './skills';

// 어른 화면 맨 위 카드 한 장: 이번 주 놀이한 날, 끝낸 놀이, 새로 익힌 것, 힌트를 많이 본 것과 집에서 해 볼 놀이
export default function WeekGlance({ className }: { className: string }) {
  const { t, locale, formatNumber } = useI18n();
  const { game } = useGame();
  const g = weekGlance(game, new Date(), Object.keys(readBonusDays()));
  const time = playMinutes(readPlayTime(), new Date());
  const since = playTimeSince();
  const dateFmt = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' });
  const sinceText = since ? dateFmt.format(new Date(`${since}T12:00:00`)) : null;
  const skillName = (id: SkillId) => t(`parent.skills.${id}` as TranslationKey);

  return (
    <section aria-labelledby="glance-h" data-glance className={className}>
      <h2 id="glance-h" className="mb-2 flex items-center gap-2 text-2xl font-bold">
        <Star size={28} aria-hidden />
        {t('glance.title')}
      </h2>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <p data-glance-days={g.days} className="rounded-2xl bg-cream/80 px-3 py-2 text-lg font-bold leading-snug">
          {t('glance.days', { n: formatNumber(g.days) })}
        </p>
        <p data-glance-games={g.games} className="rounded-2xl bg-cream/80 px-3 py-2 text-lg font-bold leading-snug">
          {t('glance.games', { n: formatNumber(g.games) })}
        </p>
      </div>
      <p data-glance-time={time.week} className="mb-3 rounded-2xl bg-cream/80 px-3 py-2 text-lg font-bold leading-snug">
        {t('glance.time', { week: formatNumber(time.week), today: formatNumber(time.today) })}
        <span className="block text-base font-normal">
          {t('glance.timeHint')}
          {sinceText && countingIsNew(since) ? ` ${t('glance.timeNew', { date: sinceText })}` : ''}
        </span>
      </p>
      <h3 className="text-xl font-bold">{t('glance.newSkills')}</h3>
      <p data-glance-new className="mb-3 text-lg">
        {g.newSkills.length > 0 ? g.newSkills.map(skillName).join(' · ') : t('glance.none')}
      </p>
      <h3 className="text-xl font-bold">{t('glance.hintTitle')}</h3>
      {g.hintSkills.length > 0 ? (
        <ul data-glance-hints className="mt-1 flex flex-col gap-2">
          {g.hintSkills.map((id) => (
            <li key={id} data-glance-home={id} className="rounded-2xl border-2 border-dashed border-oak/60 bg-cream/80 px-4 py-2">
              <p className="text-lg font-bold">{skillName(id)}</p>
              <p className="text-base">
                <span className="font-semibold">{t('glance.homeTitle')}: </span>
                {t(`glance.home.${id}` as TranslationKey)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="text-lg">{t('glance.hintNone')}</p>
          {g.playedSkill && (
            <div data-glance-home={g.playedSkill} data-glance-played className="mt-2 rounded-2xl border-2 border-dashed border-oak/60 bg-cream/80 px-4 py-2">
              <p className="text-lg font-bold">{skillName(g.playedSkill)}</p>
              <p className="text-base">
                <span className="font-semibold">{t('glance.homeTitle')}: </span>
                {t(`glance.home.${g.playedSkill}` as TranslationKey)}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
