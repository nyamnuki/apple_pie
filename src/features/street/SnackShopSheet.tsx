import { useState } from 'react';
import BigButton from '../../components/BigButton';
import ResourceChip from '../../components/ResourceChip';
import Character from '../../components/characters/Character';
import { X } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import { useBackHandler } from '../../app/backButton';
import { useI18n } from '../../i18n';
import { bundleEntries, canAfford } from '../../utils/bundles';
import type { RegionId } from '../../types/resources';
import SnackArt from './SnackArt';
import { Awning } from './StreetArt';
import { SNACKS, getShop, shopNameKey, snackNameKey, snacksOf } from './snacks';

// 간식가게 창: 그 마을 간식 2가지. 처음엔 재료를 내고 사 먹고, 맛본 간식은 공짜로 또 먹는다.
// 먹으면 루루가 폴짝 뛰고 '냠냠' 말이 나온다 (움직임 줄이기에서는 뛰지 않는다: 전역 CSS).
// 휴대폰 뒤로 가기·Esc·닫기는 이 창만 닫는다.
export default function SnackShopSheet({ region, onClose }: { region: RegionId; onClose: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { game, dispatch } = useGame();
  useBackHandler(onClose);
  const shop = getShop(region);
  const snacks = snacksOf(region);
  // 방금 먹은 간식 (말풍선과 폴짝). 같은 간식을 또 먹어도 다시 뛰도록 횟수를 key 로 쓴다.
  const [eaten, setEaten] = useState<{ id: string; n: number } | null>(null);
  const name = tKey(shopNameKey(region));

  const eat = (id: string) => {
    if (!game.snacks.includes(id)) dispatch({ type: 'buySnack', snackId: id });
    setEaten((e) => ({ id, n: (e?.n ?? 0) + 1 }));
  };

  const said = eaten ? t('street.yum', { name: tKey(snackNameKey(eaten.id)) }) : t('street.shopHello');

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-bark/40 p-3 sm:items-center" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="shop-name" data-shop={region} className="storybook-card flex max-h-full w-full max-w-md flex-col overflow-y-auto rounded-[2rem] pb-4">
        <Awning color={shop.awning} />
        <div className="flex items-center gap-2 px-4 pt-2">
          <h2 id="shop-name" className="min-w-0 flex-1 text-2xl font-bold">
            {name}
          </h2>
          <BigButton autoFocus variant="soft" size="icon" onClick={onClose} aria-label={t('math.close')}>
            <X size={26} strokeWidth={3} aria-hidden />
          </BigButton>
        </div>

        {/* 가게 친구의 말 (먹으면 '냠냠') */}
        <div className="flex items-end gap-2 px-4 pt-1">
          <span key={eaten ? `${eaten.id}-${eaten.n}` : 'hello'} className={eaten ? 'animate-hop' : undefined}>
            <Character id={eaten ? 'lulu' : shop.keeper} expression={eaten ? 'happy' : 'default'} size={64} />
          </span>
          <p aria-live="polite" className="min-w-0 flex-1 rounded-3xl bg-cream px-4 py-2 text-lg font-semibold shadow-pop-sm">
            {said}
          </p>
        </div>

        <ul className="mt-3 grid gap-3 px-4">
          {snacks.map((snack) => {
            const tasted = game.snacks.includes(snack.id);
            const affordable = canAfford(game.resources, snack.cost);
            const snackName = tKey(snackNameKey(snack.id));
            return (
              <li key={snack.id} data-snack={snack.id} className="flex flex-wrap items-center gap-3 rounded-3xl bg-cream/80 p-3 ring-2 ring-bark/10">
                <span key={eaten?.id === snack.id ? eaten.n : 0} className={eaten?.id === snack.id ? 'animate-hop' : undefined}>
                  <SnackArt snack={snack} size={60} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-bold leading-tight">{snackName}</span>
                  {tasted ? (
                    <span className="mt-1 block text-base font-semibold text-wood">{t('street.tasted')}</span>
                  ) : (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {bundleEntries(snack.cost).map(([id, n]) => (
                        <ResourceChip key={id} id={id} amount={game.resources[id] ?? 0} need={n} />
                      ))}
                    </span>
                  )}
                </span>
                <BigButton
                  variant={tasted ? 'sage' : 'primary'}
                  disabled={!tasted && !affordable}
                  onClick={() => eat(snack.id)}
                  aria-label={t(tasted ? 'street.eatAgainLabel' : 'street.buyLabel', { name: snackName })}
                  className="ml-auto"
                >
                  {t(tasted ? 'street.eatAgain' : 'street.buy')}
                </BigButton>
                {!tasted && !affordable && <span className="w-full text-base">{t('street.needMore')}</span>}
              </li>
            );
          })}
        </ul>

        <p className="mt-3 px-4 text-base">{t('street.firstOnly')}</p>
        {/* 간식 도감: 모든 마을 간식 중 맛본 수 */}
        <p className="mt-1 px-4 text-lg font-bold" data-snack-book>
          {t('street.snackBook', { n: formatNumber(game.snacks.length), total: formatNumber(SNACKS.length) })}
        </p>
      </div>
    </div>
  );
}
