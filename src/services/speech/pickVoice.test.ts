import { describe, expect, it } from 'vitest';
import { pickVoice } from './pickVoice';

const v = (name: string, lang: string, voiceURI = name) => ({ name, lang, voiceURI });

describe('기기 음성 고르기', () => {
  it('로봇 같은 목소리가 맨 앞에 있어도 또렷한 목소리를 고른다', () => {
    const mac = [v('Eddy (Korean (South Korea))', 'ko-KR'), v('Flo (Korean (South Korea))', 'ko-KR'), v('Yuna', 'ko-KR'), v('Albert', 'en-US'), v('Bad News', 'en-US'), v('Samantha', 'en-US')];
    expect(pickVoice(mac, 'ko-KR')?.name).toBe('Yuna');
    expect(pickVoice(mac, 'en-US')?.name).toBe('Samantha');
    expect(pickVoice([v('에디(한국어(대한민국))', 'ko-KR'), v('유나', 'ko-KR')], 'ko-KR')?.name).toBe('유나');
    expect(pickVoice([v('이름 모름', 'ko-KR', 'com.apple.eloquence.ko-KR.Reed'), v('수아', 'ko-KR')], 'ko-KR')?.name).toBe('수아');
  });

  it('내려받은 좋은 목소리가 있으면 그것을 먼저', () => {
    expect(pickVoice([v('Yuna', 'ko-KR'), v('Yuna (Enhanced)', 'ko-KR')], 'ko-KR')?.name).toBe('Yuna (Enhanced)');
  });

  it('특별한 것이 없으면 기기가 준 차례대로', () => {
    expect(pickVoice([v('A', 'ko-KR'), v('B', 'ko-KR')], 'ko-KR')?.name).toBe('A');
    expect(pickVoice([{ lang: 'ko_KR' }], 'ko-KR')?.lang).toBe('ko_KR');
  });

  it('하나뿐이면 그것이라도, 다른 나라 말은 고르지 않는다', () => {
    expect(pickVoice([v('Eddy', 'ko-KR')], 'ko-KR')?.name).toBe('Eddy');
    expect(pickVoice([v('Eddy (English (US))', 'en-US'), v('Daniel', 'en-GB')], 'en-US')?.name).toBe('Daniel');
    expect(pickVoice([v('Samantha', 'en-US')], 'ko-KR')).toBeUndefined();
  });
});
