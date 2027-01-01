import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import GuideBubble from '../../components/GuideBubble';
import ScrollPart from '../../components/ScrollPart';
import BigButton from '../../components/BigButton';
import AssetIcon from '../../components/AssetIcon';
import ProblemScreen from '../math/components/ProblemScreen';
import { MATH_ITEMS } from '../../data/math/items';
import { basketLessons, markBasketDone, readBasketAt, rememberedBasket, writeBasketAt } from './basket';
import { useGame } from '../../app/GameProvider';
import { noteBasket } from '../wrapUp/dayLog';
import { useSound } from '../../services/audio/SoundProvider';
import { useI18n } from '../../i18n';

// 복습 바구니: 끝낸 놀이에서 섞은 3~5문제. 문제마다 해 보기와 같은 규칙 (틀리면 힌트, 같이 해 보기).
// 맞힐 때마다 바구니에 사과가 하나씩. 점수·시간 제한 없음. 진행 기록(저장)은 바꾸지 않는다.
export default function BasketScreen({ onBack, onComplete }: { onBack: () => void; onComplete?: () => void }) {
  const { t, formatNumber } = useI18n();
  const { game } = useGame();
  const { mathLevel } = useSound();
  const [today] = useState(() => new Date());
  const [ids] = useState(() => rememberedBasket(game.completedLessons, game.lessonStats, today));
  const lessons = useMemo(
    () => basketLessons(ids, today, mathLevel, (id) => game.lessonStats[id]?.boost ?? 0),
    // 바구니는 화면을 열 때 정한다 (푸는 동안 바뀌지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, mathLevel],
  );
  const [index, setIndex] = useState(() => readBasketAt(ids, today)); // 풀던 문제부터
  const next = () => {
    writeBasketAt(ids, index + 1, today);
    setIndex(index + 1);
  };
  const finished = index >= lessons.length && lessons.length > 0;
  const marked = useRef(false);
  useEffect(() => {
    if (!finished || marked.current) return;
    marked.current = true;
    markBasketDone(today);
    // 오늘 한 놀이로 적어 두고 (마무리 장면), 나갈 때 마무리 장면을 보여 줄지 App 이 정한다
    noteBasket(lessons.map((l) => l.id), today);
    onComplete?.();
  }, [finished, today]); // eslint-disable-line react-hooks/exhaustive-deps

  if (lessons.length === 0) return null;

  if (finished) {
    return (
      <AppShell background="bg-gradient-to-b from-petal/50 via-cream to-wheat" fit part="end">
        <ScreenHeader title={t('basket.title')} onBack={onBack} />
        <ScrollPart>
          <GuideBubble end speaker="lulu" expression="happy" bounce="cheer" text={t('basket.done')} say={[t('basket.done')]} />
          <Fruits filled={lessons.length} total={lessons.length} big />
        </ScrollPart>
        <div className="end-buttons mt-3 grid shrink-0 gap-2 [@media(max-height:700px)]:mt-2">
          <BigButton size="lg" onClick={onBack}>
            {t('math.finish')}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  const total = lessons.length;
  return (
    <ProblemScreen
      key={`${index}-${lessons[index].id}`}
      lesson={lessons[index]}
      title={t('basket.title')}
      status={(solved) => (
        <>
          <p data-basket-progress={index + 1} className="text-lg font-semibold text-wood">
            {t('basket.progress', { n: formatNumber(index + 1), total: formatNumber(total) })}
          </p>
          <Fruits filled={index + (solved ? 1 : 0)} total={total} />
        </>
      )}
      nextLabel={index + 1 >= total ? t('math.finish') : t('math.next')}
      onBack={onBack}
      onNext={next}
    />
  );
}

// 바구니에 담긴 사과 (맞힌 만큼 채워지고, 남은 칸은 점선)
function Fruits({ filled, total, big = false }: { filled: number; total: number; big?: boolean }) {
  const apple = MATH_ITEMS.apple;
  const size = big ? 48 : 26;
  return (
    <div data-basket-fruits={filled} aria-hidden="true" className={`flex flex-wrap items-center justify-center gap-1 ${big ? 'my-4' : ''}`}>
      {Array.from({ length: total }, (_, i) =>
        i < filled ? (
          <AssetIcon key={i} path={apple.assetPath} emoji={apple.emoji} size={size} />
        ) : (
          <span key={i} className="block rounded-full border-2 border-dashed border-bark/30" style={{ width: size, height: size }} />
        ),
      )}
    </div>
  );
}
