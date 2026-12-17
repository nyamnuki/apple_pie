import { useEffect } from 'react';
import { useI18n } from '../../i18n';
import { useSound } from '../audio/SoundProvider';
import { speak } from './speech';
import { useCanSpeak } from './useCanSpeak';
import { firstTimeToday } from './dailyRead';
import { clipUrl } from './clips';

// 말풍선이 없는 화면(지도·가방·스티커 도감)의 안내를 그날 처음 들어올 때 한 번 읽는다.
// 읽어 주기가 꺼져 있거나, 아이가 아직 화면을 누르지 않았으면 (브라우저 규칙) 읽지 않는다.
// 녹음된 목소리가 있는 글만 저절로 읽는다 (기기 음성으로 갑자기 다른 목소리가 나오지 않게). 녹음이 생기면 바로 읽힌다.
export function useDailyRead(key: string, parts: string[]) {
  const { locale } = useI18n();
  const { voiceOn, interacted } = useSound();
  const speakable = useCanSpeak(locale);
  const text = parts.join('\n');
  useEffect(() => {
    if (!speakable || !voiceOn || !interacted || !text) return;
    if (!text.split('\n').every((p) => clipUrl(p.trim(), locale))) return;
    if (firstTimeToday(`${key}:${locale}`)) speak(text.split('\n'), locale);
    // 들어올 때 한 번만 (글이 바뀌어도 다시 읽지 않는다)
    // eslint 없음: text 는 일부러 뺐다
  }, [key, locale, speakable, voiceOn, interacted]); // eslint-disable-line
}
