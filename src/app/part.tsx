import { lazy, useState, type ComponentType } from 'react';

// ===== 나중에 받는 화면 =====
// 처음 화면에 필요 없는 화면은 따로 받는다. React.lazy 와 다른 점:
//  - 다 받아 두었으면 누르는 그 순간 바로 그린다 (lazy 는 이미 받은 화면도 처음 한 번은 빈 바탕을 먼저 그린다)
//  - 받아 두었는지 물어볼 수 있다: 아직이면 앞 화면을 그대로 둔 채 기다렸다가 넘어간다 (마을 놀이 목록)
type Load<P> = () => Promise<{ default: ComponentType<P> }>;
export type Part<P extends object> = ComponentType<P> & {
  ready: () => boolean;
  load: () => Promise<boolean>; // 다 받으면 true, 못 받아 앱을 다시 여는 중이면 false (staleChunk.ts)
};

export function part<P extends object>(from: Load<P>): Part<P> {
  let got: ComponentType<P> | null = null;
  const load: Load<P> = () =>
    from().then((m) => {
      if (m) got = m.default;
      return m;
    });
  const Later = lazy(load) as unknown as ComponentType<P>;
  function Screen(props: P) {
    const [Now] = useState<ComponentType<P>>(() => got ?? Later); // 보이는 동안에는 바꾸지 않는다 (바꾸면 처음부터 다시 그린다)
    return <Now {...props} />;
  }
  return Object.assign(Screen, { ready: () => got !== null, load: () => load().then(Boolean) });
}

// 곧 누를 것 같은 화면을 조용히 미리 받는다. 못 받아도 아무 일도 없다.
// 한 번 못 받은 조각은 브라우저가 다시 받지 않아서, 그 놀이를 누르면 앱을 한 번 다시 연다 (staleChunk.ts). 그래서 인터넷이 끊긴 것을 알면 미리 받지 않는다
let quiet = 0;
export const loadingQuietly = () => quiet > 0;
export function loadQuietly(load: () => Promise<unknown>) {
  if (navigator.onLine === false) return;
  quiet++;
  load()
    .catch(() => {})
    .finally(() => quiet--);
}
