import { useEffect, useRef } from 'react';
import { useGame } from './GameProvider';
import { useRoom } from '../features/room/RoomProvider';
import { saveGame } from '../services/storage/gameSave';
import { anyBonusPlayed } from '../features/bonus/bonus';
import { requestPersist } from '../services/storage/persist';
import { keepCopy } from '../services/storage/safeCopy';

const SAVE_DELAY = 300; // 바뀐 뒤 잠깐 기다렸다 한 번에 저장 (ms)
const COPY_DELAY = 1500; // 두 번째 사본은 조금 더 있다가 (ms)

// 화면에는 보이지 않는 저장 담당.
// 플레이어 상태나 방 배치가 바뀌면 저장하고, 창을 닫거나 다른 앱으로 넘어갈 때는 바로 저장한다.
export default function SaveManager() {
  const { game } = useGame();
  const { layout } = useRoom();

  const latest = useRef({ game, layout });
  latest.current = { game, layout };

  useEffect(() => {
    const timer = setTimeout(() => saveGame(game, layout), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [game, layout]);

  // 놀이를 하나라도 끝냈으면 '지우지 말아 주세요'라고 조용히 요청한다 (지킬 진행 상황이 생긴 뒤)
  const hasProgress = game.completedLessons.length > 0 || anyBonusPlayed();
  useEffect(() => {
    if (hasProgress) void requestPersist(true);
  }, [hasProgress]);
  // 지킬 진행 상황이 생긴 뒤에는 기기 안에 한 벌 더 (safeCopy.ts)
  useEffect(() => {
    if (!hasProgress) return;
    const timer = setTimeout(() => void keepCopy(), COPY_DELAY);
    return () => clearTimeout(timer);
  }, [hasProgress, game, layout]);

  useEffect(() => {
    const flush = () => saveGame(latest.current.game, latest.current.layout);
    const onHidden = () => {
      if (document.visibilityState !== 'hidden') return;
      flush();
      // 보너스 놀이의 단계처럼 게임 저장과 다른 칸에 있는 것까지 사본에
      if (latest.current.game.completedLessons.length > 0 || anyBonusPlayed()) void keepCopy();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);

  return null;
}
