// ===== 새 버전이 올라간 뒤 옛 조각을 못 받을 때 =====
// 놀이 화면들은 들어갈 때 따로 받는다 (App.tsx). 앱을 켜 둔 채 새 버전이 배포되면
// 옛 이름의 조각이 서버에서 사라져 받기가 실패하고, 아이는 '문제가 생겼어요' 화면을 보게 된다.
// 그때 한 번만 조용히 다시 열어 새 버전을 받는다 (진행은 pagehide 에서 저장된다).
// 바로 전에 이미 다시 열었는데 또 실패하면(인터넷이 끊긴 때 등) 다시 열지 않고 안내 화면에 맡긴다.

import { loadingQuietly } from './part';

export const STALE_RELOAD_KEY = 'mathTown.staleReloadAt';
export const RELOAD_GAP_MS = 30_000;

export function shouldReload(lastReloadAt: number | null, now: number): boolean {
  return lastReloadAt === null || !Number.isFinite(lastReloadAt) || now - lastReloadAt > RELOAD_GAP_MS || now < lastReloadAt;
}

export function watchStaleChunks(): void {
  window.addEventListener('vite:preloadError', (event) => {
    // 미리 받던 것을 못 받았을 뿐 아무도 기다리지 않으면 그대로 둔다 (목록을 보는 아이를 처음 화면으로 돌려보내지 않게)
    if (loadingQuietly() && !document.querySelector('[aria-busy="true"]')) return;
    let last: number | null = null;
    try {
      const v = sessionStorage.getItem(STALE_RELOAD_KEY);
      last = v === null ? null : Number(v);
    } catch {
      return; // 기억할 곳이 없으면 되풀이될 수 있으니 다시 열지 않는다
    }
    const now = Date.now();
    if (!shouldReload(last, now)) return;
    try {
      sessionStorage.setItem(STALE_RELOAD_KEY, String(now));
    } catch {
      return;
    }
    event.preventDefault();
    window.location.reload();
  });
}
