import { lazy, Suspense, useEffect, useState } from 'react';
import type { Screen } from './screens';
import TitleScreen from './screens/TitleScreen';
import RoomScreen from '../features/room/RoomScreen';
import MathMenuScreen from '../features/math/MathMenuScreen';
import LessonScreen from '../features/math/LessonScreen';
import BreakReminder from '../features/breaks/BreakReminder';
import DailyScreen from '../features/daily/DailyScreen';
import RegionMapScreen from '../features/map/RegionMapScreen';
import VillageScreen, { type VillageStart } from '../features/village/VillageScreen';
import type { SceneId } from '../features/village/layout';
import { getLesson } from '../data/math/lessons';
import type { RegionId } from '../types/resources';
import MusicManager from '../services/audio/MusicManager';
import { trackFor, type TrackId } from '../services/audio/music';
import type { LessonId } from '../types/math';
import type { LoadStatus } from '../services/storage/gameSave';
import { useBackHandler } from './backButton';
import { useGame } from './GameProvider';
import { FIRST_LESSON, isNewChild } from '../features/math/firstPlay';
import type { SnackShopId } from '../data/map/route';

// 처음 화면에 필요 없는 화면은 들어갈 때 불러온다 (첫 화면을 빨리 열려고. 인터넷 없이 쓰기용 sw.js 는 이 조각들도 미리 받아 둔다)
const DecorateScreen = lazy(() => import('../features/room/decorate/DecorateScreen'));
const SettingsScreen = lazy(() => import('../features/settings/SettingsScreen'));
const WorkshopScreen = lazy(() => import('../features/workshop/WorkshopScreen'));
const InventoryScreen = lazy(() => import('../features/inventory/InventoryScreen'));
const StickerBookScreen = lazy(() => import('../features/stickers/StickerBookScreen'));
const LedgerScreen = lazy(() => import('../features/ledger/LedgerScreen'));
const ParentGate = lazy(() => import('../features/settings/ParentGate'));
const ParentScreen = lazy(() => import('../features/settings/ParentScreen'));
const CheckScreen = lazy(() => import('../features/check/CheckScreen'));
const SnackShopScreen = lazy(() => import('../features/snack/SnackShopScreen'));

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
  const [ledgerFrom, setLedgerFrom] = useState<Screen>('room');
  const [shopId, setShopId] = useState<SnackShopId>('acornSnacks'); // 들른 간식가게
  const [snackFrom, setSnackFrom] = useState<'map' | 'village'>('map'); // 간식가게에서 나가면 돌아갈 곳
  // 걸어 다니는 마을: 들어올 때 루루가 설 곳, 놀이를 어디서 골랐는지 (마을 / 놀이 목록)
  const [villageStart, setVillageStart] = useState<VillageStart>({});
  const [lessonFrom, setLessonFrom] = useState<'village' | 'math' | 'festival'>('village');
  // 천하제일 수학대회: 지금 오른 무대(마을)와, 끝까지 했으면 메달 결과 (돌아가면 친구들이 응원)
  const [festivalRegion, setFestivalRegion] = useState<RegionId>('acornVillage');
  const [festivalResult, setFestivalResult] = useState<{ region: RegionId; isNew: boolean } | null>(null);
  // 마을 ↔ 옆 마을 ↔ 대회 광장 걷기
  const goScene = (to: SceneId, fromNorth: boolean) => {
    setVillageStart(to === 'festival' ? {} : { fromNorth });
    if (to === 'festival') setScreen('festival');
    else {
      setRegionId(to);
      setScreen('village');
    }
  };
  const openLedger = (from: Screen) => {
    setLedgerFrom(from);
    setScreen('ledger');
  };

  const openSettings = (from: Screen) => {
    setSettingsFrom(from);
    setScreen('settings');
  };

  const openParent = (from: Screen) => {
    setParentFrom(from);
    setScreen('parentGate');
  };

  // 배경 음악: 마을·바깥은 day_a, 내 방·안은 day_b, 달빛 숲은 밤, 수정 동굴은 동굴.
  // 설정·어른 화면은 직전 곡을 유지한다 (trackFor 가 null).
  const here: RegionId | null = screen === 'math' || screen === 'village' ? regionId : screen === 'lesson' ? getLesson(lessonId).region : null;
  const nextTrack = trackFor(screen, here);
  const [track, setTrack] = useState<TrackId>('village');
  useEffect(() => {
    if (nextTrack) setTrack(nextTrack);
  }, [nextTrack]);

  return (
    <>
      <MusicManager track={track} />
      {/* 나중에 불러오는 화면을 받는 동안은 빈 배경 (보통 눈에 띄지 않을 만큼 짧다) */}
      <Suspense fallback={<Loading onBack={loadingBack()} />}>{renderScreen()}</Suspense>
      <BreakReminder />
    </>
  );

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
        return () => setScreen('room');
      case 'ledger':
        return () => setScreen(ledgerFrom);
      case 'snack':
        return () => setScreen(snackFrom);
      case 'festival':
        return () => setScreen('map');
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
            onContinue={(id) => {
              setLessonId(id);
              setScreen('lesson');
            }}
            onParent={() => openParent('title')}
          />
        );
      case 'room':
        return (
          <RoomScreen
            onPlay={() => setScreen('map')}
            onDecorate={() => setScreen('decorate')}
            onWorkshop={() => setScreen('workshop')}
            onInventory={() => setScreen('inventory')}
            onStickers={() => setScreen('stickers')}
            onLedger={() => openLedger('room')}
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
        return <ParentGate onPass={() => setScreen('parent')} onBack={() => setScreen(parentFrom)} />;
      case 'parent':
        return <ParentScreen onBack={() => setScreen(parentFrom)} />;
      case 'map':
        return (
          <RegionMapScreen
            onDaily={() => setScreen('daily')}
            onShop={(id) => {
              setShopId(id);
              setSnackFrom('map');
              setScreen('snack');
            }}
            onPick={(id) => {
              setRegionId(id);
              setVillageStart({});
              setScreen('village');
            }}
            onFestival={() => goScene('festival', false)}
            onBack={() => setScreen('room')}
          />
        );
      case 'village':
        return (
          <VillageScreen
            key={regionId}
            scene={regionId}
            start={villageStart}
            onLesson={(id) => {
              setLessonId(id);
              setLessonFrom('village');
              setScreen('lesson');
            }}
            onShop={(id) => {
              setShopId(id);
              setSnackFrom('village');
              setScreen('snack');
            }}
            onScene={goScene}
            onMap={() => setScreen('map')}
            onList={() => setScreen('math')}
          />
        );
      case 'festival':
        return (
          <VillageScreen
            key="festival"
            scene="festival"
            start={villageStart}
            onLesson={(id, region) => {
              setLessonId(id);
              setLessonFrom('festival');
              setFestivalRegion(region ?? getLesson(id).region);
              setFestivalResult(null);
              setScreen('lesson');
            }}
            onShop={() => undefined}
            onScene={goScene}
            onMap={() => setScreen('map')}
            onList={() => setScreen('map')}
          />
        );
      case 'math':
        return (
          <MathMenuScreen
            regionId={regionId}
            onPick={(id) => {
              setLessonId(id);
              setLessonFrom('math');
              setScreen('lesson');
            }}
            onBack={() => setScreen('village')}
          />
        );
      case 'lesson':
        return (
          <LessonScreen
            key={lessonId}
            lessonId={lessonId}
            onExit={() => {
              // 시작하기로 바로 들어온 첫 놀이에서 나가면 방. 놀이 목록에서 들어온 것은 그 목록으로.
              if (directStart && isNewChild(game.completedLessons)) {
                setDirectStart(false);
                setScreen('room');
                return;
              }
              setDirectStart(false);
              // 대회 무대에서 한 놀이는 그 무대 앞으로 (끝까지 했으면 친구들이 응원)
              if (lessonFrom === 'festival') {
                setVillageStart({ place: `booth-${festivalRegion}`, medal: festivalResult ?? undefined });
                setScreen('festival');
                return;
              }
              setRegionId(getLesson(lessonId).region);
              // 마을에서 들어온 놀이는 그 배움터 문 앞으로, 놀이 목록에서 들어온 것은 목록으로
              if (lessonFrom === 'village') {
                setVillageStart({ lesson: lessonId });
                setScreen('village');
              } else setScreen('math');
            }}
            onSeeRoom={() => setScreen('room')}
            onSeeMap={() => setScreen('map')}
            onCheck={() => setScreen('check')}
            onWorkshop={() => setScreen('workshop')}
            onNext={lessonFrom === 'festival' ? undefined : (id) => setLessonId(id)}
            onComplete={
              lessonFrom === 'festival'
                ? () => {
                    const isNew = !game.festivalMedals.includes(festivalRegion);
                    // 다시 하기로 또 끝내도 처음 받은 메달 소식은 그대로
                    setFestivalResult((prev) => (prev?.isNew ? prev : { region: festivalRegion, isNew }));
                    dispatch({ type: 'festivalMedal', region: festivalRegion });
                  }
                : undefined
            }
          />
        );
      case 'check':
        return <CheckScreen onRoom={() => setScreen('room')} onMap={() => setScreen('map')} />;
      case 'workshop':
        return <WorkshopScreen onBack={() => setScreen('room')} onDecorate={() => setScreen('decorate')} />;
      case 'daily':
        return <DailyScreen onBack={() => setScreen('map')} />;
      case 'stickers':
        return <StickerBookScreen onBack={() => setScreen('room')} />;
      case 'inventory':
        return (
          <InventoryScreen
            onBack={() => setScreen('room')}
            onWorkshop={() => setScreen('workshop')}
            onDecorate={() => setScreen('decorate')}
            onLedger={() => openLedger('inventory')}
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
            onBack={() => {
              if (snackFrom === 'village') setVillageStart({ place: `shop-${shopId}` });
              setScreen(snackFrom);
            }}
          />
        );
      case 'ledger':
        return <LedgerScreen onBack={() => setScreen(ledgerFrom)} />;
    }
  }
}

function Loading({ onBack }: { onBack?: () => void }) {
  useBackHandler(onBack);
  return <div className="min-h-dvh bg-cream" aria-busy="true" />;
}
