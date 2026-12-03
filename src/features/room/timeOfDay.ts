import { useEffect, useState } from 'react';

// 방 분위기를 기기 시계에 맞춘다: 낮(6~17시) / 저녁(17~20시) / 밤(그 밖)
export type TimeOfDay = 'day' | 'evening' | 'night';

export function timeOfDay(date: Date): TimeOfDay {
  const h = date.getHours();
  if (h >= 6 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'evening';
  return 'night';
}

// 낮·저녁·밤이 바뀔 때만 다시 그린다. 1분마다 시각은 보지만, 분위기가 같으면 무거운 방 그림을 다시 그리지 않는다.
// 다른 앱에 가 있는 동안에는 타이머가 늦어지므로, 다시 보이면 바로 맞춘다.
export function useTimeOfDay(): TimeOfDay {
  const [time, setTime] = useState(() => timeOfDay(new Date()));
  useEffect(() => {
    let timer = 0;
    const update = () => {
      const next = timeOfDay(new Date());
      setTime((prev) => (prev === next ? prev : next));
    };
    const arm = () => {
      window.clearTimeout(timer);
      // 분이 바뀐 직후에 확인 (정각에 해가 바뀌면 1분을 기다리지 않게)
      const wait = 60_000 - (Date.now() % 60_000) + 50;
      timer = window.setTimeout(() => {
        update();
        arm();
      }, wait);
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      update();
      arm();
    };
    arm();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return time;
}

// 계절 (기기 날짜, 북반구 기준): 3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export function seasonOf(date: Date): Season {
  const m = date.getMonth() + 1;
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}
