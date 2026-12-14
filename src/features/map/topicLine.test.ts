import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/locales/en';
import { ko } from '../../i18n/locales/ko';
import { keepMiddotWithPrevious } from './topicLine';

// 줄바꿈은 일반 공백에서만 일어난다 (nbsp 앞에서는 끊기지 않는다). 각 조각이 · 로 시작하면 안 된다.
function pieces(text: string) {
  return text.split(' ').filter((part) => part.length > 0);
}

describe('마을 카드 설명의 가운뎃점', () => {
  it('구분점을 앞 말에 붙여 줄 첫머리가 · 가 되지 않게 한다', () => {
    const glued = keepMiddotWithPrevious('규칙 찾기 · 몇 번째 · 도장 사슬 · 도형 · 길이 재기');
    expect(glued).toBe('규칙 찾기\u00A0· 몇 번째\u00A0· 도장 사슬\u00A0· 도형\u00A0· 길이 재기');
    for (const part of pieces(glued)) expect(part.startsWith('·'), part).toBe(false);
  });

  it('띄어쓰기 없는 가운뎃점(2씩·5씩)과 이미 붙인 띄어쓰기는 그대로 둔다', () => {
    expect(keepMiddotWithPrevious('2씩·5씩 뛰어 세기 · 10씩 묶어 세기')).toBe('2씩·5씩 뛰어 세기\u00A0· 10씩 묶어 세기');
    expect(keepMiddotWithPrevious('똑같이 나누기 · 두\u00A0배')).toBe('똑같이 나누기\u00A0· 두\u00A0배');
    expect(keepMiddotWithPrevious('시계 보기')).toBe('시계 보기');
  });

  it('한국어·영어 마을 설명 모두 줄 첫머리에 가운뎃점이 오지 않는다', () => {
    for (const topics of [ko.regions.topics, en.regions.topics]) {
      for (const text of Object.values(topics)) {
        for (const part of pieces(keepMiddotWithPrevious(text))) expect(part.startsWith('·'), `${text} → ${part}`).toBe(false);
      }
    }
  });
});
