// ===== 효과음 (Web Audio API) =====
// 맞힘·보상 같은 효과음은 녹음한 짧은 소리 파일(src/assets/sounds, ElevenLabs 로 만든 것)을 쓴다.
// 파일을 아직 못 불렀거나 재생할 수 없는 기기에서는 코드로 만든 소리로 대신한다 (앱은 그대로 동작).
// 셀 때 나는 소리는 셀 때마다 한 음씩 올라가야 해서 코드로 만든다. 소리 켜기/끄기는 SoundProvider 가 관리한다.
import correctUrl from '../../assets/sounds/correct.mp3';
import tryAgainUrl from '../../assets/sounds/tryAgain.mp3';
import nopeUrl from '../../assets/sounds/nope.mp3';
import placeUrl from '../../assets/sounds/place.mp3';
import craftUrl from '../../assets/sounds/craft.mp3';
import rewardUrl from '../../assets/sounds/reward.mp3';
import unlockUrl from '../../assets/sounds/unlock.mp3';

let ctx: AudioContext | null = null;
let stale = false;

// 아이폰·아이패드 (요즘 아이패드는 맥처럼 보이지만 손가락 터치가 된다)
export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// 아이폰 사파리는 앱을 내렸다 올리거나, 전화·다른 앱 소리에 끊긴 뒤 같은 오디오로 틀면
// 음악이 느리고 낮게 (늘어지게) 나오는 일이 있다. 그런 때는 다음에 소리를 낼 때 오디오를 새로 만든다.
export function markAudioStale() {
  stale = true;
}

// 브라우저 규칙상 소리는 아이가 화면을 누른 뒤에만 낼 수 있다. 처음 소리를 낼 때 만든다.
// (배경 음악 music.ts 도 같은 오디오를 쓴다)
export function audio(): AudioContext | null {
  try {
    const state = ctx?.state as string | undefined;
    if (ctx && (stale || state === 'closed' || state === 'interrupted')) {
      const old = ctx;
      ctx = null;
      void old.close().catch(() => {});
    }
    stale = false;
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      loadSamples(ctx);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null; // 소리를 낼 수 없는 환경에서는 조용히 넘어간다
  }
}

// 이미 만들어진 오디오만 돌려준다 (없으면 null — 새로 만들지 않는다. 멈출 때 쓴다)
export const existingAudio = (): AudioContext | null => ctx;

// 음 하나: 주파수(Hz), 시작 지연(초), 길이(초), 파형, 크기
function tone(freq: number, delay = 0, duration = 0.18, type: OscillatorType = 'sine', volume = 0.16) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  // '딸깍' 소리가 나지 않게 부드럽게 켜고 끈다
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

// ===== 녹음한 효과음 =====
const SAMPLE_URLS = { correct: correctUrl, tryAgain: tryAgainUrl, nope: nopeUrl, place: placeUrl, craft: craftUrl, reward: rewardUrl, unlock: unlockUrl };
type SampleId = keyof typeof SAMPLE_URLS;

// 소리마다 크기. 녹음이 이미 서로 맞춰져 있어 거의 같다. 1을 넘기지 않는다.
// (맞힘·보상 약 -15 LUFS, 마을 열림 -16.4, 만들기 -18, 놓기 -19.2, 다시 해 보기 -20.4, 도형 아님 -23.8. 피크는 -1 dBTP 아래.)
export const SAMPLE_GAIN: Record<SampleId, number> = {
  correct: 0.45,
  reward: 0.45,
  unlock: 0.45,
  place: 0.45,
  craft: 0.5,
  tryAgain: 0.45,
  nope: 0.45,
};
export const SAMPLE_DEBOUNCE_MS = 60;
export const SAMPLE_MAX_COPIES = 3;

// 같은 소리를 아주 빠르게 다시 누르거나, 이미 3개가 겹쳐 있으면 무시한다.
export function sampleAllowed(lastAt: number, now: number, active: number): boolean {
  if (now - lastAt < SAMPLE_DEBOUNCE_MS) return false;
  return active < SAMPLE_MAX_COPIES;
}

// 코드로 만든 소리의 크기. 녹음 게인이 거의 같아서 대기도 서로 비슷하게 둔다. 0.3을 넘기지 않는다.
export const FALLBACK_VOLUME = {
  correct: 0.16,
  tryAgain: 0.14,
  nope: 0.14,
  place: 0.16,
  craftHit: 0.07,
  craftSpark: 0.16,
  reward: 0.14,
  unlock: 0.16,
} as const;

const buffers = new Map<SampleId, AudioBuffer>();
const lastAt = new Map<SampleId, number>();
const copies = new Map<SampleId, number>();
let loading = false;

// 오디오를 처음 만들 때 소리 파일을 모두 불러 둔다 (모두 합쳐 60KB 안팎, 인터넷 없이도 앱 안에 있다)
function loadSamples(ac: AudioContext) {
  if (loading || typeof fetch === 'undefined') return;
  loading = true;
  for (const [id, url] of Object.entries(SAMPLE_URLS) as [SampleId, string][]) {
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error('sample');
        return r.arrayBuffer();
      })
      // 옛 사파리는 약속(Promise) 대신 콜백만 받는다
      .then((data) => new Promise<AudioBuffer>((ok, fail) => ac.decodeAudioData(data, ok, fail)))
      .then((buf) => buffers.set(id, buf))
      .catch(() => {}); // 못 부르면 코드로 만든 소리를 쓴다
  }
}

// 녹음한 소리 재생. 아직 없으면 fallback (코드로 만든 소리)
function sample(id: SampleId, fallback: () => void) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const active = copies.get(id) ?? 0;
  if (!sampleAllowed(lastAt.get(id) ?? Number.NEGATIVE_INFINITY, now, active)) return;
  lastAt.set(id, now);
  const ac = audio();
  const buf = buffers.get(id);
  if (!ac || !buf) return fallback();
  try {
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    src.buffer = buf;
    gain.gain.value = Math.min(1, SAMPLE_GAIN[id]);
    src.connect(gain).connect(ac.destination);
    copies.set(id, active + 1);
    src.onended = () => copies.set(id, Math.max(0, (copies.get(id) ?? 1) - 1));
    src.start();
  } catch {
    copies.set(id, active);
    fallback();
  }
}

// 5음 음계 (도 레 미 솔 라 …): 어떤 순서로 이어져도 듣기 좋다
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

export const SOUNDS = {
  // 셀 때마다 한 음씩 올라간다 (n = 0, 1, 2 …)
  count: (n: number) => tone(PENTATONIC[Math.min(n, PENTATONIC.length - 1)], 0, 0.16, 'triangle', 0.14),
  // 맞힘: 마림바 녹음. 없으면 밝은 세 음
  correct: () => sample('correct', () => [523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.09, 0.22, 'sine', FALLBACK_VOLUME.correct))),
  // 다시 해 보기: 부드러운 마림바 두 음 (G5 → E5). 없으면 낮은 두 음
  tryAgain: () => sample('tryAgain', () => [392, 349.23].forEach((f, i) => tone(f, i * 0.12, 0.22, 'sine', FALLBACK_VOLUME.tryAgain))),
  // 다른 도형: 짧고 중간 높이의 나무 톡. 없으면 짧은 사인파
  nope: () => sample('nope', () => tone(440, 0, 0.08, 'triangle', FALLBACK_VOLUME.nope)),
  // 가구를 놓을 때: 같은 나무 톡을 더 크게, 앞뒤를 잘라 둔 녹음. 없으면 짧은 삼각파
  place: () => sample('place', () => tone(440, 0, 0.1, 'triangle', FALLBACK_VOLUME.place)),
  // 가구 완성: 망치 두 번, 이어서 글로켄슈필이 G6–C7–E7 로 올라감. 없으면 망치 소리와 높은 세 음
  craft: () =>
    sample('craft', () => {
      [0, 0.16].forEach((at) => tone(196, at, 0.07, 'square', FALLBACK_VOLUME.craftHit));
      [1567.98, 2093, 2637.02].forEach((f, i) => tone(f, 0.34 + i * 0.09, 0.22, 'triangle', FALLBACK_VOLUME.craftSpark));
    }),
  // 보상: 반짝이는 종소리
  reward: () => sample('reward', () => [783.99, 1046.5, 1318.51].forEach((f, i) => tone(f, i * 0.12, 0.35, 'sine', FALLBACK_VOLUME.reward))),
  // 새 마을 열림: 밝게 올라가는 하프·종 반짝임. 없으면 짧은 팡파르. 보상 소리 0.5초 뒤에 난다
  unlock: () => sample('unlock', () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.08, i === 3 ? 0.4 : 0.18, 'triangle', FALLBACK_VOLUME.unlock))),
};
