import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import { I18nProvider } from './i18n';
import { RoomProvider } from './features/room/RoomProvider';
import { GameProvider } from './app/GameProvider';
import SaveManager from './app/SaveManager';
import ScreenAwake from './app/ScreenAwake';
import ErrorBoundary from './app/ErrorBoundary';
import { SoundProvider } from './services/audio/SoundProvider';
import { loadGame } from './services/storage/gameSave';
import { needsRescue, rescue } from './services/storage/safeCopy';
import './styles/index.css';
import WatercolorDefs from './components/art/WatercolorDefs';
import ArtGallery from './features/dev/ArtGallery';
import { watchStaleChunks } from './app/staleChunk';
import { watchTaps } from './app/tapRest';
import { watchLoupe } from './app/noLoupe';

// 배포된 앱만: 인터넷 없이도 열리도록 서비스 워커를 등록한다 (개발 중에는 하지 않는다)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 등록이 안 돼도(사생활 보호 모드 등) 앱은 그대로 쓸 수 있다
    });
  });
}

// 앱을 켜 둔 채 새 버전이 올라가 옛 화면 조각을 못 받으면 한 번만 다시 연다
watchStaleChunks();

// 연달아 톡톡 눌러도 방금 나온 단추가 바로 눌리지 않게
watchTaps();

// 아이폰·아이패드: 이어서 누를 때 뜨는 돋보기가 그림을 가리지 않게
watchLoupe();

// 시작할 때 저장본을 한 번 불러온다 (없거나 망가졌으면 처음 상태)
function start() {
  const save = loadGame();

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      {/* 모든 그림이 같이 쓰는 수채화 효과 */}
      <WatercolorDefs />
      <I18nProvider>
        <SoundProvider>
          <ErrorBoundary>
            <GameProvider initial={save.game}>
              <RoomProvider initial={save.room}>
                <SaveManager />
                <ScreenAwake />
                {location.hash === '#gallery' ? <ArtGallery /> : <App loadStatus={save.status} />}
              </RoomProvider>
            </GameProvider>
          </ErrorBoundary>
        </SoundProvider>
      </I18nProvider>
    </React.StrictMode>,
  );
}
// 게임 저장이 비었거나 망가졌으면 기기 안의 두 번째 사본부터 찾아본다 (safeCopy.ts). 보통 때는 기다리지 않고 바로 연다
if (needsRescue()) void rescue().finally(start);
else start();
