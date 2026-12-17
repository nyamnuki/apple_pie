import AssetIcon from '../../components/AssetIcon';
import SpeakButton from '../../components/SpeakButton';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { useI18n } from '../../i18n';
import type { TodayPick } from './todayPick';

// 오늘의 놀이 버튼: 놀이 그림 + 이름. 누르면 바로 그 놀이의 첫 장면(살펴보기)으로.
// 글을 아직 못 읽는 아이를 위해 옆에 이름 듣기 (녹음된 놀이 이름).
export default function TodayButton({ pick, onPlay, className = '' }: { pick: TodayPick; onPlay: () => void; className?: string }) {
  const { t } = useI18n();
  const lesson = getLesson(pick.lessonId);
  const icon = MATH_ITEMS[lesson.icon];
  const title = t(lessonKey(lesson.id, 'title'));
  return (
    <div className={`relative w-full ${className}`} data-today={pick.lessonId} data-today-kind={pick.kind}>
      <button
        type="button"
        onClick={onPlay}
        aria-label={t('today.aria', { title })}
        className="flex min-h-[76px] w-full items-center gap-3 rounded-3xl bg-sage py-2 pl-3 pr-[4.25rem] text-left text-bark shadow-pop transition-transform duration-100 active:translate-y-1 active:shadow-pop-sm"
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cream">
          <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={42} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-tight">{pick.kind === 'review' ? t('today.again') : t('today.label')}</span>
          <span className="block text-xl font-bold leading-tight">{title}</span>
        </span>
      </button>
      <SpeakButton text={title} className="absolute right-2 top-1/2 z-10 -translate-y-1/2 bg-cream/90" />
    </div>
  );
}
