import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { loadQuietly, part, type Part } from './part';
import { useOpening } from './useOpening';
import type { BonusScreen, RoomDoor, Screen } from './screens';
import TitleScreen from './screens/TitleScreen';
import RoomScreen from '../features/room/RoomScreen';
import MathMenuScreen from '../features/math/MathMenuScreen';
import BreakReminder from '../features/breaks/BreakReminder';
import AutoUpdate from './AutoUpdate';
import PlayTimeTracker from '../features/settings/PlayTimeTracker';
import WorldScreen, { type WorldStart } from '../features/world/WorldScreen';
import { prewarmWorld } from '../features/world/WorldArt';
import type { FestivalStart } from '../features/village/FestivalScreen';
import { bonusesIn, regionOfBonus } from '../features/bonus/bonus';
import { getLesson, lessonKey } from '../data/math/lessons';
import { getRegion } from '../data/regions/regions';
import type { TranslationKey } from '../i18n/types';
import { TrailProvider, type Crumb } from './trail';
import type { RegionId } from '../types/resources';
import MusicManager from '../services/audio/MusicManager';
import { trackFor, type TrackId } from '../services/audio/music';
import type { LessonId } from '../types/math';
import type { LoadStatus } from '../services/storage/gameSave';
import { ScreenName, shownBackground } from '../components/screenFade';
import { useBackHandler } from './backButton';
import { useGame } from './GameProvider';
import { FIRST_LESSON, isNewChild } from '../features/math/firstPlay';
import { rememberedToday, type TodayPick } from '../features/math/todayPick';
import { isBasketDay } from '../features/basket/basket';
import type { SnackShopId } from '../data/map/route';
import { markStoppedToday, markWrapUpShown, readDayLog, stoppedToday, wrapUpDue } from '../features/wrapUp/dayLog';

// 처음 화면에 필요 없는 화면은 들어갈 때 불러온다 (첫 화면을 빨리 열려고. 인터넷 없이 쓰기용 sw.js 는 이 조각들도 미리 받아 둔다)
// 내 방에서 여는 화면: 내 방에 들어가면 미리 받아 둔다 (RoomScreen 의 prepare)
const DecorateScreen = part(() => import('../features/room/decorate/DecorateScreen'));
const SettingsScreen = part(() => import('../features/settings/SettingsScreen'));
const WorkshopScreen = part(() => import('../features/workshop/WorkshopScreen'));
const InventoryScreen = part(() => import('../features/inventory/InventoryScreen'));
const StickerBookScreen = part(() => import('../features/stickers/StickerBookScreen'));
const BasketScreen = part(() => import('../features/basket/BasketScreen'));
const PracticeScreen = part(() => import('../features/practice/PracticeScreen'));
const ParentGate = part(() => import('../features/settings/ParentGate'));
const ParentScreen = part(() => import('../features/settings/ParentScreen'));
const CheckScreen = lazy(() => import('../features/check/CheckScreen'));
const SnackShopScreen = part(() => import('../features/snack/SnackShopScreen'));
// 마을의 덤 놀이: 마을에 들어가면 그 마을 것을 미리 받아 둔다 (아래 prepareVillage)
const BONUS: Record<BonusScreen, Part<{ onBack: () => void }>> = {
  quick: part(() => import('../features/quick/QuickLookScreen')),
  tenPairs: part(() => import('../features/tenPairs/TenPairsScreen')),
  starLine: part(() => import('../features/starLine/StarLineScreen')),
  balance: part(() => import('../features/balance/BalanceScreen')),
  numberBoard: part(() => import('../features/numberBoard/NumberBoardScreen')),
  evenPonds: part(() => import('../features/evenPonds/EvenPondsScreen')),
  fillBaskets: part(() => import('../features/fillBaskets/FillBasketsScreen')),
  trace: part(() => import('../features/trace/TraceScreen')),
  dots: part(() => import('../features/dots/DotsScreen')),
  cover: part(() => import('../features/cover/CoverScreen')),
  coins: part(() => import('../features/coins/CoinsScreen')),
  frog: part(() => import('../features/frog/FrogScreen')),
  setClock: part(() => import('../features/setClock/SetClockScreen')),
  graph: part(() => import('../features/graph/GraphScreen')),
  sizes: part(() => import('../features/sizes/SizesScreen')),
  cubes: part(() => import('../features/cubes/CubesScreen')),
  solids: part(() => import('../features/solids/SolidsScreen')),
  duckWalk: part(() => import('../features/duckWalk/DuckWalkScreen')),
  hearNumber: part(() => import('../features/hearNumber/HearNumberScreen')),
  cards: part(() => import('../features/cards/CardsScreen')),
  train: part(() => import('../features/train/TrainScreen')),
  ruler: part(() => import('../features/ruler/RulerScreen')),
  pie: part(() => import('../features/pie/PieScreen')),
  piece: part(() => import('../features/piece/PieceScreen')),
  table: part(() => import('../features/table/TableScreen')),
  butterfly: part(() => import('../features/butterfly/ButterflyScreen')),
  story: part(() => import('../features/story/StoryScreen')),
  blocks: part(() => import('../features/blocks/BlocksScreen')),
};
// 놀이 화면들: 첫 화면에는 필요 없어 따로 불러오고, 첫 화면이 뜬 뒤 한가할 때 미리 받아 둔다
// (아이가 놀이를 누를 때 빈 화면이 보이지 않게. 같은 import 는 한 번만 받는다)
const loadLesson = () => import('../features/math/LessonScreen');
const loadDaily = () => import('../features/daily/DailyScreen');
const loadFestival = () => import('../features/village/FestivalScreen');
const loadWrapUp = () => import('../features/wrapUp/WrapUpScreen');
const LessonScreen = part(loadLesson);
const DailyScreen = part(loadDaily);
const FestivalScreen = part(loadFestival);
const WrapUpScreen = lazy(loadWrapUp);
function preloadPlayScreens() {
  const go = () => [LessonScreen.load, DailyScreen.load, FestivalScreen.load, loadWrapUp, SettingsScreen.load, ParentGate.load].forEach((load) => load().catch(() => {}));
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 2000 });
  else setTimeout(go, 800);
}

// 받아 두었는지 물어보고 기다릴 수 있는 화면들 (내 방에서 여는 화면, 마을의 놀이)
const PARTS: Record<RoomDoor, Pick<Part<object>, 'ready' | 'load'>> = {
  decorate: DecorateScreen,
  workshop: WorkshopScreen,
  inventory: InventoryScreen,
  stickers: StickerBookScreen,
  settings: SettingsScreen,
  daily: DailyScreen,
  practice: PracticeScreen,
  basket: BasketScreen,
  lesson: LessonScreen,
  ...BONUS,
};
const prepare = (doors: RoomDoor[]) => doors.forEach((d) => PARTS[d].ready() || loadQuietly(PARTS[d].load));

// 마을에 들어가면 그 마을 목록의 놀이를 조용히 받아 둔다: 새 버전이 올라간 뒤 처음 열었을 때는 아직 휴대폰에 없어서,
// 놀이를 누른 뒤에야 인터넷에서 받느라 빈 화면을 보며 기다렸다 (2027-01-02)
const prepareVillage = (region: RegionId) => prepare(['lesson', ...bonusesIn(region).map((b) => b.screen)]);
// 누른 화면이 아직 덜 받아졌으면 다 받을 때까지의 약속, 다 받아 두었으면 null
const waitFor = (door: RoomDoor) => (PARTS[door].ready() ? null : PARTS[door].load());

// 그 밖에 처음 열 때 빈 화면이 잠깐 보이던 곳: 간식가게, 수학대회, 처음 화면의 설정, 어른 화면 (2027-01-02)
const LATER = { settings: SettingsScreen, parentGate: ParentGate, parent: ParentScreen, snack: SnackShopScreen, festival: FestivalScreen } as const;
type LaterDoor = keyof typeof LATER;

// 화면 전환. 설정에서 '뒤로'를 누르면 설정을 열기 전 화면으로 돌아간다.
export default function App({ loadStatus }: { loadStatus: LoadStatus }) {
  const { game, dispatch } = useGame();
  const [screen, setScreen] = useState<Screen>('title');
  // 저장 안내는 한 번 닫으면 이번 실행 동안 다시 보이지 않는다
  const [notice, setNotice] = useState<LoadStatus | null>(loadStatus);
  const [settingsFrom, setSettingsFrom] = useState<Screen>('title');
  // 어른 설정을 어디서 열었는지 (타이틀의 쉬어 가기 표시에서도 열 수 있다)
  const [parentFrom, setParentFrom] = useState<Screen>('settings');
  const [lessonId, setLessonId] = useState<LessonId>('counting1');
  // 시작하기가 바로 첫 놀이로 들어온 경우. 그때 나가면 방으로, 지도에서 들어온 놀이는 놀이 목록으로.
  const [directStart, setDirectStart] = useState(false);
  const [regionId, setRegionId] = useState<RegionId>('acornVillage');
  const [placeFirst, setPlaceFirst] = useState<string | null>(null); // 가방에서 고른 가구 (꾸미기에서 바로 놓기)
  const [basketFrom, setBasketFrom] = useState<Screen>('room'); // 복습 바구니를 어디서 열었는지
  const [shopId, setShopId] = useState<SnackShopId>('acornSnacks'); // 들른 간식가게
  // 큰 지도: 돌아올 때 루루가 설 문 앞 (마을·가게·천막·집)
  const [worldStart, setWorldStart] = useState<WorldStart>({});
  // 수학대회 광장: 무대 놀이에서 돌아올 때 설 무대, 메달 소식
  const [festivalStart, setFestivalStart] = useState<FestivalStart>({});
  // 놀이를 어디서 골랐는지 (마을 놀이 목록 / 수학대회 무대).
  // 오늘의 놀이 버튼으로 들어온 놀이도 그 마을 놀이 목록에서 고른 것으로 친다: ← 는 한 칸씩 마을 → 지도 → 내 방 → 처음 화면.
  // (2026-12-18 의견: 바로 처음 화면으로 가면 중간이 무엇인지 몰라 헷갈린다. 대신 머리말 아래 길 표시로 지금 있는 곳을 보여 준다)
  const [lessonFrom, setLessonFrom] = useState<'math' | 'festival'>('math');
  // 천하제일 수학대회: 지금 오른 무대(마을)와, 끝까지 했으면 메달 결과 (돌아가면 친구들이 응원)
  const [festivalRegion, setFestivalRegion] = useState<RegionId>('acornVillage');
  const [festivalResult, setFestivalResult] = useState<{ region: RegionId; isNew: boolean } | null>(null);
  // 큰 지도로 돌아가기 (그 장소 문 앞에 선다)
  // 오늘의 모험 끝: 놀이를 끝낸 뒤 보상 화면에서 떠날 때 (3개마다, 또는 쉬어 가기 알림 뒤) 마무리 장면을 먼저.
  // '더 하기'를 고르면 원래 가려던 곳으로 간다.
  const [finished, setFinished] = useState(false);
  const [afterWrap, setAfterWrap] = useState<{ go: () => void } | null>(null);
  const leaveLesson = (go: () => void) => {
    const due = finished && wrapUpDue(readDayLog());
    setFinished(false);
    leave(due, go);
  };
  // 덤 놀이에서 마을로: 쉬어 가기 알림이 뜬 뒤에 끝까지 했을 때만 (3개를 세는 데에는 넣지 않는다)
  const leaveBonus = () => leave(readDayLog().restBonus, () => setScreen('math'));
  const leave = (due: boolean, go: () => void) => {
    if (!due) {
      go();
      return;
    }
    markWrapUpShown();
    setAfterWrap({ go });
    setScreen('wrapUp');
  };
  const toWorld = (place?: string) => {
    setWorldStart(place ? { place } : {});
    setScreen('map');
  };
  // 수학대회 광장의 출구: 큰 지도의 천막 앞으로
  // 큰 지도 그림은 처음 그릴 때 조금 걸려서, 앱이 한가할 때 미리 그려 둔다
  useEffect(() => {
    prewarmWorld();
    preloadPlayScreens();
  }, []);
  // 오늘의 놀이: 하루 동안 같은 놀이 (끝낸 새 놀이는 다음 놀이로). 저장 형식은 그대로, 기억은 따로 된 칸에
  const today = useMemo(
    () => rememberedToday(game.completedLessons, game.lessonStats, game.startRegion),
    // 화면을 옮길 때 다시 본다 (자정이 지나 돌아와도 새 날의 놀이). 같은 날은 기억해 둔 놀이 그대로
    // eslint 대신: lessonStats 는 일부러 뺐다 (힌트 기록이 바뀔 때마다 고르지 않게)
    [game.completedLessons, game.startRegion, screen],
  );
  // 바구니 날: 오늘의 놀이 버튼, 큰 지도 화살표, 마을 안 '여기부터' 가 모두 바구니 쪽을 가리킨다
  const basketDay = isBasketDay(today, game.completedLessons);
  const openBasket = (from: Screen) => {
    setBasketFrom(from);
    setScreen('basket');
  };
  const openToday = (pick: TodayPick, from: Screen) => {
    // 모두 해 본 아이의 오늘의 놀이는 복습 바구니 (끝낸 놀이를 섞어서 몇 문제). 오늘 채웠으면 그 다시 해 보기 놀이
    if (isBasketDay(pick, game.completedLessons)) {
      openBasket(from);
      return;
    }
    setDirectStart(false);
    setLessonId(pick.lessonId);
    setLessonFrom('math');
    setRegionId(getLesson(pick.lessonId).region);
    setScreen('lesson');
  };

  // 아직 덜 받은 화면은 다 받을 때까지 지금 화면을 그대로 둔다. 그사이 다른 화면으로 가면 열지 않는다
  const { open: openLater, stay } = useOpening<LaterDoor>();
  useEffect(() => stay(), [screen]); // eslint-disable-line react-hooks/exhaustive-deps
  const enter = (door: LaterDoor, go: () => void = () => {}) =>
    openLater(door, LATER[door].ready() ? null : LATER[door].load(), () => {
      go();
      setScreen(door);
    });
  // 다음에 누를 만한 화면을 조용히 받아 둔다
  useEffect(() => {
    const soon: LaterDoor[] = screen === 'map' ? ['snack', 'festival'] : screen === 'settings' ? ['parentGate', 'parent'] : screen === 'parentGate' ? ['parent'] : [];
    soon.forEach((d) => LATER[d].ready() || loadQuietly(LATER[d].load));
  }, [screen]);

  const openSettings = (from: Screen) => enter('settings', () => setSettingsFrom(from));

  const openParent = (from: Screen) => enter('parentGate', () => setParentFrom(from));

  // 배경 음악: 마을·바깥은 day_a, 내 방·안은 day_b, 달빛 숲은 밤, 수정 동굴은 동굴.
  // 설정·어른 화면은 직전 곡을 유지한다 (trackFor 가 null).
  const here: RegionId | null = screen === 'math' ? regionId : screen === 'lesson' ? getLesson(lessonId).region : regionOfBonus(screen);
  const nextTrack = trackFor(screen, here);
  const [track, setTrack] = useState<TrackId>('village');
  useEffect(() => {
    if (nextTrack) setTrack(nextTrack);
  }, [nextTrack]);

  return (
    <>
      <MusicManager track={track} />
      {/* 나중에 불러오는 화면을 받는 동안은 앞 화면의 바탕만 (보통 눈에 띄지 않을 만큼 짧다) */}
      <TrailProvider value={trailFor(screen)}>
        <ScreenName.Provider value={screen === 'lesson' ? `lesson ${lessonId}` : screen}>
          <Suspense fallback={<Loading onBack={loadingBack()} />}>{renderScreen()}</Suspense>
        </ScreenName.Provider>
      </TrailProvider>
      <BreakReminder />
      {/* 어른 화면(설정·어른 확인·어른 설정)을 보는 시간은 아이 놀이 시간이 아니다 */}
      <AutoUpdate screen={screen} />
      <PlayTimeTracker paused={screen === 'settings' || screen === 'parentGate' || screen === 'parent'} />
    </>
  );

  // 지금 있는 곳 (길 표시): ← 를 누를 때 거꾸로 지나갈 화면들. 각 화면의 ← 가 가는 곳과 꼭 맞춘다.
  function trailFor(s: Screen, depth = 0): Crumb[] {
    const start: Crumb = { area: 'title', labelKey: 'trail.start' };
    const room: Crumb[] = [start, { area: 'room', labelKey: 'trail.room' }];
    const map: Crumb[] = [...room, { area: 'map', labelKey: 'map.title' }];
    const village = (id: RegionId): Crumb => ({ area: 'village', labelKey: getRegion(id).nameKey as TranslationKey, region: id });
    const festival: Crumb = { area: 'festival', labelKey: 'festival.title' };
    // 여러 곳에서 여는 화면(설정·바구니): 연 화면의 길 뒤에 붙인다
    const after = (from: Screen, c: Crumb): Crumb[] => (depth > 3 || from === s ? [start, c] : [...trailFor(from, depth + 1), c]);
    switch (s) {
      case 'title':
        return [start];
      case 'room':
        return room;
      case 'decorate':
        return [...room, { area: 'decorate', labelKey: 'decorate.title' }];
      case 'workshop':
        return [...room, { area: 'workshop', labelKey: 'workshop.title' }];
      case 'inventory':
        return [...room, { area: 'inventory', labelKey: 'inventory.title' }];
      case 'stickers':
        return [...room, { area: 'stickers', labelKey: 'stickers.title' }];
      case 'check':
        return [...room, { area: 'check', labelKey: 'check.title' }];
      case 'map':
        return map;
      case 'math':
        return [...map, village(regionId)];
      case 'festival':
        return [...map, festival];
      case 'snack':
        return [...map, { area: 'snack', labelKey: `snack.shops.${shopId}` as TranslationKey }];
      case 'daily':
        return [...room, { area: 'daily', labelKey: 'daily.title' }];
      case 'lesson': {
        const play: Crumb = { area: 'lesson', labelKey: lessonKey(lessonId, 'title') };
        if (directStart && isNewChild(game.completedLessons)) return [...room, play];
        if (lessonFrom === 'festival') return [...map, festival, play];
        return [...map, village(getLesson(lessonId).region), play];
      }
      case 'practice':
        return [...room, { area: 'practice', labelKey: 'practice.title' }];
      case 'basket':
        return after(basketFrom, { area: 'basket', labelKey: 'basket.title' });
      case 'quick':
        return [...map, village(regionId), { area: 'quick', labelKey: 'quick.title' }];
      case 'tenPairs':
        return [...map, village(regionId), { area: 'tenPairs', labelKey: 'tenPairs.title' }];
      case 'starLine':
        return [...map, village(regionId), { area: 'starLine', labelKey: 'starLine.title' }];
      case 'balance':
        return [...map, village(regionId), { area: 'balance', labelKey: 'balance.title' }];
      case 'numberBoard':
        return [...map, village(regionId), { area: 'numberBoard', labelKey: 'numberBoard.title' }];
      case 'evenPonds':
        return [...map, village(regionId), { area: 'evenPonds', labelKey: 'evenPonds.title' }];
      case 'fillBaskets':
        return [...map, village(regionId), { area: 'fillBaskets', labelKey: 'fillBaskets.title' }];
      case 'trace':
        return [...map, village(regionId), { area: 'trace', labelKey: 'trace.title' }];
      case 'dots':
        return [...map, village(regionId), { area: 'dots', labelKey: 'dots.title' }];
      case 'cover':
        return [...map, village(regionId), { area: 'cover', labelKey: 'cover.title' }];
      case 'coins':
        return [...map, village(regionId), { area: 'coins', labelKey: 'coins.title' }];
      case 'frog':
        return [...map, village(regionId), { area: 'frog', labelKey: 'frog.title' }];
      case 'setClock':
        return [...map, village(regionId), { area: 'setClock', labelKey: 'setClock.title' }];
      case 'graph':
        return [...map, village(regionId), { area: 'graph', labelKey: 'graph.title' }];
      case 'sizes':
        return [...map, village(regionId), { area: 'sizes', labelKey: 'sizes.title' }];
      case 'cubes':
        return [...map, village(regionId), { area: 'cubes', labelKey: 'cubes.title' }];
      case 'solids':
        return [...map, village(regionId), { area: 'solids', labelKey: 'solids.title' }];
      case 'duckWalk':
        return [...map, village(regionId), { area: 'duckWalk', labelKey: 'duckWalk.title' }];
      case 'hearNumber':
        return [...map, village(regionId), { area: 'hearNumber', labelKey: 'hearNumber.title' }];
      case 'cards':
        return [...map, village(regionId), { area: 'cards', labelKey: 'cards.title' }];
      case 'train':
        return [...map, village(regionId), { area: 'train', labelKey: 'train.title' }];
      case 'ruler':
        return [...map, village(regionId), { area: 'ruler', labelKey: 'ruler.title' }];
      case 'pie':
        return [...map, village(regionId), { area: 'pie', labelKey: 'pie.title' }];
      case 'piece':
        return [...map, village(regionId), { area: 'piece', labelKey: 'piece.title' }];
      case 'table':
        return [...map, village(regionId), { area: 'table', labelKey: 'table.title' }];
      case 'butterfly':
        return [...map, village(regionId), { area: 'butterfly', labelKey: 'butterfly.title' }];
      case 'story':
        return [...map, village(regionId), { area: 'story', labelKey: 'story.title' }];
      case 'blocks':
        return [...map, village(regionId), { area: 'blocks', labelKey: 'blocks.title' }];
      case 'settings':
        return after(settingsFrom, { area: 'settings', labelKey: 'settings.title' });
      case 'parentGate':
      case 'parent':
        return after(parentFrom, { area: 'parent', labelKey: 'parent.title' });
      case 'wrapUp':
        return [start, { area: 'wrapUp', labelKey: 'wrapUp.title' }];
    }
  }

  // 나중에 불러오는 화면을 받는 동안 뒤로 가기가 오면: 그 화면의 ← 와 같은 곳으로 간다
  // (받을 화면이 없으면 뒤로 가기가 브라우저로 넘어가 앱을 나가 버린다)
  function loadingBack(): (() => void) | undefined {
    switch (screen) {
      case 'decorate':
        return () => {
          setPlaceFirst(null);
          setScreen('room');
        };
      case 'settings':
        return () => setScreen(settingsFrom);
      case 'parentGate':
      case 'parent':
        return () => setScreen(parentFrom);
      case 'workshop':
      case 'stickers':
      case 'inventory':
      case 'practice':
        return () => setScreen('room');
      case 'basket':
        return () => setScreen(basketFrom);
      case 'quick':
      case 'tenPairs':
      case 'starLine':
      case 'balance':
      case 'numberBoard':
      case 'evenPonds':
      case 'fillBaskets':
      case 'trace':
      case 'cubes':
      case 'cards':
      case 'train':
      case 'ruler':
      case 'pie':
      case 'piece':
      case 'table':
      case 'butterfly':
      case 'hearNumber':
      case 'duckWalk':
      case 'solids':
      case 'story':
      case 'dots':
      case 'cover':
      case 'coins':
      case 'frog':
      case 'setClock':
      case 'graph':
      case 'sizes':
      case 'blocks':
        return leaveBonus;
      case 'snack':
        return () => toWorld(`shop-${shopId}`);
      case 'festival':
        return () => toWorld('festival');
      default:
        return undefined;
    }
  }

  // 지금 화면 그리기
  function renderScreen() {
    switch (screen) {
      case 'title':
        return (
          <TitleScreen
            onStart={() => {
              // 아직 놀이를 끝내지 않은 아이: 시작하기 한 번으로 사과 세기 살펴보기
              if (isNewChild(game.completedLessons)) {
                setDirectStart(true);
                setLessonId(FIRST_LESSON);
                setScreen('lesson');
                return;
              }
              setDirectStart(false);
              setScreen('room');
            }}
            onSettings={() => openSettings('title')}
            notice={notice}
            onCloseNotice={() => setNotice(null)}
            today={stoppedToday() ? null : today}
            onToday={(pick) => openToday(pick, 'title')}
            onParent={() => openParent('title')}
          />
        );
      case 'room':
        return (
          <RoomScreen
            prepare={prepare}
            waitFor={waitFor}
            today={today}
            onToday={(pick) => openToday(pick, 'room')}
            onDaily={() => setScreen('daily')}
            onBasket={() => openBasket('room')}
            onPractice={() => setScreen('practice')}
            onBonus={(region, bonus) => {
              setRegionId(region); // ← 는 한 칸씩: 그 마을의 놀이 목록으로
              setScreen(bonus);
            }}
            onPlay={() => setScreen('map')}
            onDecorate={() => setScreen('decorate')}
            onWorkshop={() => setScreen('workshop')}
            onInventory={() => setScreen('inventory')}
            onStickers={() => setScreen('stickers')}
            onSettings={() => openSettings('room')}
            onBack={() => setScreen('title')}
          />
        );
      case 'decorate':
        return (
          <DecorateScreen
            initialPick={placeFirst}
            onBack={() => {
              setPlaceFirst(null);
              setScreen('room');
            }}
          />
        );
      case 'settings':
        return <SettingsScreen onBack={() => setScreen(settingsFrom)} onParent={() => openParent('settings')} canSave={loadStatus !== 'unavailable'} />;
      case 'parentGate':
        return <ParentGate onPass={() => enter('parent')} onBack={() => setScreen(parentFrom)} />;
      case 'parent':
        return <ParentScreen onBack={() => setScreen(parentFrom)} />;
      case 'map':
        return (
          <WorldScreen
            start={worldStart}
            goal={today && !basketDay ? getLesson(today.lessonId).region : null}
            basketGoal={basketDay}
            onShop={(id) => {
              enter('snack', () => setShopId(id));
            }}
            onVillage={(id) => {
              setRegionId(id);
              setScreen('math');
            }}
            onFestival={() => {
              enter('festival', () => setFestivalStart({}));
            }}
            onHome={() => setScreen('room')}
          />
        );
      case 'festival':
        return (
          <FestivalScreen
            start={festivalStart}
            onLesson={(id, region) => {
              setLessonId(id);
              setLessonFrom('festival');
              setFestivalRegion(region);
              setFestivalResult(null);
              setScreen('lesson');
            }}
            onMap={() => toWorld('festival')}
          />
        );
      case 'math':
        return (
          <MathMenuScreen
            regionId={regionId}
            prepare={prepareVillage}
            waitFor={waitFor}
            startHere={basketDay ? null : (today?.lessonId ?? null)}
            onPick={(id) => {
              setLessonId(id);
              setLessonFrom('math');
              setScreen('lesson');
            }}
            onBonus={setScreen}
            onBack={() => toWorld(`village-${regionId}`)}
          />
        );
      case 'lesson':
        return (
          <LessonScreen
            key={lessonId}
            lessonId={lessonId}
            onExit={() => leaveLesson(() => {
              // 시작하기로 바로 들어온 첫 놀이에서 나가면 방. 놀이 목록에서 들어온 것은 그 목록으로.
              if (directStart && isNewChild(game.completedLessons)) {
                setDirectStart(false);
                setScreen('room');
                return;
              }
              setDirectStart(false);
              // 대회 무대에서 한 놀이는 그 무대 앞으로 (끝까지 했으면 친구들이 응원)
              if (lessonFrom === 'festival') {
                setFestivalStart({ place: `booth-${festivalRegion}`, medal: festivalResult ?? undefined });
                setScreen('festival');
                return;
              }
              // 마을 놀이 목록(또는 오늘의 놀이)에서 들어온 놀이는 그 마을 놀이 목록으로
              setRegionId(getLesson(lessonId).region);
              setScreen('math');
            })}
            onSeeRoom={() => leaveLesson(() => setScreen('room'))}
            onSeeMap={() => leaveLesson(() => toWorld(`village-${getLesson(lessonId).region}`))}
            onCheck={() => leaveLesson(() => setScreen('check'))}
            onWorkshop={() => leaveLesson(() => setScreen('workshop'))}
            onNext={
              lessonFrom === 'festival'
                ? undefined
                : (id) =>
                    leaveLesson(() => {
                      setLessonId(id);
                      setScreen('lesson');
                    })
            }
            onNextBonus={
              lessonFrom === 'festival'
                ? undefined
                : (region, bonus) =>
                    leaveLesson(() => {
                      setRegionId(region);
                      setScreen(bonus);
                    })
            }
            onComplete={() => {
              setFinished(true);
              if (lessonFrom !== 'festival') return;
              const isNew = !game.festivalMedals.includes(festivalRegion);
              // 다시 하기로 또 끝내도 처음 받은 메달 소식은 그대로
              setFestivalResult((prev) => (prev?.isNew ? prev : { region: festivalRegion, isNew }));
              dispatch({ type: 'festivalMedal', region: festivalRegion });
            }}
          />
        );
      case 'wrapUp':
        return (
          <WrapUpScreen
            onStop={() => {
              setAfterWrap(null);
              markStoppedToday();
              setScreen('title');
            }}
            onMore={() => {
              const go = afterWrap?.go;
              setAfterWrap(null);
              if (go) go();
              else setScreen('room');
            }}
          />
        );
      case 'check':
        return <CheckScreen onRoom={() => setScreen('room')} onMap={() => setScreen('map')} />;
      case 'workshop':
        return <WorkshopScreen onBack={() => setScreen('room')} onDecorate={() => setScreen('decorate')} />;
      case 'daily':
        return <DailyScreen onBack={() => setScreen('room')} />;
      case 'practice':
        return <PracticeScreen onBack={() => setScreen('room')} />;
      case 'basket':
        return <BasketScreen onComplete={() => setFinished(true)} onBack={() => leaveLesson(() => setScreen(basketFrom))} />;
      case 'quick':
      case 'tenPairs':
      case 'starLine':
      case 'balance':
      case 'numberBoard':
      case 'evenPonds':
      case 'fillBaskets':
      case 'trace':
      case 'dots':
      case 'cover':
      case 'coins':
      case 'frog':
      case 'setClock':
      case 'graph':
      case 'sizes':
      case 'cubes':
      case 'solids':
      case 'duckWalk':
      case 'hearNumber':
      case 'cards':
      case 'train':
      case 'ruler':
      case 'pie':
      case 'piece':
      case 'table':
      case 'butterfly':
      case 'story':
      case 'blocks': {
        const Bonus = BONUS[screen];
        return <Bonus onBack={leaveBonus} />;
      }
      case 'stickers':
        return <StickerBookScreen onBack={() => setScreen('room')} />;
      case 'inventory':
        return (
          <InventoryScreen
            onBack={() => setScreen('room')}
            onWorkshop={() => setScreen('workshop')}
            onDecorate={() => setScreen('decorate')}
            onPlace={(id) => {
              setPlaceFirst(id);
              setScreen('decorate');
            }}
          />
        );
      case 'snack':
        return (
          <SnackShopScreen
            shopId={shopId}
            onBack={() => toWorld(`shop-${shopId}`)}
          />
        );
    }
  }
}

function Loading({ onBack }: { onBack?: () => void }) {
  useBackHandler(onBack);
  return <div className={`min-h-dvh ${shownBackground()}`} aria-busy="true" />;
}
