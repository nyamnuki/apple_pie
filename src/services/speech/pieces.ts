import type { Locale } from '../../i18n/types';
import { clipUrl } from './clips';

// ===== 보이는 글을 문장마다 녹음에서 찾기 =====
// 말풍선의 글은 '맞아요! 길이는 5cm예요.'처럼 늘 같은 문장과 수가 바뀌는 문장이 섞여 있다.
// 문장마다 녹음을 찾아, 있는 것은 녹음으로 없는 것만 기기 음성으로 읽는다. 여러 문장을 한 번에 녹음한 것이 있으면 그것부터 쓴다.

export const sentences = (text: string): string[] => (text.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) ?? []).map((s) => s.trim()).filter(Boolean);

export interface Piece {
  text: string;
  url: string | null; // 녹음 파일. 없으면 기기 음성으로 읽을 글
}

export function pieces(text: string, locale: Locale): Piece[] {
  const whole = clipUrl(text, locale);
  if (whole) return [{ text, url: whole }];
  const list = sentences(text);
  const out: Piece[] = [];
  for (let i = 0; i < list.length; ) {
    let to = list.length;
    let url: string | null = null;
    for (; to > i; to--) if ((url = clipUrl(list.slice(i, to).join(' '), locale))) break;
    if (url) {
      out.push({ text: list.slice(i, to).join(' '), url });
      i = to;
      continue;
    }
    // 녹음이 없는 문장끼리는 한 번에 이어 읽는다
    const last = out[out.length - 1];
    if (last && last.url === null) last.text += ` ${list[i]}`;
    else out.push({ text: list[i], url: null });
    i++;
  }
  return out;
}

// 기기 음성 없이도 이 글을 모두 읽을 수 있는지
export const allRecorded = (text: string, locale: Locale): boolean => text.trim() !== '' && pieces(text, locale).every((p) => p.url !== null);

// 이 글을 소리로 들려줄 수 있는지: 모두 녹음되어 있으면 소리만 나면 되고, 녹음이 없는 문장이 있으면 그 언어의 기기 음성이 있어야 한다
export const canHear = (text: string, locale: Locale, speakable: boolean, deviceVoice: boolean): boolean => (allRecorded(text, locale) ? speakable : deviceVoice);
