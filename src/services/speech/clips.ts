import type { Locale } from '../../i18n/types';
import koClips from '../../data/voice/ko.json';
import enClips from '../../data/voice/en.json';
import { readAloud } from './readAloud';

// ===== 녹음해 둔 목소리 (ElevenLabs, 루루 목소리) =====
// 앱이 소리로 읽는 문장마다 미리 녹음한 짧은 파일이 public/voice/<언어>/ 에 있고,
// src/data/voice/<언어>.json 이 '문장 → 파일 이름' 목록이다 (scripts/voice/ 가 만든다).
// 문장에 맞는 녹음이 없으면 speech.ts 가 기기 음성으로 읽는다.
// 파일은 처음 들을 때 내려받아 저장해 둔다 (서비스 워커). 앱을 처음 설치할 때 모두 받지는 않는다.
// 저장한 목소리는 새 버전을 배포해도 지우지 않는다 (build/offline.ts 의 math-voice 칸).

const MANIFEST: Partial<Record<Locale, Record<string, string>>> = {
  ko: koClips as Record<string, string>,
  en: enClips as Record<string, string>,
};

// 목록의 열쇠: 빈칸을 하나로 맞춘 문장
export const lineKey = (text: string) => text.replace(/\s+/g, ' ').trim();

// 영어 녹음은 수를 단어로 적어 둔다 (7 → Seven.). 그 글이 목록에 없으면 없는 것이다.
export function clipLookupKey(text: string, locale: Locale): string {
  const key = lineKey(text);
  if (locale !== 'en') return key;
  return readAloud(key);
}

export function clipUrl(text: string, locale: Locale): string | null {
  const manifest = MANIFEST[locale];
  if (!manifest) return null;
  const key = lineKey(text);
  const file = manifest[key] || (locale === 'en' ? manifest[clipLookupKey(text, locale)] : '');
  return file ? `./voice/${locale}/${file}` : null;
}

export const hasClips = (locale: Locale) => Object.keys(MANIFEST[locale] ?? {}).length > 0;

// ===== 재생 =====
// 줄에 선 녹음은 저마다 빠르기를 갖는다 (느린 목소리로 읽는 문장 뒤에 보통 빠르기의 수가 붙어도 문장은 느린 채로)
// onFail: 파일을 받지 못했을 때 (인터넷이 끊겼거나). 대신 읽었으면 true (남은 줄은 비운다), 아니면 다음 녹음으로 넘어간다
type Queued = { url: string; rate: number; onFail?: () => boolean };
let current: HTMLAudioElement | null = null;
// 재생기는 하나만 만들어 계속 쓴다: 아이폰 사파리는 손가락으로 누른 순간에 튼 재생기만 그 뒤에도 소리를 허락한다.
// 문장마다 새로 만들면 이어지는 둘째 문장이나 잠시 뒤에 나오는 말이 막혀 조용해진다.
let player: HTMLAudioElement | null = null;
const thePlayer = () => (player ??= new Audio());
// 처음 화면을 누른 순간에 부른다: 재생기를 미리 깨워 둔다 (소리는 나지 않는다)
export function wakePlayer() {
  if (player || typeof Audio === 'undefined') return;
  thePlayer().load?.();
}
let queue: Queued[] = [];
let token = 0;
let onIdle: (() => void) | null = null;

function playNext(my: number) {
  if (my !== token) return;
  const next = queue.shift();
  if (!next) {
    current = null;
    onIdle?.();
    return;
  }
  const audio = thePlayer();
  current = audio;
  // onerror 와 play() 거절이 함께 와도 한 번만 넘어간다
  let settled = false;
  const settle = (failed: boolean) => {
    if (settled || my !== token) return;
    settled = true;
    if (failed && next.onFail?.()) return;
    playNext(my);
  };
  audio.onended = () => settle(false);
  audio.onerror = () => settle(true);
  audio.src = next.url;
  // src 를 바꾸면 빠르기가 defaultPlaybackRate 로 돌아가므로 둘 다, src 다음에
  audio.defaultPlaybackRate = next.rate;
  audio.playbackRate = next.rate;
  (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
  // 자동 재생이 막힌 것은 파일 탓이 아니므로 그냥 다음으로
  audio.play().catch((e: unknown) => settle((e as { name?: string } | undefined)?.name === 'NotSupportedError'));
}

// 녹음 여러 개를 차례로. append: 지금 읽는 것 뒤에 잇는다 (세는 수), 아니면 앞의 것을 멈추고 새로
export function playClips(urls: string[], options: { rate?: number; append?: boolean; onDone?: () => void; onFail?: (index: number) => boolean } = {}) {
  const rate = options.rate ?? 1;
  const items = urls.map((url, i): Queued => ({ url, rate, onFail: options.onFail && (() => options.onFail!(i)) }));
  if (options.append && current) {
    queue.push(...items);
    return;
  }
  stopClips();
  queue = items;
  onIdle = options.onDone ?? null;
  playNext(token);
}

export function stopClips() {
  token++;
  queue = [];
  if (current) current.pause();
  current = null;
}

export const isPlayingClip = () => current !== null;

// 곧 읽을 녹음을 미리 받아 둔다 (세기 시범이 숫자마다 파일을 받느라 늦어지지 않게). 실패해도 그냥 넘어간다.
const warmed = new Set<string>();
export function preloadClips(urls: string[]) {
  if (typeof fetch !== 'function') return;
  for (const url of urls) {
    if (warmed.has(url)) continue;
    warmed.add(url);
    fetch(url).catch(() => warmed.delete(url));
  }
}
