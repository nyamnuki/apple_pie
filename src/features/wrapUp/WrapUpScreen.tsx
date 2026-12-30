import { useState } from 'react';
import { Moon, Play } from '../../components/icons';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import ScrollPart from '../../components/ScrollPart';
import BigButton from '../../components/BigButton';
import AssetIcon from '../../components/AssetIcon';
import { ItemArt } from '../../components/art/itemArt';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { getSticker } from '../../data/stickers/stickers';
import { useI18n } from '../../i18n';
import { readDayLog, uniqueLessons, wrapUpLine } from './dayLog';
import { useGame } from '../../app/GameProvider';
import GiftBar from '../stickers/GiftBar';
import { giftProgress } from '../stickers/nextGift';
import BonusArt from '../bonus/BonusArt';

// 오늘의 모험 끝 (개선 프롬프트 3-1): 보상 화면 다음에 나오는 마무리 장면 (수채화 톤).
// 오늘 한 놀이와 받은 스티커를 그림으로 보여 주고, 루루가 하품하며 인사한다.
// 기본 버튼은 '오늘은 여기까지', '더 하기'도 고를 수 있다. 연속 일수·점수·탓하는 말은 없다.
export default function WrapUpScreen({ onStop, onMore }: { onStop: () => void; onMore: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const [log] = useState(() => readDayLog());
  const lessons = uniqueLessons(log);
  const stickers = log.stickers.map((id) => getSticker(id)).filter((s): s is NonNullable<typeof s> => !!s);
  // 루루가 말하는 수 = 아래 그림 수 (같은 놀이를 다시 해도 한 번만 센다)
  const [mood] = useState(() => wrapUpLine(new Date()));
  const line = t(mood.key, { n: formatNumber(lessons.length + log.bonus.length) });

  return (
    <AppShell background="bg-gradient-to-b from-lavender/60 via-cream to-apricot/50" fit>
      {/* ← 와 휴대폰 뒤로 가기는 '오늘은 여기까지' (쉬자는 장면에서 놀이로 되돌아가지 않게) */}
      <ScreenHeader title={t('wrapUp.title')} onBack={onStop} />
      {/* 오늘 한 것이 많으면 가운데만 밀어 보고, '오늘은 여기까지'와 '더 하기'는 늘 보인다 (예전에는 끝까지 밀어야 나왔다) */}
      <div data-wrap-up className="flex min-h-0 flex-1 flex-col">
        <ScrollPart className="gap-3">
          <div className="relative">
            <GuideBubble end speaker="lulu" expression="happy" text={line} />
            {/* 하품: 작은 Z (저녁·밤에만. 움직임 줄이기면 가만히) */}
            {mood.sleepy && <span data-wrap-sleepy aria-hidden="true" className="pointer-events-none absolute left-14 top-0 animate-bob text-lg font-bold text-wood">
              z<span className="text-sm">z</span>
            </span>}
          </div>

          <section aria-labelledby="wrap-games" className="storybook-card rounded-3xl px-5 py-4">
            <h2 id="wrap-games" className="mb-2 flex items-center gap-2 text-xl font-bold">
              <Play size={22} aria-hidden />
              {t('wrapUp.games')}
            </h2>
            <ul className="flex flex-wrap gap-2" data-wrap-games={lessons.length + log.bonus.length}>
              {lessons.map((id) => {
                const icon = MATH_ITEMS[getLesson(id).icon];
                const title = t(lessonKey(id, 'title'));
                return (
                  <li key={id} className="flex w-[5.5rem] flex-col items-center gap-1 rounded-2xl bg-cream/90 p-2 text-center">
                    <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={44} />
                    <span className="text-sm font-semibold leading-tight">{title}</span>
                  </li>
                );
              })}
              {/* 덤 놀이도 오늘 한 놀이 */}
              {log.bonus.map((b) => (
                <li key={b} data-wrap-bonus={b} className="flex w-[5.5rem] flex-col items-center gap-1 rounded-2xl bg-cream/90 p-2 text-center">
                  <BonusArt screen={b} />
                  <span className="text-sm font-semibold leading-tight">{t(`${b}.title`)}</span>
                </li>
              ))}
            </ul>
          </section>

          {stickers.length > 0 && (
            <section aria-labelledby="wrap-stickers" className="storybook-card rounded-3xl px-5 py-4">
              <h2 id="wrap-stickers" className="mb-2 text-xl font-bold">
                {t('wrapUp.stickers')}
              </h2>
              <ul className="flex flex-wrap gap-2" data-wrap-stickers={stickers.length}>
                {stickers.map((s, i) => (
                  <li key={`${s.id}-${i}`} className="flex h-16 w-16 rotate-[-4deg] items-center justify-center rounded-2xl bg-white shadow-pop-sm ring-4 ring-white" aria-label={tKey(s.nameKey)}>
                    <ItemArt path={s.art} size={48} />
                  </li>
                ))}
              </ul>
              {/* 다음 선물까지 몇 장 남았는지: 다음에 또 오고 싶게 (재촉하는 말·점수는 없다) */}
              {giftProgress(game.stickers.length) && (
                <div className="mt-3 [&>div]:mb-0" data-wrap-gift>
                  <GiftBar stickerCount={game.stickers.length} />
                </div>
              )}
            </section>
          )}

        </ScrollPart>
        <div className="end-buttons mt-3 grid shrink-0 gap-2 [html[data-text=xlarge]_&]:grid-cols-[3fr_2fr] [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:grid-cols-[3fr_2fr]">
          <BigButton size="lg" onClick={onStop} data-wrap-stop>
            <Moon size={26} aria-hidden />
            {t('wrapUp.stop')}
          </BigButton>
          <BigButton variant="soft" onClick={onMore} data-wrap-more>
            {t('wrapUp.more')}
          </BigButton>
        </div>
      </div>
    </AppShell>
  );
}
