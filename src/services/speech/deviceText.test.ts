import { describe, expect, it } from 'vitest';
import { deviceText, koCounting } from './deviceText';

describe('기기 음성으로 읽을 글', () => {
  it('세는 단위 앞의 수는 우리말로 읽는다', () => {
    expect([1, 2, 5, 10, 11, 14, 20, 21, 30, 48, 99].map(koCounting)).toEqual(['한', '두', '다섯', '열', '열한', '열네', '스무', '스물한', '서른', '마흔여덟', '아흔아홉']);
    expect(deviceText('사과가 14개 있어요. 3개를 더 모았어요. 모두 몇 개일까요?', 'ko')).toBe('사과가 열네 개 있어요. 세 개를 더 모았어요. 모두 몇 개일까요?');
    expect(deviceText('오리 20마리와 꽃 1송이, 10칸 상자, 3쌍', 'ko')).toBe('오리 스무 마리와 꽃 한 송이, 열 칸 상자, 세 쌍');
    expect(deviceText('맨 앞이 1번째예요. 앞에서 3번째', 'ko')).toBe('맨 앞이 첫 번째예요. 앞에서 세 번째');
  });

  it('식의 기호를 말로 바꾼다', () => {
    expect(deviceText('맞아요! 7 + 5 = 12', 'ko')).toBe('맞아요! 7 더하기 5는 12');
    expect(deviceText('10 - 3 = 7', 'ko')).toBe('10 빼기 3은 7');
    expect(deviceText('2 + 1 + 1, 모두 4개예요.', 'ko')).toBe('2 더하기 1 더하기 1, 모두 네 개예요.');
    expect(deviceText('2 × 3은 여섯이에요!', 'ko')).toBe('2 곱하기 3은 여섯이에요!');
    expect(deviceText('7 + ? = 10', 'ko')).toBe('7 더하기 몇은 10');
    expect(deviceText('? + 4 = 10', 'ko')).toBe('몇 더하기 4는 10');
    expect(deviceText('8 + 5 = ?', 'ko')).toBe('8 더하기 5는 몇');
  });

  it('시각은 우리말, 분·원과 번호는 그대로', () => {
    expect(deviceText('12시 30분이에요! 7시예요.', 'ko')).toBe('열두 시 30분이에요! 일곱 시예요.');
    expect(deviceText('이것은 3번 상자예요. 5번 뛰었더니', 'ko')).toBe('이것은 3번 상자예요. 다섯 번 뛰었더니');
    expect(deviceText('130원을 만들어요. 100개, 2/3, + 표시가 있는 곳', 'ko')).toBe('130원을 만들어요. 100개, 2/3, + 표시가 있는 곳');
  });

  it('cm는 센티미터로', () => {
    expect(deviceText('연필의 길이는 몇 cm일까요?', 'ko')).toBe('연필의 길이는 몇 센티미터일까요?');
    expect(deviceText('4cm예요. 1cm가 4번이에요.', 'ko')).toBe('4 센티미터예요. 1 센티미터가 네 번이에요.');
    expect(deviceText('How many cm longer?', 'en')).toBe('How many centimeters longer?');
  });

  it('묻는 말의 물음표는 건드리지 않는다', () => {
    expect(deviceText('어느 쪽일까요? 3 + 2', 'ko')).toBe('어느 쪽일까요? 3 더하기 2');
  });

  it('영어는 수와 기호를 단어로', () => {
    expect(deviceText('Yes! 7 + 5 = 12', 'en')).toBe('Yes! Seven plus five equals twelve');
    expect(deviceText('9 − 4', 'en')).toBe('Nine minus four');
  });
});
