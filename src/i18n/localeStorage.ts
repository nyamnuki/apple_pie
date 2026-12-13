import { readString, writeString } from '../services/storage/localStore';
import { DEFAULT_LOCALE, LOCALES, type Locale } from './types';

// 언어 설정은 게임 저장 데이터와 다른 키에 따로 저장한다.
// (언어를 바꿔도 게임 진행 데이터는 건드리지 않는다)
export const LOCALE_STORAGE_KEY = 'mathTown.locale';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

// 저장된 언어를 읽는다. 없거나 잘못된 값이면 기기 언어(한국어일 때)나 영어로.
// 아이가 언어를 직접 골랐으면 그 언어, 아니면 null (처음 기본값과 구분)
export function savedLocale(): Locale | null {
  const saved = readString(LOCALE_STORAGE_KEY);
  return isLocale(saved) ? saved : null;
}

// 기기(브라우저) 언어가 한국어면 한국어. 그 밖에는 기본값(영어) 그대로.
// 아이가 아직 언어를 고르지 않았을 때만 쓴다 (새 기기·홈 화면 설치 뒤 처음 열 때 영어 화면이 나오지 않게)
export function browserLocale(languages: readonly string[] | undefined = typeof navigator === 'undefined' ? undefined : navigator.languages?.length ? navigator.languages : [navigator.language]): Locale | null {
  const first = languages?.find((l) => typeof l === 'string' && l.length > 0);
  return first?.toLowerCase().startsWith('ko') ? 'ko' : null;
}

export function loadLocale(): Locale {
  return savedLocale() ?? browserLocale() ?? DEFAULT_LOCALE;
}

export function saveLocale(locale: Locale): void {
  writeString(LOCALE_STORAGE_KEY, locale);
}
