import { Info } from './icons';
import BigButton from './BigButton';
import { useI18n } from '../i18n';
import type { LoadStatus } from '../services/storage/gameSave';

// 저장 관련 안내 (저장할 수 없는 브라우저이거나, 망가진 저장본을 새로 시작했을 때만 보인다)
export default function SaveNotice({ status, onClose }: { status: LoadStatus; onClose: () => void }) {
  const { t } = useI18n();
  if (status !== 'recovered' && status !== 'unavailable') return null;
  return (
    // relative: 처음 화면의 배경 그림(fixed) 위로 올린다. 없으면 안내가 그림 뒤에 통째로 가려진다 (2026-12-30 에 찾음)
    <div role="status" className="relative mb-3 flex items-center gap-3 rounded-3xl border-2 border-bark/10 bg-cream p-3 shadow-pop-sm">
      <Info size={28} className="shrink-0 text-wood" aria-hidden />
      <p className="flex-1 text-base font-semibold">{t(status === 'recovered' ? 'save.recovered' : 'save.notSaved')}</p>
      <BigButton variant="soft" className="!min-h-[48px] !px-4 !text-lg" onClick={onClose}>
        {t('common.ok')}
      </BigButton>
    </div>
  );
}
