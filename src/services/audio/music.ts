import type { Screen } from '../../app/screens';
import type { RegionId } from '../../types/resources';
import { audio, existingAudio } from './sound';

// ===== 배경 음악 =====
// 녹음한 루프(src/assets/music)를 Web Audio 로 디코드해 AudioBufferSourceNode.loop 로 이어 튼다.
// <audio loop> 는 사파리에서 이음새가 들려서 쓰지 않는다.
// 곡은 처음 그 곡이 필요할 때만 받는다. 받는 동안이나 받지 못했을 때는 조용하다.
// (예전에는 코드로 만든 음이 대신 났는데, 기계음처럼 들려서 뺐다 2026-12-30)

export type TrackId = 'village' | 'room' | 'night' | 'cave';

// 녹음은 -20 LUFS, 목소리는 약 -16.6 LUFS 라 파일을 그대로 틀면 목소리보다 3.4 dB 작다.
// 음악을 목소리보다 약 19 dB 작게 두려고 15.6 dB 를 더 줄인다: 10^(-15.6/20) ≈ 0.166.
// 0.16 이면 약 19.3 dB 아래 (18–20 dB 범위).
export const MUSIC_GAIN = 0.16;

// 화면(과 놀이 마을)에 맞는 곡. 설정·어른 화면은 null — 직전 곡을 유지한다.
export function trackFor(screen: Screen, region: RegionId | null): TrackId | null {
  if ((screen === 'math' || screen === 'lesson' || screen === 'starLine' || screen === 'cover' || screen === 'sizes') && region === 'moonlightForest') return 'night';
  if ((screen === 'math' || screen === 'lesson' || screen === 'balance' || screen === 'coins' || screen === 'blocks') && region === 'crystalCave') return 'cave';
  switch (screen) {
    case 'title':
    case 'map':
    case 'daily':
    case 'math':
    case 'lesson':
    case 'check':
    case 'basket':
    case 'practice':
    case 'quick':
    case 'tenPairs':
    case 'starLine':
    case 'balance':
    case 'numberBoard':
    case 'evenPonds':
    case 'fillBaskets':
    case 'trace':
    case 'dots':
    case 'cover':
    case 'coins':
    case 'frog':
    case 'setClock':
    case 'duckWalk':
    case 'pie':
    case 'graph':
    case 'hearNumber':
    case 'sizes':
    case 'butterfly':
    case 'blocks':
    case 'piece':
    case 'story':
    case 'ruler':
    case 'train':
    case 'cards':
    case 'cubes':
    case 'solids':
    case 'table':
    case 'wrapUp':
    case 'snack':
    case 'festival':
      return 'village';
    case 'room':
    case 'decorate':
    case 'workshop':
    case 'inventory':
    case 'stickers':
      return 'room';
    case 'settings':
    case 'parentGate':
    case 'parent':
      return null;
    default: {
      const never: never = screen;
      return never;
    }
  }
}

// 동적 import 라서 그 곡을 처음 틀 때 파일을 받는다. 설치 캐시(sw.js)에는 넣지 않는다.
const LOOP_URL: Record<TrackId, () => Promise<string>> = {
  village: () => import('../../assets/music/day_a.mp3').then((m) => m.default),
  room: () => import('../../assets/music/day_b.mp3').then((m) => m.default),
  night: () => import('../../assets/music/night.mp3').then((m) => m.default),
  cave: () => import('../../assets/music/cave.mp3').then((m) => m.default),
};

// 한 바퀴의 길이(초). 파일은 한 바퀴의 앞뒤에 이어지는 소리를 0.3초씩 더 붙여 두었다:
// 기기가 mp3 의 앞을 조금 덜 자르거나 더 잘라도(몇십 ms) 되풀이하는 자리가 끊기지 않는다
export const LOOP_FROM = 0.15;
export const LOOP_SECONDS: Record<TrackId, number> = {
  village: 3025144 / 44100,
  room: 3064284 / 44100,
  night: 2921048 / 44100,
  cave: 2940584 / 44100,
};

type Voice = { master: GainNode; source: AudioBufferSourceNode };

// voice 가 null 이면 아직 파일을 받는 중 (조용하다)
let playing: { track: TrackId; voice: Voice | null; ac: AudioContext } | null = null;
// 디코드한 곡은 휴대폰 메모리를 많이 쓴다 (70초쯤이면 약 13MB). 최근 두 곡만 두고, 나머지는 다시 필요할 때 저장해 둔 파일에서 푼다
export const KEEP_BUFFERS = 2;
export const RETRY_MS = 20_000;
const buffers = new Map<TrackId, AudioBuffer>();
const loading = new Map<TrackId, Promise<AudioBuffer | null>>();

function ramp(gain: AudioParam, ac: AudioContext, from: number, to: number, seconds: number) {
  gain.cancelScheduledValues(ac.currentTime);
  gain.setValueAtTime(Math.max(from, 0.0001), ac.currentTime);
  gain.exponentialRampToValueAtTime(Math.max(to, 0.0001), ac.currentTime + Math.max(seconds, 0.05));
}

function fadeOut(voice: Voice, fade: number) {
  const end = () => {
    try { voice.source.stop(); } catch { /* 이미 멈춤 */ }
    try { voice.master.disconnect(); } catch { /* 이미 끊김 */ }
  };
  const ac = existingAudio();
  if (!ac) return end();
  ramp(voice.master.gain, ac, voice.master.gain.value, 0.0001, fade);
  window.setTimeout(end, (Math.max(fade, 0.05) + 0.2) * 1000);
}

function startLoop(ac: AudioContext, track: TrackId, buf: AudioBuffer, fadeIn: number): Voice {
  const master = ac.createGain();
  master.gain.value = 0.0001;
  master.connect(ac.destination);
  ramp(master.gain, ac, 0.0001, MUSIC_GAIN, fadeIn);
  const source = ac.createBufferSource();
  source.buffer = buf;
  source.loop = true;
  source.loopStart = LOOP_FROM;
  source.loopEnd = LOOP_FROM + LOOP_SECONDS[track];
  source.connect(master);
  source.start(0, LOOP_FROM);
  return { master, source };
}

function remember(track: TrackId, buf: AudioBuffer) {
  buffers.delete(track);
  buffers.set(track, buf); // Map 은 넣은 차례를 지킨다: 맨 앞이 가장 오래된 곡
  for (const old of buffers.keys()) {
    if (buffers.size <= KEEP_BUFFERS) break;
    buffers.delete(old);
  }
}

function loadLoop(track: TrackId): Promise<AudioBuffer | null> {
  const hit = buffers.get(track);
  if (hit) return Promise.resolve(hit);
  const pending = loading.get(track);
  if (pending) return pending;
  const job = (async () => {
    try {
      const url = await LOOP_URL[track]();
      const res = await fetch(url);
      if (!res.ok) throw new Error('music');
      const data = await res.arrayBuffer();
      const ac = existingAudio() ?? audio();
      if (!ac) throw new Error('no-audio');
      const buf = await new Promise<AudioBuffer>((ok, fail) => ac.decodeAudioData(data.slice(0), ok, fail));
      remember(track, buf);
      return buf;
    } catch {
      return null;
    } finally {
      loading.delete(track);
    }
  })();
  loading.set(track, job);
  return job;
}

// 곡 시작. 같은 곡이 이미 나오거나 받는 중이면 그대로 둔다. 다른 곡이면 이전 곡을 줄이며 넘긴다.
export function playMusic(track: TrackId) {
  const ac = audio();
  if (!ac) return;
  // 오디오를 새로 만들었으면 (sound.ts markAudioStale) 같은 곡이라도 새 오디오에서 다시 튼다
  if (playing?.track === track && playing.ac === ac) return;
  if (playing?.voice && playing.ac === ac) fadeOut(playing.voice, 0.4);
  const mine = { track, voice: null as Voice | null, ac };
  playing = mine;
  void loadLoop(track).then((buf) => {
    if (playing !== mine) return; // 받는 사이에 곡이 바뀌었거나 껐다
    if (!buf) {
      // 인터넷이 잠깐 끊긴 것일 수 있으니, 같은 화면에 머물러도 조금 뒤 다시 받아 본다
      window.setTimeout(() => {
        if (playing !== mine) return;
        playing = null;
        playMusic(track);
      }, RETRY_MS);
      return;
    }
    remember(track, buf); // 기억해 둔 곡도 '최근 곡'으로 올린다
    const live = existingAudio(); // 받는 사이에 오디오를 새로 만들었으면 새 것에서 튼다
    if (!live) {
      playing = null;
      return;
    }
    try {
      mine.ac = live;
      mine.voice = startLoop(live, track, buf, 1.5);
    } catch {
      playing = null; // 못 틀면 조용히 둔다
    }
  });
}

// 곡 멈춤 (fade 초 동안 줄였다가 끊는다). 오디오를 새로 만들지 않는다.
export function stopMusic(fade = 0.6) {
  if (!playing) return;
  const voice = playing.voice;
  playing = null;
  if (voice) fadeOut(voice, fade);
}
