import { useRef, useState } from 'react';
import { Check, Lock, ChevronRight } from '../../components/icons';
import { useGame } from '../../app/GameProvider';
import AppShell from '../../components/AppShell';
import ScreenHeader from '../../components/ScreenHeader';
import AssetIcon from '../../components/AssetIcon';
import Character from '../../components/characters/Character';
import { getLesson, lessonKey } from '../../data/math/lessons';
import { MATH_ITEMS } from '../../data/math/items';
import { useI18n, type TranslationKey } from '../../i18n';
import { getRegion } from '../../data/regions/regions';
import RegionIcon from '../../components/RegionIcon';
import GuideBubble from '../../components/GuideBubble';
import SpeakButton from '../../components/SpeakButton';
import { GUIDE_OF } from '../../data/regions/guides';
import { isRegionOpen, regionProgress } from '../../utils/regions';
import { MAX_BOOST } from './variation';
import { CONTEST_GATE, luluStop, nextRegionOf, streetStops } from '../street/street';
import { getShop, shopNameKey, snacksOf } from '../street/snacks';
import SnackArt from '../street/SnackArt';
import SnackShopSheet from '../street/SnackShopSheet';
import VillageMap from '../street/VillageMap';
import { useReduceMotion } from '../../services/audio/reduceMotion';
import { Awning, ClassWindow, ContestTent, EntranceGate, ForestRoad, RoadsideProp, Roof, SignPost, STREET_THEME } from '../street/StreetArt';
import type { LessonId, MathArea } from '../../types/math';
import type { RegionId } from '../../types/resources';

const AREA_KEY: Record<MathArea, TranslationKey> = {
  counting: 'math.areas.counting',
  comparing: 'math.areas.comparing',
  addition: 'math.areas.addition',
  subtraction: 'math.areas.subtraction',
  patterns: 'math.areas.patterns',
  shapes: 'math.areas.shapes',
  skipCounting: 'math.areas.skipCounting',
  placeValue: 'math.areas.placeValue',
  measuring: 'math.areas.measuring',
  numberLine: 'math.areas.numberLine',
  evenOdd: 'math.areas.evenOdd',
  clock: 'math.areas.clock',
  sharing: 'math.areas.sharing',
  doubling: 'math.areas.doubling',
  makingTen: 'math.areas.makingTen',
  ordinal: 'math.areas.ordinal',
  equalGroups: 'math.areas.equalGroups',
  arrays: 'math.areas.arrays',
  multiplying: 'math.areas.multiplying',
  chain: 'math.areas.chain',
};

// 교실 지붕 색: 길을 따라 돌아가며 (ART_BIBLE 팔레트: 사과 빨강, 세이지, 라일락, 살구, 하늘)
const ROOFS = ['#E0796B', '#A8C3A0', '#D9D0EC', '#F5D0AD', '#C8DFE8'];
// 길가 풍경 자리 (길 높이에 대한 %). 왼쪽·오른쪽 끝에 붙인다. 무엇을 그릴지는 마을마다 (STREET_THEME)
const PROPS = [
  { top: '4%', side: 'left' },
  { top: '22%', side: 'right' },
  { top: '41%', side: 'left' },
  { top: '58%', side: 'right' },
  { top: '76%', side: 'left' },
  { top: '92%', side: 'right' },
] as const;

interface Props {
  regionId: RegionId;
  onPick: (id: LessonId) => void;
  onBack: () => void;
  onGoRegion?: (id: RegionId) => void; // 길 끝 이정표: 다음 마을 학원가로
}

// 숲속 학원가: 고른 마을의 놀이 고르기.
// 숲길을 따라 놀이마다 작은 교실이 서 있고, 길 가운데쯤 간식가게, 길 끝 갈림길에 이정표가 있다.
// 교실은 평소 연습하는 곳 (도전 단계는 놀이하면서 저절로 오르내린다). 시험 무대인 천하제일 수학대회는 2단계에서 연다.
// 버튼 구조는 예전 놀이 카드와 같다: 놀이 이름이 버튼 이름에 들어가고, 이름 듣기 버튼은 카드 밖에 있다.
export default function MathMenuScreen({ regionId, onPick, onBack, onGoRegion }: Props) {
  const { t, tKey, formatNumber } = useI18n();
  const { game } = useGame();
  const region = getRegion(regionId);
  const stops = streetStops(regionId);
  const lastPlayed = Object.fromEntries(Object.entries(game.lessonStats).map(([id, s]) => [id, s?.lastPlayed ?? ''])) as Partial<Record<LessonId, string>>;
  const here = luluStop(regionId, game.completedLessons, lastPlayed);
  const [shopOpen, setShopOpen] = useState(false);
  const shopRef = useRef<HTMLButtonElement>(null);
  const signRef = useRef<HTMLElement>(null);
  const reduceMotion = useReduceMotion();
  const next = nextRegionOf(regionId);
  const theme = STREET_THEME[regionId];
  let classIndex = -1;

  return (
    <AppShell background="bg-gradient-to-b from-mist/60 via-cream to-moss">
      <ScreenHeader title={t('street.title')} onBack={onBack} />
      {/* 학원가 입구: 덩굴 감긴 나무 아치에 간판이 매달려 있다 */}
      <div className="relative mx-auto mb-1 w-full max-w-md">
        <EntranceGate />
        <p className="absolute left-1/2 top-[40%] w-[66%] -translate-x-1/2 rounded-2xl border-2 border-bark/50 bg-cream px-2 py-1 text-center text-base font-bold leading-tight text-wood shadow-pop-sm" data-entrance>
          <RegionIcon id={region.id} size={28} inline /> {t('street.entrance', { region: tKey(region.nameKey) })}
        </p>
      </div>
      {/* 그 마을 안내 친구의 소개 (자동 읽기를 켜면 소리로도) */}
      <div className="mb-3">
        <GuideBubble compact speaker={GUIDE_OF[region.id]} expression="happy" text={`${t(`regions.intro.${region.id}`)} ${t('math.chooseLesson')}`} say={[t(`regions.intro.${region.id}`), t('math.chooseLesson')]} />
      </div>

      {/* 마을 그림 지도 (수채화 한 장 + 누르는 자리). 그림이 없으면 그리지 않고 아래 길과 목록만 */}
      <VillageMap
        regionId={regionId}
        lessons={stops.flatMap((s) => (s.kind === 'class' ? [s.lessonId] : []))}
        here={here}
        onPick={onPick}
        onShop={() => setShopOpen(true)}
        onSign={() => signRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })}
      />

      <div className="relative pb-3 pt-7" data-street={regionId}>
        {/* 숲길: 좁은 화면은 가운데로, 넓은 화면은 엇갈린 교실 사이로 구불구불 */}
        <div className="min-[440px]:hidden">
          <ForestRoad stops={stops.length} zigzag={false} edge={theme.edge} ground={theme.ground} />
        </div>
        <div className="hidden min-[440px]:block">
          <ForestRoad stops={stops.length} zigzag edge={theme.edge} ground={theme.ground} />
        </div>
        {/* 길가 풍경: 넓은 화면에서 교실이 비켜 선 쪽에 (좁은 화면은 교실이 길을 다 덮으니 그리지 않는다) */}
        {PROPS.map((spot, k) => (
          <span key={spot.top} className={`pointer-events-none absolute hidden min-[440px]:block ${spot.side === 'left' ? '-left-2' : '-right-2'}`} style={{ top: spot.top }} aria-hidden="true">
            <RoadsideProp kind={theme.props[k % theme.props.length]} />
          </span>
        ))}

        <ul className="relative grid gap-7">
          {stops.map((stop, i) => {
            // 넓은 화면: 교실을 좌우로 엇갈려 놓아 길이 사이로 보이게
            const side = i % 2 ? 'min-[440px]:ml-14' : 'min-[440px]:mr-14';
            if (stop.kind === 'snack') {
              const shop = getShop(stop.region);
              return (
                <li key="snack" data-stop="snack" className={`relative ${side}`}>
                  <Awning color={shop.awning} />
                  <button
                    ref={shopRef}
                    type="button"
                    onClick={() => setShopOpen(true)}
                    className="-mt-1 flex min-h-[80px] w-full items-center gap-3 rounded-b-3xl rounded-t-md bg-cream px-4 py-3 text-left shadow-pop transition-transform active:translate-y-1 active:shadow-pop-sm"
                  >
                    <span className="flex shrink-0 -space-x-3" aria-hidden="true">
                      {snacksOf(stop.region).map((s) => (
                        <SnackArt key={s.id} snack={s} size={46} />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xl font-bold leading-tight">{tKey(shopNameKey(stop.region))}</span>
                      <span className="block text-base font-semibold text-wood">{t('street.shopVisit')}</span>
                    </span>
                    <ChevronRight size={28} aria-hidden className="shrink-0" />
                  </button>
                </li>
              );
            }
            classIndex += 1;
            const lesson = getLesson(stop.lessonId);
            const icon = MATH_ITEMS[lesson.icon];
            const area = t(AREA_KEY[lesson.area]);
            const title = t(lessonKey(lesson.id, 'title'));
            const played = game.completedLessons.includes(lesson.id);
            const boost = game.lessonStats[lesson.id]?.boost ?? 0;
            return (
              <li key={lesson.id} data-stop="class" data-lesson={lesson.id} className={`relative ${side}`}>
                <Roof color={ROOFS[classIndex % ROOFS.length]} seed={classIndex} />
                {/* 루루가 서 있는 교실 (다음에 할 놀이). 들어올 때 한 번 폴짝 (움직임 줄이기면 가만히) */}
                {lesson.id === here && (
                  <span className="pointer-events-none absolute -top-6 left-2 animate-hop" data-lulu-here aria-hidden="true">
                    <Character id="lulu" expression="happy" size={48} />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onPick(lesson.id)}
                  className="-mt-1 flex min-h-[88px] w-full items-center gap-3 rounded-b-3xl rounded-t-md border-b-[6px] border-oak/50 bg-cream py-3 pl-3 pr-16 text-left shadow-pop transition-transform active:translate-y-1 active:shadow-pop-sm"
                >
                  {/* 교실 창: 덧문과 꽃 상자가 달린 둥근 창 안에 놀이 물건 */}
                  <span className="relative flex h-[4.75rem] w-[4.5rem] shrink-0 items-center justify-center pb-3">
                    <ClassWindow shutter={ROOFS[(classIndex + 2) % ROOFS.length]} />
                    <span className="relative">
                      <AssetIcon path={icon.assetPath} emoji={icon.emoji} size={38} />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    {/* 교실 간판: '수 세기 교실' */}
                    <span className="mb-0.5 inline-block rounded-lg bg-oak/25 px-2 text-sm font-semibold text-wood">{t('street.classroom', { area })}</span>
                    {/* 분류 이름이 놀이 이름과 같으면 ('더하기 / 더하기') 한 번만 (간판에 이미 있다) */}
                    <span className="block text-2xl font-bold leading-tight">{title}</span>
                    {/* 해 본 놀이: 체크, '해 보기'를 한 번에 맞힌 적이 있으면 별 (글자와 모양으로 표시) */}
                    {played && (
                      <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <Check size={16} strokeWidth={3} aria-hidden />
                          {t('math.played')}
                        </span>
                        {(game.lessonStats[lesson.id]?.firstTry ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1" data-star={lesson.id}>
                            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                              <path d="M10 1.8 l2.5 5.2 l5.7 .7 l-4.2 3.9 l1.1 5.6 l-5.1 -2.8 l-5.1 2.8 l1.1 -5.6 l-4.2 -3.9 l5.7 -.7 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.4" strokeLinejoin="round" />
                            </svg>
                            {t('math.firstTryStar')}
                          </span>
                        )}
                        {/* 도전 단계 (0~3): 잎 세 장. 2단계의 수학대회가 이 단계를 쓴다 */}
                        <span className="inline-flex items-center gap-0.5" data-challenge={boost} role="img" aria-label={t('street.challenge', { n: formatNumber(boost), max: formatNumber(MAX_BOOST) })}>
                          {Array.from({ length: MAX_BOOST }, (_, k) => (
                            <svg key={k} viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                              <path d="M8 1 C13 4 13 11 8 15 C3 11 3 4 8 1 Z" fill={k < boost ? '#A8C3A0' : 'none'} stroke="#6B5444" strokeWidth="1.4" strokeDasharray={k < boost ? undefined : '2 2'} />
                            </svg>
                          ))}
                        </span>
                      </span>
                    )}
                  </span>
                </button>
                {/* 놀이 이름 듣기 (카드 버튼 밖, 오른쪽 위) */}
                <SpeakButton text={title} className="absolute right-2 top-9" />
              </li>
            );
          })}
        </ul>
      </div>

      {/* 길 끝 갈림길 이정표: 다음 마을, 천하제일 수학대회 (2단계) */}
      <section ref={signRef} aria-label={t('street.signpost')} className="mt-2 flex items-stretch gap-2 pb-2" data-signpost>
        <SignPost />
        <div className="grid min-w-0 flex-1 gap-3">
          {next && nextVillage(next)}
          {!next && <p className="rounded-2xl bg-oak/25 px-4 py-3 text-lg font-semibold text-wood">{t('street.lastVillage')}</p>}
          {/* 수학대회장 자리: 1단계에서는 '곧 열려요' 팻말만 (CONTEST_GATE.open 을 켜면 2단계 입구가 된다) */}
          <div data-slot={CONTEST_GATE.id} data-open={CONTEST_GATE.open ? '' : undefined} className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-bark/40 bg-cream/80 px-3 py-2">
            <ContestTent />
            <span className="min-w-0 flex-1">
              <span className="block text-xl font-bold leading-tight">{t('street.contest')}</span>
              <span className="block text-base">{t('street.contestSoon')}</span>
            </span>
          </div>
        </div>
      </section>

      {shopOpen && (
        <SnackShopSheet
          region={regionId}
          onClose={() => {
            setShopOpen(false);
            shopRef.current?.focus();
          }}
        />
      )}
    </AppShell>
  );

  // 다음 마을 팻말: 열렸으면 그 마을 학원가로 가는 버튼, 잠겼으면 여는 조건
  function nextVillage(next: RegionId) {
    const onGo = onGoRegion;
    const open = isRegionOpen(next, game.completedLessons, game.startRegion);
    const name = tKey(getRegion(next).nameKey);
    if (open && onGo)
      return (
        <button type="button" onClick={() => onGo(next)} className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl rounded-r-[2.5rem] bg-oak px-4 py-2 text-left text-cream shadow-pop active:translate-y-1 active:shadow-pop-sm" data-next={next}>
          <RegionIcon id={next} size={34} inline />
          <span className="min-w-0 flex-1 text-xl font-bold leading-tight">{t('street.nextVillage', { region: name })}</span>
          <ChevronRight size={28} aria-hidden className="shrink-0" />
        </button>
      );
    const unlock = getRegion(next).unlock;
    if (unlock.type !== 'lessons') return null;
    const need = regionProgress(unlock.region, game.completedLessons).done;
    return (
      <p className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-bark/40 bg-cream/80 px-3 py-2 text-base font-semibold" data-next-locked={next}>
        <Lock size={22} aria-hidden className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">{name}</span>
          {t('map.locked', { count: formatNumber(unlock.count), region: tKey(getRegion(unlock.region).nameKey) })} ({formatNumber(Math.min(need, unlock.count))}/{formatNumber(unlock.count)})
        </span>
      </p>
    );
  }
}
