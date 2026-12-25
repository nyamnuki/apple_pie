import { useEffect, useRef } from 'react';
import { createAutoUpdate, isOutdated } from './autoUpdate';
import type { Screen } from './screens';

// 화면에는 보이지 않는 담당: 켜 둔 앱을 놀지 않을 때 새 버전으로 바꾼다 (autoUpdate.ts)
export default function AutoUpdate({ screen }: { screen: Screen }) {
  const latest = useRef(screen);
  const updater = useRef<ReturnType<typeof createAutoUpdate> | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const worker = navigator.serviceWorker;
    const u = createAutoUpdate(
      {
        now: () => Date.now(),
        hidden: () => document.visibilityState === 'hidden',
        ask: () => void worker.getRegistration().then((r) => r?.update()).catch(() => {}), // 인터넷이 없으면 다음에
        outdated: isOutdated,
        reload: () => location.reload(),
      },
      latest.current,
    );
    updater.current = u;
    const taken = () => void u.taken();
    worker.addEventListener('controllerchange', taken);
    document.addEventListener('visibilitychange', u.visibility);
    window.addEventListener('pointerdown', u.touched, true);
    window.addEventListener('keydown', u.touched, true);
    return () => {
      worker.removeEventListener('controllerchange', taken);
      document.removeEventListener('visibilitychange', u.visibility);
      window.removeEventListener('pointerdown', u.touched, true);
      window.removeEventListener('keydown', u.touched, true);
    };
  }, []);
  useEffect(() => {
    latest.current = screen;
    updater.current?.moved(screen);
  }, [screen]);
  return null;
}
