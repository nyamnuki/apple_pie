import { useEffect, useState } from 'react';
import type { Screen } from './screens';
import TitleScreen from './screens/TitleScreen';
import RoomScreen from '../features/room/RoomScreen';
import DecorateScreen from '../features/room/decorate/DecorateScreen';
import SettingsScreen from '../features/settings/SettingsScreen';
import MathMenuScreen from '../features/math/MathMenuScreen';
import LessonScreen from '../features/math/LessonScreen';
import WorkshopScreen from '../features/workshop/WorkshopScreen';
import InventoryScreen from '../features/inventory/InventoryScreen';
import StickerBookScreen from '../features/stickers/StickerBookScreen';
import LedgerScreen from '../features/ledger/LedgerScreen';
import BreakReminder from '../features/breaks/BreakReminder';
import DailyScreen from '../features/daily/DailyScreen';
import ParentGate from '../features/settings/ParentGate';
import ParentScreen from '../features/settings/ParentScreen';
import RegionMapScreen from '../features/map/RegionMapScreen';
import { getLesson } from '../data/math/lessons';
import type { RegionId } from '../types/resources';
import MusicManager from '../services/audio/MusicManager';
import { trackFor, type TrackId } from '../services/audio/music';
import type { LessonId } from '../types/math';
import type { LoadStatus } from '../services/storage/gameSave';

// 화면 전환. 설정에서 '뒤로'를 누르면 설정을 열기 전 화면으로 돌아간다.
export default function App({ loadStatus }: { loadStatus: LoadStatus }) {
  const [screen, setScreen] = useState<Screen>('title');
  // 저장 안내는 한 번 닫으면 이번 실행 동안 다시 보이지 않는다
  const [notice, setNotice] = useState<LoadStatus | null>(loadStatus);
  const [settingsFrom, setSettingsFrom] = useState<Screen>('title');
  // 어른 설정을 어디서 열었는지 (타이틀의 쉬어 가기 표시에서도 열 수 있다)
  const [parentFrom, setParentFrom] = useState<Screen>('settings');
  const [lessonId, setLessonId] = useState<LessonId>('counting1');
  const [regionId, setRegionId] = useState<RegionId>('acornVillage');
  const [placeFirst, setPlaceFirst] = useState<string | null>(null); // 가방에서 고른 가구 (꾸미기에서 바로 놓기)
  const [ledgerFrom, setLedgerFrom] = useState<Screen>('room');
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
  const here: RegionId | null = screen === 'math' ? regionId : screen === 'lesson' ? getLesson(lessonId).region : null;
  const nextTrack = trackFor(screen, here);
  const [track, setTrack] = useState<TrackId>('village');
  useEffect(() => {
    if (nextTrack) setTrack(nextTrack);
  }, [nextTrack]);

  return (
    <>
      <MusicManager track={track} />
      {renderScreen()}
      <BreakReminder />
    </>
  );

  // 지금 화면 그리기
  function renderScreen() {
    switch (screen) {
      case 'title':
        return (
          <TitleScreen
            onStart={() => setScreen('room')}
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
            onPick={(id) => {
              setRegionId(id);
              setScreen('math');
            }}
            onBack={() => setScreen('room')}
          />
        );
      case 'math':
        return (
          <MathMenuScreen
            regionId={regionId}
            onPick={(id) => {
              setLessonId(id);
              setScreen('lesson');
            }}
            onBack={() => setScreen('map')}
          />
        );
      case 'lesson':
        return (
          <LessonScreen
            key={lessonId}
            lessonId={lessonId}
            onExit={() => {
              setRegionId(getLesson(lessonId).region);
              setScreen('math');
            }}
            onWorkshop={() => setScreen('workshop')}
            onNext={(id) => setLessonId(id)}
          />
        );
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
      case 'ledger':
        return <LedgerScreen onBack={() => setScreen(ledgerFrom)} />;
    }
  }
}
