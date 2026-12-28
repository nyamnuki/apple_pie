import { describe, expect, it } from 'vitest';
import { answerOf, sceneVars, withJosa } from './answers';
import { translate } from '../../i18n/translate';

// 정답 계산: 장면 정보(수량)만으로 정답을 구한다
describe('answerOf', () => {
  it('수 세기: 전체 개수', () => {
    expect(answerOf({ kind: 'count', item: 'apple', total: 17 })).toBe(17);
  });

  it('비교: 많은 쪽 또는 똑같다', () => {
    expect(answerOf({ kind: 'compare', itemA: 'acorn', itemB: 'leaf', a: 7, b: 9 })).toBe('b');
    expect(answerOf({ kind: 'compare', itemA: 'acorn', itemB: 'leaf', a: 11, b: 9 })).toBe('a');
    expect(answerOf({ kind: 'compare', itemA: 'acorn', itemB: 'leaf', a: 8, b: 8 })).toBe('same');
  });

  it('더하기·빼기', () => {
    expect(answerOf({ kind: 'add', item: 'frog', start: 8, add: 7 })).toBe(15);
    expect(answerOf({ kind: 'subtract', item: 'cookie', start: 16, remove: 9 })).toBe(7);
  });

  it('묶어 세기: 묶음 × 묶음 크기 + 낱개', () => {
    expect(answerOf({ kind: 'groups', item: 'gem', size: 2, groups: 6, ones: 0 })).toBe(12);
    expect(answerOf({ kind: 'groups', item: 'candle', size: 2, groups: 9, ones: 1 })).toBe(19);
    expect(answerOf({ kind: 'groups', item: 'mushroom', size: 10, groups: 4, ones: 2 })).toBe(42);
  });

  it('묶어 세기 문장 속 숫자: 묶음 수·낱개·묶음으로 센 수', () => {
    expect(sceneVars({ kind: 'groups', item: 'pebble', size: 10, groups: 2, ones: 3 }, String)).toMatchObject({ answer: '23', size: '10', groups: '2', ones: '3', tens: '20' });
  });

  it('규칙: 되풀이 묶음에서 다음 차례', () => {
    expect(answerOf({ kind: 'pattern', unit: ['moon', 'star', 'star'], shown: 9 })).toBe('moon');
    expect(answerOf({ kind: 'pattern', unit: ['star', 'star', 'moon', 'moon'], shown: 10 })).toBe('moon');
    expect(answerOf({ kind: 'pattern', unit: ['leaf', 'mushroom', 'acorn', 'owl'], shown: 10 })).toBe('acorn');
  });

  it('도형: 찾는 도형의 개수 (크기·색·돌림과 상관없음)', () => {
    expect(
      answerOf({
        kind: 'shapes',
        target: 'square',
        shapes: [
          { shape: 'square', color: '#fff', size: 1 },
          { shape: 'square', color: '#000', size: 0.6, rotate: 45 },
          { shape: 'circle', color: '#fff', size: 1 },
        ],
      }),
    ).toBe(2);
  });
});

describe('sceneVars (문장 속 숫자)', () => {
  const fmt = (n: number) => String(n);
  it('장면 종류마다 필요한 값을 채운다', () => {
    expect(sceneVars({ kind: 'add', item: 'frog', start: 8, add: 7 }, fmt)).toMatchObject({ answer: '15', start: '8', add: '7', total: '15' });
    expect(sceneVars({ kind: 'subtract', item: 'cookie', start: 16, remove: 9 }, fmt)).toMatchObject({ answer: '7', start: '16', remove: '9', left: '7' });
    expect(sceneVars({ kind: 'compare', itemA: 'acorn', itemB: 'leaf', a: 7, b: 9 }, fmt)).toMatchObject({ a: '7', b: '9' });
  });
  it('물건 낱말: 영어는 여럿·하나, 한국어는 이름·세는 말과 받침에 맞는 조사', () => {
    const en = (k: string) => translate('en', k);
    const ko = (k: string) => translate('ko', k);
    expect(sceneVars({ kind: 'count', item: 'pear', total: 13 }, fmt, en)).toMatchObject({ item: 'pears', itemOne: 'pear' });
    expect(sceneVars({ kind: 'count', item: 'pear', total: 13 }, fmt, ko)).toMatchObject({ item: '배', itemGa: '배가', itemEul: '배를', itemUnit: '개', itemUnitYeyo: '개예요' });
    expect(sceneVars({ kind: 'count', item: 'mushroom', total: 13 }, fmt, ko)).toMatchObject({ itemGa: '버섯이', itemEul: '버섯을', itemEun: '버섯은', itemWa: '버섯과' });
    expect(sceneVars({ kind: 'add', item: 'frog', start: 8, add: 7 }, fmt, ko)).toMatchObject({ itemUnit: '마리', itemUnitGa: '마리가' });
    expect(sceneVars({ kind: 'share', item: 'lily', total: 8 }, fmt, ko)).toMatchObject({ itemUnit: '송이', itemUnitEul: '송이를' });
    // 비교: 많은 쪽 이름
    expect(sceneVars({ kind: 'compare', itemA: 'acorn', itemB: 'leaf', a: 7, b: 9 }, fmt, en).more).toBe('leaves');
    expect(sceneVars({ kind: 'compare', itemA: 'blueberry', itemB: 'cookie', a: 11, b: 9 }, fmt, ko).moreGa).toBe('블루베리가');
    // 비교: 똑같은지, 한쪽이 남는지에 따라 문장이 달라진다
    const compare = (a: number, b: number) => sceneVars({ kind: 'compare', itemA: 'acorn', itemB: 'leaf', a, b }, fmt, ko);
    expect(compare(7, 9)).toMatchObject({ pairsSeen: '짝을 지어 볼게요… 나뭇잎이 남아요. 나뭇잎이 더 많아요!', pairsRightSay: '맞아요! 남는 쪽이 더 많아요.' });
    expect(compare(8, 8)).toMatchObject({ pairsSeen: '짝을 지어 볼게요… 도토리마다 나뭇잎 짝이 있어요. 둘은 똑같아요!', pairsRight: '맞아요! 남는 것이 없으니까 둘은 똑같아요.' });
    // 도형·재는 물건·규칙 묶음
    expect(sceneVars({ kind: 'measure', thing: 'ribbon', length: 7 }, fmt, ko)).toMatchObject({ thingEun: '리본은', thingYeyo: '리본이에요' });
    expect(sceneVars({ kind: 'shapes', target: 'square', shapes: [{ shape: 'square', color: '#A8C3A0', size: 1 }] }, fmt, en)).toMatchObject({ shape: 'squares' });
    expect(sceneVars({ kind: 'pattern', unit: ['star', 'star', 'moon', 'moon'], shown: 10 }, fmt, ko)).toMatchObject({ units: '별, 별, 달, 달', unitsYeyo: '별, 별, 달, 달이에요', next: '달' });
  });
  it('조사: 받침이 있으면 이·을·은·과·이에요, 없으면 가·를·는·와·예요', () => {
    expect(['Ga', 'Eul', 'Eun', 'Wa', 'Yeyo'].map((k) => withJosa('곰', k as 'Ga'))).toEqual(['곰이', '곰을', '곰은', '곰과', '곰이에요']);
    expect(['Ga', 'Eul', 'Eun', 'Wa', 'Yeyo'].map((k) => withJosa('나비', k as 'Ga'))).toEqual(['나비가', '나비를', '나비는', '나비와', '나비예요']);
  });
  it('숫자 표시 방식(언어별)을 그대로 쓴다', () => {
    expect(sceneVars({ kind: 'count', item: 'apple', total: 1000 }, (n) => new Intl.NumberFormat('en').format(n)).total).toBe('1,000');
  });
});

describe('곱하기 표시의 차례', () => {
  const text = (locale: 'ko' | 'en', part: string, groups: number, size: number, item: 'acorn' | 'flower' = 'acorn') =>
    translate(locale, `lessons.times1.${part}`, sceneVars({ kind: 'times', item, groups, size }, String, (k) => translate(locale, k)));

  it('한국어는 한 묶음의 수 × 묶음 수, 영어는 묶음 수 × 한 묶음의 수. 식과 글이 같은 그림을 말한다', () => {
    expect(text('ko', 'predict', 2, 3)).toBe('3 × 2, 도토리가 3개씩 바구니 2개에 있어요. 모두 몇 개일 것 같아요?');
    expect(text('en', 'predict', 2, 3)).toBe('2 × 3. There are 2 baskets with 3 acorns in each. How many acorns do you think there are?');
    for (const locale of ['ko', 'en'] as const) {
      const expr = translate(locale, 'math.timesExpr', { groups: 2, size: 5 });
      expect(expr).toBe(locale === 'ko' ? '5 × 2' : '2 × 5');
      for (const part of ['predict', 'apply']) expect(text(locale, part, 2, 5)).toContain(expr);
      expect(translate(locale, 'practice.short.times1', { groups: 2, size: 5 })).toContain(expr);
      expect(translate(locale, 'math.a11y.timesSign', { groups: 2, size: 5 }).match(/\d/g)!.join(' × ')).toBe(expr);
    }
  });

  it('꽃은 송이로 세고, 영어는 하나일 때 모양이 바뀐다', () => {
    expect(text('ko', 'predict', 2, 3, 'flower')).toContain('꽃이 3송이씩 바구니 2개에');
    expect(text('en', 'predict', 1, 5)).toContain('There is 1 basket with 5 acorns in it.');
    expect(text('en', 'predict', 3, 1)).toContain('There are 3 baskets with 1 acorn in each.');
  });
});
