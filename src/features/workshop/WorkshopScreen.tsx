import { useEffect, useRef, useState } from 'react';
import { Hammer, Lock, Sofa } from '../../components/icons';
import { lessonKey } from '../../data/math/lessons';
import { nextGoal } from './nextGoal';
import { newCraftable } from '../room/roomTip';
import AppShell from '../../components/AppShell';
import BigButton from '../../components/BigButton';
import ScreenHeader from '../../components/ScreenHeader';
import AssetThumb from '../../components/AssetThumb';
import ResourceChip from '../../components/ResourceChip';
import Character from '../../components/characters/Character';
import GuideBubble from '../../components/GuideBubble';
import FirstVisitHint from '../../components/FirstVisitHint';
import SpeakButton from '../../components/SpeakButton';
import { FURNITURE, getFurniture } from '../../data/furniture/furniture';
import { RESOURCES } from '../../data/resources/resources';
import { getRegion } from '../../data/regions/regions';
import { useGame } from '../../app/GameProvider';
import { bundleEntries, canAfford, lockedRegionOf } from '../../utils/bundles';
import { isRegionOpen } from '../../utils/regions';
import { useI18n } from '../../i18n';
import { useSound } from '../../services/audio/SoundProvider';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import type { FurnitureCategory } from '../../types/furniture';

// 아이가 고르기 쉬운 순서. 레시피가 있는 종류만 탭으로 보여 준다.
const CATEGORY_ORDER: FurnitureCategory[] = ['seat', 'table', 'storage', 'light', 'bed', 'rug', 'plant', 'decor', 'wall', 'wallpaper'];

// 공방: 모은 재료로 레시피대로 가구를 만든다
export default function WorkshopScreen({ onBack, onDecorate }: { onBack: () => void; onDecorate: () => void }) {
  const { t, tKey, formatNumber } = useI18n();
  const { game, dispatch } = useGame();
  const { play } = useSound();
  const reduceMotion = useReduceMotion();
  const [made, setMade] = useState<string | null>(null); // 방금 만든 가구
  const [picked, setPicked] = useState<FurnitureCategory | null>(null);
  const recipes = FURNITURE.filter((f) => f.unlockCondition.type === 'recipe');
  const categories = CATEGORY_ORDER.filter((c) => recipes.some((f) => f.category === c));
  // 지금 가진 재료 (열린 마을 재료는 0개여도 보여준다)
  const shownResources = RESOURCES.filter((r) => isRegionOpen(r.region, game.completedLessons, game.startRegion) || (game.resources[r.id] ?? 0) > 0);

  const madeDef = made ? getFurniture(made) : undefined;
  const goal = nextGoal(game);
  const active =
    (picked && categories.includes(picked) ? picked : goal && categories.includes(goal.def.category) ? goal.def.category : categories[0]) ?? 'seat';
  const shown = recipes.filter((f) => f.category === active);
  // 방의 '새로 만들 수 있는 가구 N개' 수가 어느 종류 탭에 있는지 점으로 알려 준다
  const freshKinds = new Set(newCraftable(game).map((f) => f.category));
  // 아래쪽 레시피를 만들었어도 완성 안내가 보이게 화면 위로 데려간다
  const madeRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!made) return;
    madeRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [made, reduceMotion]);

  return (
    <AppShell background="bg-gradient-to-b from-coral/50 via-cream to-wheat">
      <ScreenHeader title={t('workshop.title')} onBack={onBack} />

      {/* 방금 만든 가구 안내 */}
      {madeDef ? (
        <section ref={madeRef} aria-live="polite" className="storybook-card mb-4 scroll-mt-4 flex flex-col items-center gap-3 rounded-3xl p-5 text-center">
          {/* 도토가 망치질(폴짝) → 완성된 가구가 톡 커지며 둘레에 반짝 (소리와 같은 박자) */}
          <div key={made} className="flex items-end gap-2">
            <span className="animate-hop">
              <Character id="doto" expression="happy" size={88} />
            </span>
            <span className="relative">
              <span className="block animate-pop" style={{ animationDelay: '450ms' }}>
                <AssetThumb def={madeDef} size={96} />
              </span>
              {[
                [-8, -6],
                [86, 0],
                [-4, 80],
                [90, 76],
              ].map(([x, y], i) => (
                <svg key={i} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="absolute animate-pulse" style={{ left: x, top: y, animationDelay: `${500 + i * 150}ms` }}>
                  <path d="M10 1 l2.4 6.2 l6.2 2.4 l-6.2 2.4 l-2.4 6.2 l-2.4 -6.2 l-6.2 -2.4 l6.2 -2.4 z" fill="#FFF0B8" stroke="#946539" strokeWidth="1.2" strokeLinejoin="round" />
                </svg>
              ))}
            </span>
          </div>
          <p className="text-2xl font-bold">{t('workshop.made', { name: tKey(madeDef.nameKey) })}</p>
          <div className="grid w-full max-w-sm grid-cols-2 gap-3">
            <BigButton onClick={onDecorate}>
              <Sofa size={24} aria-hidden />
              {t('workshop.placeIt')}
            </BigButton>
            <BigButton variant="soft" onClick={() => setMade(null)}>
              {t('workshop.keepMaking')}
            </BigButton>
          </div>
        </section>
      ) : (
        <div className="mb-3">
          <GuideBubble daily="workshop" speaker="doto" expression="cheer" text={t('workshop.intro')} />
        </div>
      )}

      {/* 가진 재료 */}
      <section aria-label={t('inventory.materials')} className="mb-4 flex flex-wrap gap-2">
        {shownResources.map((r) => (
          <ResourceChip key={r.id} id={r.id} amount={game.resources[r.id] ?? 0} withName />
        ))}
      </section>

      {/* 다음 목표: 곧 만들 수 있는 가구 하나와 모자란 재료, 그 재료를 주는 놀이 */}
      {goal && (
        <section aria-labelledby="goal-h" data-goal={goal.def.id} className="mb-4 flex items-center gap-3 rounded-3xl border-4 border-dashed border-oak/50 bg-cream/70 p-4">
          <AssetThumb def={goal.def} size={64} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 id="goal-h" className="text-xl font-bold leading-tight">
              <span className="block text-base font-semibold text-wood">{t('workshop.goalTitle')}</span>
              {t('workshop.goal', { name: tKey(goal.def.nameKey) })}
            </h2>
            <div className="flex flex-wrap items-center gap-2" aria-label={t('workshop.stillNeed')}>
              <span className="text-base font-semibold">{t('workshop.stillNeed')}</span>
              {goal.missing.map(([id, n]) => (
                <ResourceChip key={id} id={id} amount={n} withName />
              ))}
            </div>
            {goal.from.length > 0 && <p className="text-base">{t('workshop.getFrom', { games: goal.from.map((l) => t(lessonKey(l.id, 'title'))).join(', ') })}</p>}
            {goal.daily && <p className="text-base">{t('workshop.getDaily')}</p>}
          </div>
        </section>
      )}

      {/* 종류 탭: 한 번에 한 종류만 펼쳐 휴대폰에서 목록이 너무 길어지지 않게 한다 */}
      {/* 점이 있는 탭의 설명 (탭 이름은 그대로 두고 설명으로 덧붙인다) */}
      <span id="workshop-fresh-kind" hidden>
        {t('workshop.freshKind')}
      </span>
      <div role="tablist" aria-label={t('workshop.kinds')} className="-mx-1 mb-2 flex min-w-0 shrink-0 gap-2 overflow-x-auto px-1 pb-2 pt-1">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            id={`workshop-tab-${c}`}
            aria-selected={c === active}
            aria-controls="workshop-recipes"
            onClick={() => setPicked(c)}
            aria-describedby={freshKinds.has(c) ? 'workshop-fresh-kind' : undefined}
            data-fresh-kind={freshKinds.has(c) || undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-base ${c === active ? 'bg-wood text-cream shadow-pop-sm' : 'bg-cream text-bark shadow-pop-sm ring-2 ring-bark/15'}`}
          >
            {t(`workshop.categories.${c}`)}
            {/* 단추 안쪽에 둔다 (밖으로 튀어나오면 글자 잘림 검사에 걸린다) */}
            {freshKinds.has(c) && <span aria-hidden className="h-3 w-3 shrink-0 rounded-full bg-coral ring-2 ring-cream" />}
          </button>
        ))}
      </div>

      {/* 레시피 목록. 탭 패널은 ul 밖에 둔다 (ul에 role을 주면 안의 li가 목록이 아니게 된다) */}
      <div id="workshop-recipes" role="tabpanel" aria-labelledby={`workshop-tab-${active}`}>
        <ul className="grid gap-3 pb-4 sm:grid-cols-2">
        {shown.map((def) => {
          if (def.unlockCondition.type !== 'recipe') return null;
          const { cost } = def.unlockCondition;
          const locked = lockedRegionOf(cost, game.completedLessons, game.startRegion);
          const affordable = !locked && canAfford(game.resources, cost);
          const owned = game.furniture[def.id] ?? 0;
          return (
            <li key={def.id} className="storybook-card flex flex-col gap-3 rounded-3xl p-5">
              <div className="flex items-center gap-3">
                <span className="relative">
                  {/* 아직 못 만드는 가구: 그림만 옅게 (글씨까지 흐리면 재료 이름을 읽기 어렵다) */}
                  <span className={locked ? 'block opacity-70' : 'block'}>
                    <AssetThumb def={def} size={64} />
                  </span>
                  {locked && (
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-bark p-1 text-cream">
                      <Lock size={16} aria-hidden />
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-bold leading-tight">{tKey(def.nameKey)}</p>
                  {owned > 0 && <p className="text-base text-bark/85">{t('workshop.youHave', { n: formatNumber(owned) })}</p>}
                </div>
                <SpeakButton text={tKey(def.nameKey)} />
              </div>

              <div className="flex flex-wrap gap-2" aria-label={t('workshop.needs')}>
                {bundleEntries(cost).map(([id, n]) => (
                  <ResourceChip key={id} id={id} amount={game.resources[id] ?? 0} need={n} withName />
                ))}
              </div>

              {locked ? (
                <p className="flex items-center gap-2 rounded-2xl bg-lavender/60 px-3 py-2 text-base font-semibold">
                  <Lock size={18} aria-hidden />
                  {t('workshop.lockedRegion', { region: tKey(getRegion(locked).nameKey) })}
                </p>
              ) : (
                <BigButton
                  disabled={!affordable}
                  onClick={() => {
                    dispatch({ type: 'craft', furnitureId: def.id });
                    setMade(def.id);
                    play.craft();
                  }}
                >
                  <Hammer size={24} aria-hidden />
                  {affordable ? t('workshop.make') : t('workshop.needMore')}
                </BigButton>
              )}
            </li>
          );
        })}
        </ul>
      </div>
      {/* 처음 들어오면 한 번: 만들기 버튼을 손가락으로 */}
      <FirstVisitHint id="workshop" known={recipes.some((f) => (game.furniture[f.id] ?? 0) > 0)} target={['#workshop-recipes button:not([disabled]):not([aria-label])', '#workshop-recipes li button:not([aria-label])']} text={t('firstVisit.workshop')} />
    </AppShell>
  );
}
