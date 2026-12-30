import { useI18n } from '../../i18n';
import PetArt from '../pets/PetArt';
import OutfitArt, { OUTFIT_VIEWBOX } from '../outfits/OutfitArt';
import { giftProgress } from './nextGift';

// 다음 선물까지 남은 스티커를 칸으로 보여 준다 (한 칸 = 스티커 한 장). 끝에는 무엇인지 모르게 그림자만 보인다.
export default function GiftBar({ stickerCount }: { stickerCount: number }) {
  const { t, formatNumber } = useI18n();
  const p = giftProgress(stickerCount);
  if (!p) return null;
  const left = p.need - p.have;
  const caption = t('stickers.giftLeft', { n: formatNumber(left) });
  return (
    <div
      role="progressbar"
      aria-label={t('stickers.giftBar')}
      aria-valuemin={0}
      aria-valuemax={p.need}
      aria-valuenow={p.have}
      aria-valuetext={caption}
      data-gift={p.gift.id}
      className="mb-3 flex items-center gap-3 rounded-2xl bg-white/70 p-3 shadow-pop-sm"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p aria-hidden="true" className="text-base font-semibold">
          {caption}
        </p>
        <div aria-hidden="true" className="flex gap-1">
          {Array.from({ length: p.need }, (_, i) => (
            <span
              key={i}
              data-filled={i < p.have || undefined}
              className={`h-5 flex-1 rounded-full ${i < p.have ? 'bg-sun ring-2 ring-wood/40' : 'border-2 border-dashed border-bark/30'}`}
            />
          ))}
        </div>
      </div>
      <span aria-hidden="true" className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-lavender/60">
        <svg
          viewBox={p.gift.kind === 'pet' ? '0 0 64 64' : OUTFIT_VIEWBOX[p.gift.id]}
          width="44"
          height="44"
          className="overflow-visible opacity-30 brightness-0"
        >
          {p.gift.kind === 'pet' ? <PetArt id={p.gift.id} /> : <OutfitArt id={p.gift.id} />}
        </svg>
        <span className="text-halo absolute text-2xl font-bold text-bark">?</span>
      </span>
    </div>
  );
}
