import { useEffect, useState } from 'react';
import { backupVoice, canSpeak } from './speech';
import type { Locale } from '../../i18n/types';

// 이 기기가 지금 언어로 읽어 줄 수 있는지. 언어를 바꾸거나, 브라우저가 목소리 목록을 늦게 채우면 다시 확인한다.
export const useCanSpeak = (locale: Locale) => useVoiceCheck(canSpeak, locale);

// 녹음이 없는 글도 읽을 수 있는지 (기기 음성). 스피커나 힌트를 눌렀을 때와 묻는 것이 바뀐 문제에서 쓴다: 저절로는 녹음된 말만 읽는다
const hasDeviceVoice = (locale: Locale) => backupVoice(locale) !== null;
export const useDeviceVoice = (locale: Locale) => useVoiceCheck(hasDeviceVoice, locale);

function useVoiceCheck(check: (locale: Locale) => boolean, locale: Locale): boolean {
  const [ok, setOk] = useState(() => check(locale));
  useEffect(() => {
    setOk(check(locale));
    const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (!synth?.addEventListener) return;
    const update = () => setOk(check(locale));
    synth.addEventListener('voiceschanged', update);
    return () => synth.removeEventListener('voiceschanged', update);
  }, [check, locale]);
  return ok;
}
