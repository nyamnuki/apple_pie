import BonusArt from '../bonus/BonusArt';
import { bonusesIn, playedAt } from '../bonus/bonus';
import { Check } from '../../components/icons';
import { useI18n } from '../../i18n';
import type { RegionId } from '../../types/resources';

// 그 마을의 보너스 놀이 도장: 끝까지 해 본 놀이는 그림과 체크, 아직이면 점선과 흐린 그림.
// 새로 적는 것은 없다: 놀이마다 있는 단계 기록에서 해 봤는지만 본다 (단계는 오르내리므로 보여 주지 않는다)
export default function BonusStamps({ region }: { region: RegionId }) {
  const { t, formatNumber } = useI18n();
  const games = bonusesIn(region).map((b) => ({ ...b, played: playedAt(b.key) }));
  if (games.length === 0) return null;
  const have = games.filter((g) => g.played).length;
  return (
    <div className="mt-4 border-t-2 border-dashed border-bark/20 pt-3" data-bonus-stamps={`${have}/${games.length}`}>
      <h3 className="mb-2 text-base font-semibold">{t('stickers.bonus', { n: formatNumber(have), total: formatNumber(games.length) })}</h3>
      <ul className="flex flex-wrap gap-3">
        {games.map((g) => (
          <li
            key={g.screen}
            data-bonus-stamp={g.screen}
            data-stamped={g.played}
            aria-label={t(g.played ? 'stickers.bonusDone' : 'stickers.bonusTodo', { name: t(`${g.screen}.title`) })}
            className={`relative flex h-[68px] w-[68px] items-center justify-center rounded-full ${g.played ? 'border-4 border-coral bg-white shadow-pop-sm' : 'border-4 border-dashed border-bark/25'}`}
          >
            <span aria-hidden="true" className={g.played ? '' : 'opacity-30 grayscale'}>
              <BonusArt screen={g.screen} />
            </span>
            {g.played && (
              <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-cream bg-coral text-bark">
                <Check size={16} strokeWidth={3.5} aria-hidden />
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
