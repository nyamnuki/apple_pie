import { createContext, useContext, useEffect, useRef } from 'react';
import { useI18n } from '../../../i18n';
import { scaledPx, usePlayScale, useTight } from './PlayScale';
import { useSound } from '../../../services/audio/SoundProvider';
import { preloadNumbers, speakNumber } from '../../../services/speech/speech';
import { useCanSpeak } from '../../../services/speech/useCanSpeak';

// 맞힌 뒤의 그림(CheerBurst): 답을 아래에 크게 쓰므로 동그라미는 그리지도 읽지도 않는다
export const NoCountBubble = createContext(false);

// 지금까지 센 수를 크게 보여주는 동그라미.
// 수가 하나 늘 때마다 그 수를 소리 내어 읽어 준다 (자동 읽기를 켰을 때. 처음부터 끝난 모습이면 읽지 않음)
// sayOnShow: 나타날 때 그 수를 한 번 읽는다 (빼기·차이처럼 다 하고 나서 결과로 나타나는 동그라미)
// sayAnyChange: 줄어들 때도 읽는다 (수직선에서 뒤로 뛰는 개구리 자리)
export default function CountBubble({
  value,
  sayOnShow = false,
  sayAnyChange = false,
}: {
  value: number;
  sayOnShow?: boolean;
  sayAnyChange?: boolean;
}) {
  const { t, formatNumber, locale } = useI18n();
  const { voiceOn, interacted } = useSound();
  const speakable = useCanSpeak(locale);
  const silent = useContext(NoCountBubble);
  const heard = useRef(sayOnShow ? Number.NaN : value);
  const scale = usePlayScale();
  const px = useTight() ? 52 : scaledPx(64, scale);
  useEffect(() => {
    const changed = Number.isNaN(heard.current) || (sayAnyChange ? value !== heard.current : value > heard.current);
    if (changed && !silent && speakable && voiceOn && interacted) speakNumber(value, locale);
    heard.current = value;
  }, [value, silent, speakable, voiceOn, interacted, locale, sayAnyChange]);
  // 앞으로 읽을 수의 녹음을 미리 받아 둔다 (빠르게 셀 때 소리가 늦게 나오지 않게)
  useEffect(() => {
    if (!silent && speakable && voiceOn) preloadNumbers(value + 1, value + 20, locale);
  }, [silent, speakable, voiceOn, locale]);
  if (silent) return null;
  return (
    <div
      role="status"
      aria-label={t('math.a11y.counter', { n: formatNumber(value) })}
      data-count=""
      style={{ height: px, minWidth: px, fontSize: Math.round(px * 0.56) }}
      className="flex items-center justify-center rounded-full bg-apricot px-3 font-bold shadow-pop-sm"
    >
      {formatNumber(value)}
    </div>
  );
}
