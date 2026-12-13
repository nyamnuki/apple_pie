import { describe, expect, it } from 'vitest';
import { browserLocale } from './localeStorage';

describe('처음 열 때 언어', () => {
  it('기기 언어가 한국어면 한국어로 시작한다', () => {
    expect(browserLocale(['ko-KR', 'en-US'])).toBe('ko');
    expect(browserLocale(['ko'])).toBe('ko');
  });

  it('그 밖의 언어나 정보가 없으면 정하지 않는다 (기본값 영어)', () => {
    expect(browserLocale(['en-US', 'ko-KR'])).toBeNull();
    expect(browserLocale(['ja-JP'])).toBeNull();
    expect(browserLocale([])).toBeNull();
    expect(browserLocale(undefined)).toBeNull();
  });
});
