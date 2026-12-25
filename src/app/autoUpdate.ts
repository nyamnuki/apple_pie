import type { Screen } from './screens';

// ===== 켜 둔 앱을 새 버전으로 바꾸기 =====
// 홈 화면에 추가한 앱은 닫지 않고 며칠씩 켜 두기도 한다. 그러면 새 버전이 배포돼도 옛 버전이 계속 보인다.
// 오랜만에 돌아오면 새 버전이 있는지 묻고, 새 버전을 다 받았으면 아이가 놀지 않을 때(타이틀, 또는 막 돌아왔을 때) 조용히 다시 연다.
// 놀이나 꾸미기를 하는 동안에는 절대 다시 열지 않는다. 진행은 늘 저장되어 있다.

export const CHECK_MS = 30 * 60_000; // 이만큼 지났으면 돌아왔을 때 새 버전이 있는지 묻는다
const CALM: ReadonlySet<Screen> = new Set(['title', 'room', 'map']); // 막 돌아왔을 때 다시 열어도 하던 것이 끊기지 않는 화면

export interface UpdateDeps {
  now: () => number;
  hidden: () => boolean;
  ask: () => void; // 새 버전이 있는지 서버에 묻는다
  outdated: () => Promise<boolean>; // 지금 열려 있는 것이 받아 둔 것보다 옛 버전인지
  reload: () => void;
}

export function createAutoUpdate(deps: UpdateDeps, first: Screen) {
  let screen = first;
  let asked = deps.now(); // 앱을 열 때는 브라우저가 알아서 묻는다
  let ready = false; // 새 버전을 다 받았다
  let untouched = false; // 돌아온 뒤 아직 아무것도 누르지 않았다
  let done = false;
  const tryNow = () => {
    if (!ready || done) return;
    if (screen !== 'title' && !(CALM.has(screen) && (deps.hidden() || untouched))) return;
    done = true;
    deps.reload();
  };
  return {
    // 새 버전의 서비스 워커가 이 화면을 맡았을 때. 앱을 처음 열 때도 불리므로 정말 옛 버전인지 본다
    async taken() {
      if (!(await deps.outdated())) return;
      ready = true;
      tryNow();
    },
    visibility() {
      if (deps.hidden()) {
        untouched = false;
        return;
      }
      untouched = true;
      if (deps.now() - asked >= CHECK_MS) {
        asked = deps.now();
        deps.ask();
      }
      tryNow();
    },
    touched() {
      untouched = false;
    },
    moved(to: Screen) {
      screen = to;
      untouched = false; // 아이가 옮겨 다니는 중이다
      tryNow();
    },
  };
}

// 가장 나중에 받아 둔 첫 화면(index.html)이 지금 열려 있는 코드 파일을 가리키지 않으면 옛 버전이다.
// 새 버전이 막 맡았을 때는 옛 칸이 아직 지워지는 중일 수 있어, 서비스 워커에 묻지 않고 마지막에 만든 칸을 바로 읽는다
export async function isOutdated(): Promise<boolean> {
  const mine = document.querySelector('script[type="module"][src]')?.getAttribute('src');
  if (!mine) return false;
  try {
    const newest = (await caches.keys()).filter((name) => name.startsWith('math-town-')).pop();
    const page = newest && (await (await caches.open(newest)).match('./'));
    return !!page && !(await page.text()).includes(`"${mine}"`);
  } catch {
    return false;
  }
}
