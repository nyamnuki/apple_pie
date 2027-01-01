import { useCallback, useSyncExternalStore } from 'react';

// 화면 크기 조건에 맞는지 (CSS 의 @media 와 같은 말). 말과 글씨 크기에 따라 조건이 달라서 CSS 만으로 적기 어려울 때 쓴다.
export function useMedia(query: string): boolean {
  const watch = useCallback(
    (on: () => void) => {
      const mq = window.matchMedia?.(query);
      mq?.addEventListener?.('change', on);
      return () => mq?.removeEventListener?.('change', on);
    },
    [query],
  );
  return useSyncExternalStore(watch, () => !!window.matchMedia?.(query).matches);
}
