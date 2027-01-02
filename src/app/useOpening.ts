import { useEffect, useRef, useState } from 'react';

// ===== 누른 화면이 아직 덜 받아졌을 때 =====
// 다 받아 두었으면 바로 연다. 아직이면 지금 화면을 그대로 두고 누른 단추가 눌린 채로(aria-busy, index.css '눌린 느낌') 기다렸다가 연다.
// 기다리는 사이에 다른 것을 누르면 그것이 열리고, 뒤로 가거나 stay() 를 부르면 열지 않는다 (마을 놀이 목록, 내 방)
export function useOpening<Id extends string>() {
  const [opening, setOpening] = useState<Id | null>(null);
  const asked = useRef<Id | null>(null);
  useEffect(() => () => void (asked.current = null), []);
  // wait: 다 받을 때까지의 약속 (part.tsx 의 load), 다 받아 두었으면 null
  const open = (id: Id, wait: Promise<boolean> | null, go: () => void) => {
    if (wait && asked.current === id) return;
    asked.current = id;
    if (!wait) return go();
    setOpening(id);
    const then = () => asked.current === id && go();
    wait.then((got) => got && then(), then); // 끝내 못 받으면 그 화면이 안내를 보여 준다
  };
  const stay = () => {
    asked.current = null;
    setOpening(null);
  };
  return { opening, open, stay };
}
