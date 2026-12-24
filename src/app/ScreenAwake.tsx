import { useEffect } from 'react';
import { createAwake, type AwakeDeps } from './screenAwake';

// 화면을 누를 때마다 '조금 더 켜 두기'를 이어 간다 (screenAwake.ts).
// 손가락을 뗄 때 부탁한다: 사파리는 누르기 시작한 순간은 아직 '아이가 누른 것'으로 치지 않는다
export default function ScreenAwake() {
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => ReturnType<AwakeDeps['request']> } }).wakeLock;
    if (!wakeLock) return;
    const awake = createAwake({ request: () => wakeLock.request('screen'), hidden: () => document.visibilityState === 'hidden' });
    const onChange = () => document.visibilityState === 'hidden' && awake.drop();
    window.addEventListener('pointerup', awake.touched, true);
    window.addEventListener('keydown', awake.touched, true);
    document.addEventListener('visibilitychange', onChange);
    return () => {
      window.removeEventListener('pointerup', awake.touched, true);
      window.removeEventListener('keydown', awake.touched, true);
      document.removeEventListener('visibilitychange', onChange);
      awake.drop();
    };
  }, []);
  return null;
}
