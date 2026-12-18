import Character from '../../components/characters/Character';
import { Lock } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useI18n, type TranslationKey } from '../../i18n';
import { useSound } from '../../services/audio/SoundProvider';
import { useEffect, useState } from 'react';
import OutfitArt, { OUTFIT_VIEWBOX } from './OutfitArt';
import { markOutfitsSeen, unseenOutfits } from '../stickers/newStickers';
import { OUTFITS, isUnlocked, nextOutfit, type OutfitSlot } from './outfits';

const SLOT_TITLE: Record<OutfitSlot, TranslationKey> = { hat: 'outfits.hats', scarf: 'outfits.scarves' };

// 루루 옷장 (스티커 도감 맨 위): 왼쪽에 지금 모습, 오른쪽에 모자·스카프 고르기.
// 아직 안 열린 옷은 자물쇠와 '스티커 ○장' (색만으로 구분하지 않음), 누를 수 없다.
export default function Closet() {
  const { t, tKey, formatNumber } = useI18n();
  const { game, dispatch } = useGame();
  const { play } = useSound();
  const count = game.stickers.length;
  const next = nextOutfit(count);
  // 새로 열린 옷: 처음 볼 때만 '새로' (도감 스티커와 같은 방식)
  const openIds = OUTFITS.filter((o) => isUnlocked(o, count)).map((o) => o.id);
  const openKey = openIds.join(',');
  const [fresh] = useState(() => new Set(unseenOutfits(openIds)));
  useEffect(() => markOutfitsSeen(openKey ? openKey.split(',') : []), [openKey]);

  return (
    <section aria-labelledby="closet-title" className="storybook-card mb-4 flex flex-col items-center gap-3 rounded-[2rem] p-5 sm:flex-row sm:items-start">
      <div className="flex flex-col items-center">
        <h2 id="closet-title" className="text-xl font-bold">
          {t('outfits.title')}
        </h2>
        <Character expression="happy" size={120} />
      </div>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        <span id="closet-new" hidden>
          {t('outfits.newOne')}
        </span>
        <p className="text-base font-semibold">{next ? t('outfits.next', { n: formatNumber(next.stickers - count) }) : t('outfits.intro')}</p>
        {(['hat', 'scarf'] as const).map((slot) => {
          const worn = game.outfit[slot];
          const options = OUTFITS.filter((o) => o.slot === slot);
          const wear = (id: (typeof options)[number]['id'] | null) => {
            if (worn === id) return;
            play.place();
            dispatch({ type: 'wear', slot, id });
          };
          return (
            <div key={slot} role="radiogroup" aria-label={t(SLOT_TITLE[slot])} className="flex flex-col gap-1">
              <h3 className="text-lg font-semibold">{t(SLOT_TITLE[slot])}</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={worn === null}
                  onClick={() => wear(null)}
                  className={`flex h-[72px] w-[72px] items-center justify-center rounded-2xl bg-cream p-1 text-sm font-bold shadow-pop-sm ring-4 ${worn === null ? 'ring-wood' : 'ring-transparent'}`}
                >
                  {t('outfits.none')}
                </button>
                {options.map((o) => {
                  const open = isUnlocked(o, count);
                  const name = tKey(`outfits.${o.id}`);
                  const isNew = open && fresh.has(o.id);
                  return (
                    <span key={o.id} className="relative" data-new-outfit-tag={isNew || undefined}>
                    <button
                      type="button"
                      role="radio"
                      data-outfit={o.id}
                      aria-describedby={isNew ? 'closet-new' : undefined}
                      aria-checked={worn === o.id}
                      aria-disabled={!open}
                      aria-label={open ? name : t('outfits.lockedLabel', { name, n: formatNumber(o.stickers) })}
                      onClick={() => (open ? wear(o.id) : play.nope())}
                      className={`flex h-[72px] w-[72px] flex-col items-center justify-center rounded-2xl p-1 ring-4 ${
                        open ? `bg-white shadow-pop-sm ${worn === o.id ? 'ring-wood' : 'ring-transparent'}` : 'border-4 border-dashed border-bark/25 ring-transparent'
                      }`}
                    >
                      {open ? (
                        <svg viewBox={OUTFIT_VIEWBOX[o.id]} width="58" height="52" aria-hidden="true" className="overflow-visible">
                          <g filter="url(#wc-small)">
                            <OutfitArt id={o.id} />
                          </g>
                        </svg>
                      ) : (
                        <>
                          <Lock size={24} aria-hidden className="text-bark/50" />
                          <span aria-hidden="true" className="text-sm font-bold leading-tight text-bark">
                            {t('outfits.needs', { n: formatNumber(o.stickers) })}
                          </span>
                        </>
                      )}
                    </button>
                    {isNew && (
                      <span aria-hidden="true" className="pointer-events-none absolute -right-2 -top-2 rotate-6 rounded-full bg-coral px-2 py-0.5 text-sm font-bold text-bark shadow-pop-sm">
                        {t('stickers.new')}
                      </span>
                    )}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
