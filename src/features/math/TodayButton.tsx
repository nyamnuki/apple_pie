import AssetIcon from '../../components/AssetIcon';
import SpeakButton from '../../components/SpeakButton';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { useI18n } from '../../i18n';
import type { TodayPick } from './todayPick';
import { useGame } from '../../app/GameProvider';
import { isBasketDay } from '../basket/basket';
import RegionIcon from '../../components/RegionIcon';
import { getRegion } from '../../data/regions/regions';
import type { TranslationKey } from '../../i18n';
import { readDayLog, WRAP_EVERY } from '../wrapUp/dayLog';

// 오늘의 놀이 버튼: 놀이 그림 + 이름. 누르면 바로 그 놀이의 첫 장면(살펴보기)으로.
// 색은 놀이 구역의 라벤더 (누르면 들어가는 놀이 화면과 같은 색).
// 글을 아직 못 읽는 아이를 위해 옆에 이름 듣기 (녹음된 놀이 이름).
export default function TodayButton({ pick, onPlay, className = '' }: { pick: TodayPick; onPlay: () => void; className?: string }) {
  const { t, formatNumber } = useI18n();
  const { game } = useGame();
  const lesson = getLesson(pick.lessonId);
  // 모두 해 본 아이: 오늘의 놀이는 복습 바구니 (끝낸 놀이를 섞어서 몇 문제). 오늘 채웠으면 다시 해 보기 놀이로
  const basket = isBasketDay(pick, game.completedLessons);
  const icon = MATH_ITEMS[basket ? 'apple' : lesson.icon];
  const title = basket ? t('basket.title') : t(lessonKey(lesson.id, 'title'));
  // 어느 마을의 놀이인지 작은 마을 딱지로 (누르면 그 마을 안의 놀이로 바로 간다는 걸 미리 보여 줌). 바구니는 여러 마을이 섞여서 없음
  const region = basket ? null : getRegion(lesson.region);
  const regionName = region ? t(region.nameKey as TranslationKey) : '';
  // 오늘 목표 알맹이 3개: 오늘 끝낸 놀이만큼 채워진다. 끝까지 한 덤 놀이도 센다 (마무리 장면이 나오는 3개와 같은 수).
  // 다른 어린이 수학 앱의 '오늘 목표'처럼 오늘 얼마나 했는지만 보여 준다. 연속 일수·벌은 없다.
  const log = readDayLog();
  const done = Math.min(log.lessons.length + log.bonus.length, WRAP_EVERY);
  const goalText = t('today.goal', { n: formatNumber(done), total: formatNumber(WRAP_EVERY) });
  const aria = `${region ? t('today.ariaWhere', { title, region: regionName }) : t('today.aria', { title })}. ${goalText}`;
  return (
    <div className={`flex w-full items-center gap-2 ${className}`} data-today={pick.lessonId} data-today-kind={pick.kind} data-today-basket={basket ? '' : undefined}>
      <button
        type="button"
        onClick={onPlay}
        aria-label={aria}
        className="flex min-h-[76px] [@media(min-height:501px)_and_(max-height:700px)]:min-h-[68px] [@media(min-height:501px)_and_(max-height:700px)]:py-1 [@media(min-height:501px)_and_(max-height:600px)]:!min-h-[64px] [@media(max-height:400px)]:min-h-[64px] [@media(max-height:400px)]:py-0.5 min-w-0 flex-1 items-center gap-3 rounded-3xl bg-lavender py-2 pl-3 pr-4 text-left text-bark shadow-pop transition-transform duration-100 active:translate-y-1 active:shadow-pop-sm"
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cream">
          <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={42} />
        </span>
        <span data-today-words="" className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-semibold leading-tight">
            <span>{basket ? t('today.basket') : pick.kind === 'review' ? t('today.again') : t('today.label')}</span>
            {region && (
              <span data-today-region={region.id} className="inline-flex items-center gap-1 rounded-full bg-sky px-1.5 py-px text-xs font-semibold">
                <RegionIcon id={region.id} size={14} />
                {regionName}
              </span>
            )}
          </span>
          <span className="block text-xl font-bold leading-tight">{title}</span>
        </span>
        <span data-today-goal={done} aria-hidden="true" className="flex shrink-0 flex-col gap-1">
          {Array.from({ length: WRAP_EVERY }, (_, i) => (
            <span
              key={i}
              data-goal-dot={i < done ? 'done' : 'todo'}
              className={`block h-3 w-3 rounded-full border-2 ${i < done ? 'border-wood bg-wood' : 'border-bark/35 bg-cream/70'} ${done >= WRAP_EVERY ? 'animate-pop' : ''}`}
            />
          ))}
        </span>
      </button>
      <SpeakButton text={title} className="bg-cream/90" />
    </div>
  );
}
