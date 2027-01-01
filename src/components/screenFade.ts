import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { useReduceMotion } from '../services/audio/reduceMotion';

// ===== 화면이 바뀔 때 부드럽게 =====
// 새 화면은 누르자마자 바로 아래에 다 그려져 있고 곧바로 눌린다. 그 위에 앞 화면의 바탕색이 얇게 덮였다가 잠깐(0.24초) 사이에 걷힌다.
// 덮개는 손가락을 받지 않고 자리도 차지하지 않는다: 소리, 말, 밀어 둔 자리, 누르기는 모두 전과 같다. 움직임 줄이기에서는 덮지 않는다.
// 앞 화면 그림을 남겨 겹치지 않는 까닭: 단추와 제목이 잠깐 둘이 되고, 느린 폰은 큰 지도나 방을 한 번 더 그려야 한다.

// 지금 화면의 이름 (App 이 준다). 없으면 (오류 화면) 덮지 않는다
export const ScreenName = createContext<string | null>(null);

// 마지막으로 보인 화면. 화면마다 틀(AppShell)이 새로 생기므로 바깥에 적어 둔다
let shown: { screen: string; part: string; background: string } | null = null;
export const shownBackground = () => shown?.background ?? 'bg-cream';

export interface Veil {
  background: string; // 앞 화면의 바탕
  inside: boolean; // 같은 화면 안에서 바뀐 것 (놀이 → 끝난 화면): 그대로인 머리말은 덮지 않는다
}

// part: 한 화면 안에서 통째로 바뀌는 곳의 이름 (보기, 놀이, 끝난 화면). 문제만 넘어갈 때는 그대로라 덮지 않는다
export function useScreenFade(part: string, background: string): [Veil | null, () => void] {
  const screen = useContext(ScreenName);
  const calm = useReduceMotion();
  const now = screen === null ? null : `${screen} ${part}`;
  const veilNow = (): Veil | null =>
    screen === null || !shown || calm || (shown.screen === screen && shown.part === part) ? null : { background: shown.background, inside: shown.screen === screen };
  const [at, setAt] = useState(now);
  const [veil, setVeil] = useState(veilNow);
  if (at !== now) {
    // 틀은 그대로인데 안이 바뀌었다
    setAt(now);
    setVeil(veilNow());
  }
  useLayoutEffect(() => {
    if (screen !== null) shown = { screen, part, background };
  }, [screen, part, background]);
  // 덮여 있는 사이에 움직임 줄이기를 켜면 바로 걷는다
  useEffect(() => {
    if (calm) setVeil(null);
  }, [calm]);
  return [veil, () => setVeil(null)];
}
