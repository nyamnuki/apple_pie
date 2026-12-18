import { useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import AssetIcon from '../../components/AssetIcon';
import BigButton from '../../components/BigButton';
import GuideBubble from '../../components/GuideBubble';
import { useI18n } from '../../i18n';
import { useSound } from '../../services/audio/SoundProvider';
import { getSnackShop, PLATE_MAX, type SnackId, type SnackShopId } from '../../data/map/route';

type Mood = 'welcome' | 'picked' | 'full' | 'eaten';

// 길목의 간식가게: 길을 가다 잠깐 쉬어 가는 곳.
// 간식을 누르면 접시에 담기고(다섯 개까지), 접시 위 간식에 1, 2, 3… 번호가 붙는다.
// '냠냠 먹기'를 누르면 루루가 먹고 접시가 비워진다.
// 돈·재료를 쓰지 않고, 맞고 틀림이 없고, 아무것도 저장하지 않는다.
export default function SnackShopScreen({ shopId, onBack }: { shopId: SnackShopId; onBack: () => void }) {
  const { t, formatNumber } = useI18n();
  const { play } = useSound();
  const shop = getSnackShop(shopId);
  const [plate, setPlate] = useState<SnackId[]>([]);
  const [mood, setMood] = useState<Mood>('welcome');

  const pick = (id: SnackId) => {
    if (plate.length >= PLATE_MAX) {
      setMood('full');
      return;
    }
    const next = [...plate, id];
    setPlate(next);
    play.count(next.length);
    setMood(next.length >= PLATE_MAX ? 'full' : 'picked');
  };

  const eat = () => {
    if (!plate.length) return;
    setPlate([]);
    play.correct();
    setMood('eaten');
  };

  const plateLine = plate.length === 1 ? t('snack.plateOne') : t('snack.plateMany', { n: formatNumber(plate.length) });
  const text = mood === 'welcome' ? t('snack.welcome') : mood === 'eaten' ? t('snack.eaten') : mood === 'full' ? `${plateLine} ${t('snack.full')}` : plateLine;
  const say = mood === 'full' ? [plateLine, t('snack.full')] : [text];

  return (
    <AppShell background="bg-gradient-to-b from-apricot/50 via-cream to-wheat">
      <ScreenHeader title={t(`snack.shops.${shop.id}`)} onBack={onBack} />
      <div className="mb-4 shrink-0">
        <GuideBubble compact speaker={mood === 'eaten' ? 'lulu' : shop.host} expression={mood === 'eaten' ? 'happy' : mood === 'full' ? 'surprised' : 'default'} text={text} say={say} />
      </div>

      {/* 진열대: 줄무늬 차양 아래 간식 세 가지 */}
      <section aria-label={t('snack.shelf')} className="mb-4 shrink-0 overflow-hidden rounded-[2rem] border-2 border-wood/30 bg-cream shadow-pop">
        <div aria-hidden="true" className="h-4 bg-[repeating-linear-gradient(90deg,#F3C6D2_0_18px,#FBF1DF_18px_36px)]" />
        <ul className="grid grid-cols-3 gap-2 p-3">
          {shop.snacks.map((snack) => (
            <li key={snack.id}>
              <button
                type="button"
                onClick={() => pick(snack.id)}
                data-snack={snack.id}
                className="flex min-h-[112px] w-full flex-col items-center justify-center gap-1 rounded-2xl bg-apricot/40 p-2 text-center active:translate-y-0.5"
              >
                <AssetIcon path={snack.assetPath} emoji={snack.emoji} size={56} />
                <span className="max-w-full text-base font-bold leading-tight [overflow-wrap:anywhere]">{t(`snack.items.${snack.id}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* 접시: 담은 간식과 번호 (다섯 칸이 미리 보여서 몇 개 더 담을 수 있는지 보인다) */}
      <section aria-label={t('snack.plate')} className="mb-4 shrink-0 rounded-[2rem] bg-mist/50 p-3">
        <p className="sr-only" aria-live="polite">
          {plate.length ? plateLine : t('snack.empty')}
        </p>
        <ol className="mx-auto flex max-w-md items-center justify-center gap-1 min-[360px]:gap-1.5 rounded-full border-4 border-white bg-cream px-2 py-2 min-[360px]:px-3 shadow-[inset_0_-4px_0_rgb(89_72_60/0.08)]" data-plate={plate.length}>
          {Array.from({ length: PLATE_MAX }, (_, i) => {
            const id = plate[i];
            const snack = id ? shop.snacks.find((s) => s.id === id) : undefined;
            return (
              <li key={i} className="relative flex h-11 w-11 min-[360px]:h-12 min-[360px]:w-12 items-center justify-center rounded-full border-2 border-dashed border-bark/15" aria-hidden="true">
                {snack && (
                  <>
                    <span className="animate-hop">
                      <AssetIcon path={snack.assetPath} emoji={snack.emoji} size={36} />
                    </span>
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-wood px-1 text-xs font-bold text-cream">{formatNumber(i + 1)}</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-auto flex shrink-0 flex-wrap justify-center gap-3 pb-2">
        <BigButton onClick={eat} disabled={!plate.length}>
          {t('snack.eat')}
        </BigButton>
        <BigButton variant="soft" onClick={onBack}>
          {t('snack.backToRoad')}
        </BigButton>
      </div>
    </AppShell>
  );
}
