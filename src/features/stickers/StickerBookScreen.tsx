import { useEffect, useState } from 'react';
import { useDailyRead } from '../../services/speech/useDailyRead';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import RegionIcon from '../../components/RegionIcon';
import AssetIcon from '../../components/AssetIcon';
import { STICKERS, nextSticker, stickerEmoji } from '../../data/stickers/stickers';
import { REGIONS, getRegion } from '../../data/regions/regions';
import { isRegionOpen, regionProgress } from '../../utils/regions';
import { Lock } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import { nextPetGoal } from '../pets/pets';
import Closet from '../outfits/Closet';
import Rosette from '../../components/art/Rosette';
import StickerCloseUp from './StickerCloseUp';
import GrowthMap from './GrowthMap';
import GiftBar from './GiftBar';
import { markStickersSeen, unseenStickers } from './newStickers';
import BonusStamps from './BonusStamps';

// 스티커 도감: 마을마다 6칸. 모은 스티커는 그림과 이름, 아직 없는 칸은 점선 테두리와 '?' (색만으로 구분하지 않음)
export default function StickerBookScreen({ onBack }: { onBack: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const owned = new Set(game.stickers);
  const goal = nextPetGoal(owned.size);
  // 새로 받은 스티커: 이번에 도감을 보는 동안은 '새로'를 붙여 두고, 연 순간 다 본 것으로 적는다 (다음에 열면 사라진다)
  const [fresh] = useState(() => new Set(unseenStickers(game.stickers)));
  useEffect(() => markStickersSeen(game.stickers), [game.stickers]);
  useDailyRead('stickers', [t('stickers.title')]);
  // 크게 보기: 모은 스티커(도감 순서) 중 몇 번째인지. 닫으면 그 스티커 버튼으로 초점을 돌린다
  const ownedList = STICKERS.filter((s) => owned.has(s.id));
  const [open, setOpen] = useState<number | null>(null);
  const close = () => {
    const id = open === null ? null : ownedList[open]?.id;
    setOpen(null);
    if (id) requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-sticker="${id}"] button`)?.focus());
  };

  return (
    <AppShell background="bg-gradient-to-b from-lavender/60 via-cream to-wheat">
      <ScreenHeader title={t('stickers.title')} onBack={onBack} />
      <p className="mb-1 text-lg">{t('stickers.intro', { n: formatNumber(owned.size), total: formatNumber(STICKERS.length) })}</p>
      {game.dailyDone.length > 0 && <p className="mb-1 text-base font-semibold">{t('stickers.stamps', { n: formatNumber(game.dailyDone.length) })}</p>}
      {goal && <p className="mb-3 text-base font-semibold text-wood">{t('stickers.petGoal', { n: formatNumber(goal.stickers - owned.size) })}</p>}
      <GiftBar stickerCount={owned.size} />
      <GrowthMap />
      <Closet />
      <div className="flex flex-col gap-4 pb-4">
        {REGIONS.map((region) => {
          const list = STICKERS.filter((s) => s.region === region.id);
          const complete = list.every((s) => owned.has(s.id)); // 그 마을 스티커를 다 모았으면 금테두리와 리본
          // 아직 못 가는 마을: 지도와 같은 말로 여는 법을 알려 준다 (빈 칸만 보고 헤매지 않게)
          const unlock = region.unlock;
          const lockLine =
            unlock.type === 'lessons' && !isRegionOpen(region.id, game.completedLessons, game.startRegion)
              ? `${t('map.locked', { count: formatNumber(unlock.count), region: tKey(getRegion(unlock.region).nameKey) })} (${formatNumber(Math.min(unlock.count, regionProgress(unlock.region, game.completedLessons).done))}/${formatNumber(unlock.count)})`
              : null;
          // 열린 마을에서 다음에 받을 칸: 그림자와 '?' (마을 간판과 같이, 무엇이 기다리는지 미리 보인다)
          const coming = lockLine ? null : nextSticker(region.id, game.stickers);
          return (
            <section
              key={region.id}
              aria-labelledby={`stickers-${region.id}`}
              data-complete={complete || undefined}
              className={`storybook-card rounded-[2rem] p-5 ${complete ? 'ring-4 ring-[#E7B24C]' : ''}`}
            >
              <h2 id={`stickers-${region.id}`} className="mb-3 flex items-center gap-2 text-xl font-bold">
                <RegionIcon id={region.id} size={30} />
                {tKey(region.nameKey)}
                <span className="ml-auto text-base font-semibold">
                  {formatNumber(list.filter((s) => owned.has(s.id)).length)}/{formatNumber(list.length)}
                </span>
              </h2>
              {lockLine && (
                <p data-locked-hint className="-mt-1 mb-3 flex items-center gap-2 text-base font-semibold text-wood">
                  <Lock size={20} aria-hidden className="shrink-0" />
                  {lockLine}
                </p>
              )}
              {complete && (
                <p className="-mt-1 mb-3 flex items-center gap-1 text-base font-bold">
                  <Rosette size={24} />
                  {t('stickers.complete')}
                </p>
              )}
              <ul className="grid grid-cols-3 gap-3">
                {list.map((s) => {
                  const has = owned.has(s.id);
                  const isNew = has && fresh.has(s.id);
                  const isNext = !has && coming?.id === s.id;
                  return (
                    <li
                      key={s.id}
                      data-sticker={s.id}
                      data-owned={has}
                      data-new-sticker={isNew || undefined}
                      data-next-sticker={isNext || undefined}
                      aria-label={has ? tKey(s.nameKey) : isNext ? t('stickers.nextSlot') : t('stickers.missing')}
                      className={`relative flex aspect-square flex-col items-center justify-center gap-1 rounded-3xl p-1 text-center ${has ? 'rotate-[-2deg] bg-white shadow-pop-sm ring-4 ring-white' : isNext ? 'border-4 border-dashed border-[#E0A93B] bg-sun/25' : 'border-4 border-dashed border-bark/25'}`}
                    >
                      {has ? (
                        // 누르면 크게 보기
                        <button
                          type="button"
                          aria-label={t(isNew ? 'stickers.lookNew' : 'stickers.look', { name: tKey(s.nameKey) })}
                          onClick={() => setOpen(ownedList.findIndex((o) => o.id === s.id))}
                          className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-3xl"
                        >
                          <AssetIcon path={s.art} emoji={stickerEmoji(s.art)} size={56} />
                          <span className="text-sm font-semibold leading-tight">{tKey(s.nameKey)}</span>
                          {isNew && (
                            <span aria-hidden="true" className="absolute -right-2 -top-2 rotate-6 rounded-full border-2 border-cream bg-coral px-2 py-0.5 text-sm font-bold leading-none text-bark shadow-pop-sm">
                              {t('stickers.new')}
                            </span>
                          )}
                        </button>
                      ) : isNext ? (
                        <span aria-hidden="true" className="relative flex items-center justify-center">
                          <span className="opacity-30 brightness-0">
                            <AssetIcon path={s.art} emoji={stickerEmoji(s.art)} size={56} />
                          </span>
                          <span className="text-halo absolute text-3xl font-bold text-bark">?</span>
                        </span>
                      ) : (
                        <span aria-hidden="true" className="text-3xl font-bold text-bark/75">
                          ?
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <BonusStamps region={region.id} />
            </section>
          );
        })}
      </div>
      {open !== null && ownedList[open] && <StickerCloseUp list={ownedList} index={open} onIndex={setOpen} onClose={close} />}
    </AppShell>
  );
}
