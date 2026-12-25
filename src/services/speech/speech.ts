import type { Locale } from '../../i18n/types';
import { clipUrl, hasClips, isPlayingClip, playClips, preloadClips, stopClips } from './clips';
import { deviceText } from './deviceText';
import { pickVoice } from './pickVoice';
import { pieces, type Piece } from './pieces';
import { readAloud } from './readAloud';

// ===== 말풍선 읽어 주기 (브라우저에 들어 있는 음성, Web Speech API) =====
// 서버로 아무것도 보내지 않는다. 기기에 해당 언어 음성이 없으면 읽기 버튼을 숨긴다.

const LANG: Record<Locale, string> = { en: 'en-US', ko: 'ko-KR' };

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

// 이 기기에서 읽어 줄 수 있는지 (음성 목록은 늦게 채워지는 브라우저가 있어 목록이 비어도 일단 가능으로 본다)
export function canSpeak(locale: Locale): boolean {
  if (hasClips(locale)) return true; // 녹음된 목소리가 있으면 기기 음성이 없어도 읽을 수 있다
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return false;
  const voices = s.getVoices();
  return voices.length === 0 || voices.some((v) => v.lang.replace('_', '-').toLowerCase().startsWith(LANG[locale].slice(0, 2)));
}

const voiceFor = (locale: Locale) => pickVoice(synth()?.getVoices() ?? [], LANG[locale]);

// 처음 화면을 누른 순간에 부른다. 아이폰 사파리는 손가락으로 누른 순간에 한 번 읽기를 시킨 뒤에야
// 저절로 읽기(가만히 있을 때 한 번 더, 녹음을 못 받았을 때)를 허락한다: 빈 말을 시켰다가 바로 거둔다 (소리는 나지 않는다)
export function wakeDeviceVoice() {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  try {
    s.speak(new SpeechSynthesisUtterance(''));
    s.cancel();
  } catch {
    // 깨우지 못해도 녹음된 목소리는 그대로 나온다
  }
}

// 녹음 파일을 받지 못했을 때 대신 읽을 기기 음성. 그 언어의 목소리가 없는 기기면 null (다른 나라 말투로 읽지 않게)
export function backupVoice(locale: Locale): SpeechSynthesis | null {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return null;
  return s.getVoices().length === 0 || voiceFor(locale) ? s : null;
}

// 천천히 읽기 (설정). 처음 읽기를 배우는 아이가 따라오기 쉽게
let slow = false;
export const setSlowSpeech = (on: boolean) => {
  slow = on;
};

// 안내 문장을 읽는 중인지 (또는 아직 차례를 기다리는지). 세는 수는 이 문장을 끊지 않는다.
let lineActive = false;

// 지금 말풍선의 안내와, 그것을 저절로 한 번 더 읽었는지.
// 말풍선(GuideBubble)의 말만 기억한다: 쉬어 가기 알림이나 동물 친구의 인사처럼 사이에 끼어든 말을 되풀이하지 않게
let guideLine: string[] | null = null;
let repeated = false;

export function rememberLine(lines: string[]) {
  if (lines.join('\n') === guideLine?.join('\n')) return;
  guideLine = lines;
  repeated = false;
}
// 지금 안내를 한 번만 더 읽는다 (아이가 한동안 가만히 있을 때). 같은 말을 자꾸 되풀이하지 않는다
export function repeatLine(locale: Locale) {
  if (!guideLine?.length || repeated) return;
  repeated = true;
  speak(guideLine, locale);
}
// 쉬고 돌아왔을 때: 하던 문제의 안내를 다시 한 번 읽을 수 있게
export const allowRepeat = () => {
  repeated = false;
};
// 화면을 떠날 때: 앞 화면의 말을 다음 화면에서 되풀이하지 않게
export const forgetLine = () => {
  guideLine = null;
};

// 새로 읽을 때마다 하나씩 커진다. 녹음과 기기 음성을 번갈아 읽는 줄이 다음 말로 넘어가기 전에, 그사이 다른 말로 바뀌지 않았는지 본다
let turn = 0;

// 읽기 (앞에 읽던 것은 멈춘다). 아이가 따라오기 쉽게 조금 천천히, 조금 높게.
// 문장마다 녹음된 목소리를 찾아 (pieces.ts) 있는 것은 녹음으로, 없는 문장만 기기 음성으로 차례대로 읽는다.
// 한 문장 안에서는 목소리가 바뀌지 않는다. 기기 음성이 없는 기기에서는 녹음된 문장만 읽는다.
// then: 이어서 읽을 말 ('다시 해 봐요.' 다음에 어떻게 하는지)
export function speak(text: string | string[], locale: Locale, then = '') {
  const parts = [...(Array.isArray(text) ? text : [text]), then].map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return;
  const list = parts.flatMap((p) => pieces(p, locale));
  const recorded = list.some((p) => p.url !== null);
  const s = recorded ? backupVoice(locale) : synth();
  if (!recorded && !s) return;
  stopSpeaking();
  playFrom(recorded ? list : [{ text: parts.join(' '), url: null }], 0, s, locale, turn);
}

function playFrom(list: Piece[], from: number, s: SpeechSynthesis | null, locale: Locale, my: number) {
  if (my !== turn) return;
  if (from >= list.length) {
    lineActive = false;
    return;
  }
  if (list[from].url === null) {
    if (s) say(s, list[from].text, locale, 'line', () => playFrom(list, from + 1, s, locale, my));
    else playFrom(list, from + 1, s, locale, my);
    return;
  }
  // 이어진 녹음은 한 번에 줄을 세운다
  let to = from;
  while (to < list.length && list[to].url !== null) to++;
  lineActive = true;
  playClips(list.slice(from, to).map((p) => p.url!), {
    rate: slow ? 0.85 : 1,
    onDone: () => playFrom(list, to, s, locale, my),
    // 처음 듣는 녹음은 인터넷이 있어야 받는다. 못 받으면 조용히 넘기지 않고 남은 글을 기기 음성으로 읽는다
    onFail: (i) => {
      const backup = backupVoice(locale);
      if (!backup) return false;
      stopClips();
      const left = list.slice(from + i).map((p) => p.text).join(' ');
      playFrom([{ text: left, url: null }], 0, backup, locale, my);
      return true;
    },
  });
}

// 물건을 셀 때 쓰는 말: 한국어는 '하나, 둘, 셋…' (1~99). 영어는 녹음과 같은 단어 (7 → Seven.).
const KO_ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const KO_TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
export function countWord(n: number, locale: Locale): string {
  if (locale === 'ko' && Number.isInteger(n) && n >= 1 && n <= 99) return KO_TENS[Math.floor(n / 10)] + KO_ONES[n % 10];
  if (locale === 'en' && Number.isInteger(n) && n >= 1 && n <= 100) return readAloud(String(n));
  return String(n);
}

// 많이 세는 시범(20개 넘게)은 10, 20, 30…과 마지막 몇 개만 소리로 읽는다 (useSequence 가 켠다).
// 하나하나 다 읽으면 수십 초가 걸리고, 빨리 넘기면 숫자끼리 끊긴다.
let quietCount = false;
export const setQuietCount = (on: boolean) => {
  quietCount = on;
};

// 세는 수 읽기 ('하나, 둘, 셋'): 앞의 수는 끊고 바로 다음 수를 읽지만,
// 안내 문장이 끝나지 않았으면 끊지 않고 그 뒤에 이어서 읽는다 (빠르게 여러 번 눌러도).
export function speakNumber(n: number, locale: Locale) {
  if (quietCount && n % 10 !== 0) return;
  const clip = clipUrl(countWord(n, locale), locale);
  if (clip) {
    // 안내 문장을 읽는 중이면 그 뒤에, 아니면 앞의 수를 끊고 바로
    const onFail = () => {
      const s = backupVoice(locale);
      if (!s) return false;
      stopClips();
      lineActive = false;
      say(s, countWord(n, locale), locale, 'number');
      return true;
    };
    playClips([clip], { append: lineActive && isPlayingClip(), rate: 1, onDone: () => (lineActive = false), onFail });
    return;
  }
  const s = synth();
  if (!s) return;
  if (!lineActive) s.cancel();
  say(s, countWord(n, locale), locale, 'number');
}

// onEnd: 이 말이 끝난 뒤 이어서 할 일 (줄의 다음 말). 끊긴 말은 turn 이 바뀌어 있어 이어지지 않는다
function say(s: SpeechSynthesis, text: string, locale: Locale, kind: 'line' | 'number', onEnd?: () => void) {
  if (kind === 'line') lineActive = true;
  const u = new SpeechSynthesisUtterance(deviceText(text, locale));
  u.lang = LANG[locale];
  try {
    const voice = voiceFor(locale);
    if (voice) u.voice = voice;
  } catch {
    // 목소리를 고를 수 없으면 기기 기본 목소리로 읽는다
  }
  u.rate = (kind === 'number' ? 1 : 0.9) * (slow ? 0.75 : 1);
  u.pitch = 1.1;
  if (kind === 'line') {
    // 끝나거나 끊기면 수가 다시 앞의 수를 끊을 수 있다. 끊긴 말의 끝 알림은 늦게 오기도 해서, 그사이 새로 읽기 시작한 줄은 건드리지 않는다
    const my = turn;
    const ended = () => {
      if (my !== turn) return;
      lineActive = false;
      onEnd?.();
    };
    u.onend = ended;
    u.onerror = ended;
  }
  s.speak(u);
}

// 목소리(녹음이든 기기 음성이든)가 아직 나오고 있는지
export function voiceBusy(): boolean {
  return isPlayingClip() || Boolean(synth()?.speaking);
}

// 목소리가 끝나면 한 번 부른다 (이미 조용하면 바로). maxMs 가 지나면 아직 말하고 있어도 부른다 (멈추지 않게).
// 돌려준 함수를 부르면 취소된다.
export function whenVoiceIdle(cb: () => void, maxMs = 4000): () => void {
  if (!voiceBusy()) {
    cb();
    return () => {};
  }
  const started = Date.now();
  const timer = setInterval(() => {
    if (voiceBusy() && Date.now() - started < maxMs) return;
    clearInterval(timer);
    cb();
  }, 50);
  return () => clearInterval(timer);
}

// 세기 시범을 시작할 때 읽을 수(from~to)의 녹음을 미리 받아 둔다
export function preloadNumbers(from: number, to: number, locale: Locale) {
  const urls: string[] = [];
  for (let n = Math.max(1, from); n <= Math.min(to, 100); n++) {
    const url = clipUrl(countWord(n, locale), locale);
    if (url) urls.push(url);
  }
  preloadClips(urls);
}

// 곧 읽을 문장의 녹음을 미리 받아 둔다. 답을 누르고 나서 파일을 받기 시작하면 그만큼 늦게 말한다. 녹음이 없는 문장은 건너뛴다
export function preloadLines(lines: string[], locale: Locale) {
  preloadClips(lines.flatMap((l) => pieces(l, locale)).map((p) => p.url).filter((u): u is string => u !== null));
}

export function stopSpeaking() {
  turn++;
  lineActive = false;
  stopClips();
  synth()?.cancel();
}
