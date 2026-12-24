// ===== 노는 동안 화면이 저절로 꺼지지 않게 (Screen Wake Lock) =====
// 폰은 보통 30초쯤 안 누르면 화면이 어두워지고 잠긴다. 아이가 눈으로 세거나 안내를 듣는 동안 꺼지지 않게,
// 마지막으로 누른 뒤 3분까지만 켜 둔다. 그 뒤에는 놓아 주어 내려놓은 폰이 평소처럼 잠긴다.
// 지원하지 않는 브라우저나 배터리 절약으로 거절되면 조용히 평소대로.

export const AWAKE_MS = 3 * 60_000;

interface Lock {
  release: () => Promise<void>;
  addEventListener?: (type: 'release', fn: () => void) => void;
}
export interface AwakeDeps {
  request: () => Promise<Lock>;
  hidden: () => boolean;
}

export function createAwake({ request, hidden }: AwakeDeps) {
  let lock: Lock | null = null;
  let asking = false;
  let wanted = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const drop = () => {
    wanted = false;
    clearTimeout(timer);
    const held = lock;
    lock = null;
    void held?.release().catch(() => {});
  };
  const touched = () => {
    clearTimeout(timer);
    if (hidden()) return;
    wanted = true;
    timer = setTimeout(drop, AWAKE_MS);
    if (lock || asking) return;
    asking = true;
    request()
      .then((got) => {
        // 허락을 기다리는 사이에 앱을 내렸으면 바로 놓아 준다
        if (!wanted) return void got.release().catch(() => {});
        lock = got;
        // 앱을 내리면 브라우저가 스스로 놓는다: 다음에 누를 때 다시 부탁한다
        got.addEventListener?.('release', () => {
          if (lock === got) lock = null;
        });
      })
      .catch(() => {})
      .finally(() => (asking = false));
  };
  return { touched, drop };
}
