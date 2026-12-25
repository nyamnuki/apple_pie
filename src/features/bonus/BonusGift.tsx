import { useEffect, useState } from 'react';
import ResourceChip from '../../components/ResourceChip';
import { useGame } from '../../app/GameProvider';
import { useI18n } from '../../i18n';
import type { BonusScreen } from '../../app/screens';
import { giftFor, giftedToday, takeGift } from './gift';

// 보너스 놀이가 끝난 화면의 작은 선물 (gift.ts). 오늘 이미 받은 놀이에서는 아무것도 그리지 않는다.
export default function BonusGift({ screen }: { screen: BonusScreen }) {
  const { t } = useI18n();
  const { dispatch } = useGame();
  const gift = giftFor(screen);
  const [fresh] = useState(() => !giftedToday().includes(screen));
  useEffect(() => {
    if (gift && takeGift(screen)) dispatch({ type: 'gift', resource: gift });
  }, [gift, screen, dispatch]);
  if (!gift || !fresh) return null;
  return (
    <p data-bonus-gift={gift} className="col-span-full flex items-center justify-center gap-2 text-center text-lg font-semibold leading-tight">
      <span className="min-w-0">{t('quick.gift')}</span>
      <ResourceChip id={gift} amount={1} prefix="+" />
    </p>
  );
}
