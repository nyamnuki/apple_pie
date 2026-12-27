import type { Locale } from '../../i18n/types';
import { spellNumbers } from './readAloud';

// ===== 기기 음성으로 읽을 글 =====
// 녹음이 없는 문장은 기기 음성이 읽는다. 화면 글을 그대로 넘기면 기기마다 다르게 읽는다:
//  - '14개'를 '십사 개'로 읽거나, '3 + 2'의 + 를 빼먹는다. 식을 귀로만 듣는 아이에게는 전혀 다른 말이 된다
// 그래서 소리 낼 때만 아이가 말하는 대로 풀어 쓴다: '열네 개', '3 더하기 2는 5'. 화면 글은 그대로다.
// 녹음을 찾는 열쇠(clips.ts)에는 쓰지 않는다.

const ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
// 단위 앞에 오는 우리말 수 (1~99): 한 개, 열네 개, 스무 개, 스물한 개
export function koCounting(n: number): string {
  if (n === 20) return '스무';
  return TENS[Math.floor(n / 10)] + ONES[n % 10];
}

// 수만 말할 때 (1~99): 하나, 둘, 스물셋. 0 은 영
export function koNumberName(n: number): string {
  if (n === 0) return '영';
  const names = ['', '하나', '둘', '셋', '넷'];
  return n < 1 || n > 99 || !Number.isInteger(n) ? String(n) : TENS[Math.floor(n / 10)] + (names[n % 10] ?? ONES[n % 10]);
}

// 한자어 수 (0~999): 오 센티미터, 이십 분, 백삼십 원
export function koSino(n: number): string {
  const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  const part = (d: number, unit: string) => (d === 0 ? '' : (d === 1 ? '' : digits[d]) + unit);
  return part(Math.floor(n / 100), '백') + part(Math.floor((n % 100) / 10), '십') + digits[n % 10] || '영';
}

// 우리말 수로 세는 단위. 원·분·일·단계는 '삼십 분'처럼 읽는 것이 맞아 그대로 둔다.
// 앞 글자를 함께 잡는다: 뒤를 돌아보는 정규식((?<!…))은 옛 사파리에서 앱 전체를 멈추게 한다
const COUNTED = /(^|[^\d.,/])([1-9]\d?)(번째|개|마리|송이|장(?!면)|칸|쌍|줄|벌|명|번(?! (?:상자|무대)))/g;
const HOUR = /(^|[^\d.,/])(1[0-2]|[1-9])시(?!작)/g;
// 한자어 수로 읽었을 때 끝소리에 받침이 없는 수: 2(이) 4(사) 5(오) 9(구). 10, 20, 100 은 십·백이라 받침이 있다
const topic = (digits: string) => (/[2459]$/.test(digits) ? '는' : '은');
const SIGN: Record<string, string> = { '+': '더하기', '-': '빼기', '−': '빼기', '×': '곱하기' };

function korean(text: string): string {
  return text
    .replace(/([=+×−-]\s)\?/g, '$1몇')
    .replace(/(^|\s)\?(?=\s[=+×−-]\s)/g, '$1몇')
    .replace(/(\d|몇)\s([+×−-])\s(?=\d|몇)/g, (_m, a: string, s: string) => `${a} ${SIGN[s]} `)
    .replace(/(\d+|몇)\s=\s(?=\d|몇)/g, (_m, a: string) => `${a}${a === '몇' ? '은' : topic(a)} `)
    .replace(/\s?cm/g, ' 센티미터')
    .replace(COUNTED, (_m, lead: string, n: string, unit: string) => lead + (unit === '번째' && n === '1' ? '첫 번째' : `${koCounting(Number(n))} ${unit}`))
    .replace(HOUR, (_m, lead: string, h: string) => `${lead}${koCounting(Number(h))} 시`);
}

// 녹음할 글: 남은 수까지 모두 말로 쓴다 ('5cm예요!' → '오 센티미터예요!', '3시 20분이에요!' → '세 시 이십 분이에요!', '7!' → '일곱!')
export function koSpoken(text: string): string {
  const alone = /^(\d+)([.!?]*)$/.exec(text.trim());
  if (alone) return koNumberName(Number(alone[1])) + alone[2];
  return korean(text)
    .replace(/(\d{1,3})\s?(분|원)/g, (_m, n: string, unit: string) => `${koSino(Number(n))} ${unit}`)
    .replace(/\d{1,3}/g, (n) => koSino(Number(n)))
    .trim();
}

export function deviceText(text: string, locale: Locale): string {
  return locale === 'ko' ? korean(text) : spellNumbers(text.replace(/−/g, '-').replace(/\bcm\b/g, 'centimeters'));
}
