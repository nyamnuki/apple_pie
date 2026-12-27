import type { Screen } from '../../app/screens';
import type { RegionId } from '../../types/resources';
import { audio, existingAudio } from './sound';

// ===== 배경 음악 =====
// 녹음한 루프(src/assets/music)를 Web Audio 로 디코드해 AudioBufferSourceNode.loop 로 이어 튼다.
// <audio loop> 는 사파리에서 이음새가 들려서 쓰지 않는다. LAME 갭리스 태그는 decodeAudioData 가 읽는다.
// 곡은 처음 그 곡이 필요할 때만 받는다. 아직 못 받았거나 디코드에 실패하면 아래 코드 연주가 대신 난다.

export type TrackId = 'village' | 'room' | 'night' | 'cave';

// 녹음은 -20 LUFS, 목소리는 약 -16.6 LUFS 라 파일을 그대로 틀면 목소리보다 3.4 dB 작다.
// 음악을 목소리보다 약 19 dB 작게 두려고 15.6 dB 를 더 줄인다: 10^(-15.6/20) ≈ 0.166.
// 0.16 이면 약 19.3 dB 아래 (18–20 dB 범위). 코드 연주는 음이 커서 예전 크기(0.07)를 유지한다.
export const MUSIC_GAIN = 0.16;
const SYNTH_VOLUME = 0.07;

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
    case 'ledger':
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

// 낮의 숲 코드 연주. 마을(day_a)과 내 방(day_b)이 파일을 받기 전에 같이 쓴다.
const DAY = {
  bpm: 84,
  wave: 'triangle' as OscillatorType,
  chords: [
    ['C3', 'E3', 'G3'], ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['G2', 'B2', 'D3'],
    ['C3', 'E3', 'G3'], ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['G2', 'B2', 'D3'],
  ],
  melody:
    'E4 - G4 - A4 G4 E4 - | A4 - C5 - A4 G4 E4 - | C5 - A4 - G4 - E4 - | D4 - E4 G4 D4 - - - | ' +
    'E4 - G4 - C5 - D5 - | E5 - D5 C5 A4 - - - | A4 - C5 - A4 G4 E4 - | D4 - E4 - C4 - - -',
};

interface Track {
  bpm: number;
  wave: OscillatorType;
  chords: string[][];
  melody: string;
}

const TRACKS: Record<TrackId, Track> = {
  village: DAY,
  room: DAY,
  // 밤의 숲 (달빛 숲): 더 느리고 조용한 곡 — 화음 Am · F · C · G 반복
  night: {
    // 녹음(night.mp3)과 같은 빠르기. 다르면 녹음으로 넘어갈 때 곡이 갑자기 늘어진다
    bpm: 60,
    wave: 'sine',
    chords: [
      ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'],
      ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'],
    ],
    melody:
      'A4 - - C5 E5 - D5 - | C5 - A4 - - - G4 - | E4 - G4 - A4 - - - | G4 - E4 - D4 - - - | ' +
      'A4 - C5 - D5 - E5 - | D5 - C5 - A4 - - - | G4 - A4 C5 - - E4 - | D4 - - - E4 - - -',
  },
  // 수정 동굴: 높은 음이 물방울처럼 똑똑 떨어지는 곡 — 화음 Dm · C · Am · G 반복
  cave: {
    // 녹음(cave.mp3)과 같은 빠르기
    bpm: 60,
    wave: 'sine',
    chords: [
      ['D3', 'F3', 'A3'], ['C3', 'E3', 'G3'], ['A2', 'C3', 'E3'], ['G2', 'B2', 'D3'],
      ['D3', 'F3', 'A3'], ['C3', 'E3', 'G3'], ['A2', 'C3', 'E3'], ['G2', 'B2', 'D3'],
    ],
    melody:
      'D5 - A4 - - - D5 E5 | C5 - - - G4 - - - | A4 - C5 - E5 - D5 - | D5 - - - - - - - | ' +
      'A4 - D5 - E5 - G5 - | E5 - D5 - C5 - - - | A4 - C5 - D5 - A4 - | D5 - - - - - - -',
  },
};

// 동적 import 라서 그 곡을 처음 틀 때 파일을 받는다. 설치 캐시(sw.js)에는 넣지 않는다.
const LOOP_URL: Record<TrackId, () => Promise<string>> = {
  village: () => import('../../assets/music/day_a.mp3').then((m) => m.default),
  room: () => import('../../assets/music/day_b.mp3').then((m) => m.default),
  night: () => import('../../assets/music/night.mp3').then((m) => m.default),
  cave: () => import('../../assets/music/cave.mp3').then((m) => m.default),
};

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function freq(name: string): number {
  const midi = 12 * (Number(name.slice(-1)) + 1) + NOTE_INDEX[name[0]];
  return 440 * 2 ** ((midi - 69) / 12);
}

const stepsOf = (track: Track) => track.melody.replace(/\|/g, ' ').split(/\s+/).filter(Boolean);

function note(ac: AudioContext, out: AudioNode, f: number, start: number, length: number, wave: OscillatorType, volume: number, attack: number) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(f, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

type SynthVoice = { kind: 'synth'; master: GainNode; timer: number; kick: () => void };
type LoopVoice = { kind: 'loop'; master: GainNode; source: AudioBufferSourceNode };
type Voice = SynthVoice | LoopVoice;

let playing: { track: TrackId; voice: Voice; ac: AudioContext } | null = null;
const buffers = new Map<TrackId, AudioBuffer>();
const loading = new Map<TrackId, Promise<AudioBuffer | null>>();

function ramp(gain: AudioParam, ac: AudioContext, from: number, to: number, seconds: number) {
  gain.cancelScheduledValues(ac.currentTime);
  gain.setValueAtTime(Math.max(from, 0.0001), ac.currentTime);
  gain.exponentialRampToValueAtTime(Math.max(to, 0.0001), ac.currentTime + Math.max(seconds, 0.05));
}

function fadeOut(voice: Voice, fade: number) {
  if (voice.kind === 'synth') window.clearInterval(voice.timer);
  const ac = existingAudio();
  if (!ac) {
    if (voice.kind === 'loop') {
      try { voice.source.stop(); } catch { /* 이미 멈춤 */ }
    }
    try { voice.master.disconnect(); } catch { /* 이미 끊김 */ }
    return;
  }
  ramp(voice.master.gain, ac, voice.master.gain.value, 0.0001, fade);
  window.setTimeout(() => {
    if (voice.kind === 'loop') {
      try { voice.source.stop(); } catch { /* 이미 멈춤 */ }
    }
    try { voice.master.disconnect(); } catch { /* 이미 끊김 */ }
  }, (Math.max(fade, 0.05) + 0.2) * 1000);
}

function startLoop(ac: AudioContext, buf: AudioBuffer, fadeIn: number): Voice {
  const master = ac.createGain();
  master.gain.value = 0.0001;
  master.connect(ac.destination);
  ramp(master.gain, ac, 0.0001, MUSIC_GAIN, fadeIn);
  const source = ac.createBufferSource();
  source.buffer = buf;
  source.loop = true;
  source.connect(master);
  source.start();
  return { kind: 'loop', master, source };
}

function startSynth(ac: AudioContext, track: TrackId): SynthVoice {
  const master = ac.createGain();
  master.gain.value = 0.0001;
  master.connect(ac.destination);
  ramp(master.gain, ac, 0.0001, SYNTH_VOLUME, 1.5);
  const spec = TRACKS[track];
  const seq = stepsOf(spec);
  const eighth = 60 / spec.bpm / 2;
  let step = 0;
  let nextTime = ac.currentTime + 0.1;
  const tick = () => {
    if (!playing || playing.track !== track || playing.voice.kind !== 'synth' || playing.voice.master !== master) return;
    while (nextTime < ac.currentTime + 0.3) {
      const i = step % seq.length;
      if (i % 8 === 0) {
        const bar = spec.chords[(i / 8) % spec.chords.length];
        for (const n of bar) note(ac, master, freq(n), nextTime, eighth * 8, 'sine', 0.18, 0.4);
      }
      const name = seq[i];
      if (name !== '-') {
        let len = 1;
        while (len < 4 && seq[(i + len) % seq.length] === '-') len++;
        note(ac, master, freq(name), nextTime, eighth * len * 0.95, spec.wave, 0.5, 0.03);
      }
      nextTime += eighth;
      step++;
    }
  };
  const timer = window.setInterval(tick, 100);
  return { kind: 'synth', master, timer, kick: tick };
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
      buffers.set(track, buf);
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

// 곡 시작. 같은 곡이 이미 나오면 그대로 둔다. 다른 곡이면 이전 곡을 줄이며 넘긴다.
export function playMusic(track: TrackId) {
  const ac = audio();
  if (!ac) return;
  // 오디오를 새로 만들었으면 (sound.ts markAudioStale) 같은 곡이라도 새 오디오에서 다시 튼다
  if (playing?.track === track && playing.ac === ac) return;
  if (playing && playing.ac === ac) fadeOut(playing.voice, 0.4);
  else if (playing && playing.voice.kind === 'synth') window.clearInterval(playing.voice.timer);
  const cached = buffers.get(track);
  if (cached) {
    try {
      playing = { track, voice: startLoop(ac, cached, 1.5), ac };
      return;
    } catch {
      /* 루프를 못 틀면 코드 연주로 */
    }
  }
  const voice = startSynth(ac, track);
  playing = { track, voice, ac };
  voice.kick();
  void loadLoop(track).then((buf) => {
    if (!buf || playing?.track !== track || playing.voice.kind !== 'synth') return;
    const live = existingAudio();
    if (!live || live !== playing.ac) return;
    try {
      const loop = startLoop(live, buf, 0.8);
      fadeOut(playing.voice, 0.8);
      playing = { track, voice: loop, ac: live };
    } catch {
      /* 녹음을 못 틀면 코드 연주를 유지한다 */
    }
  });
}

// 곡 멈춤 (fade 초 동안 줄였다가 끊는다). 오디오를 새로 만들지 않는다.
export function stopMusic(fade = 0.6) {
  if (!playing) return;
  const voice = playing.voice;
  playing = null;
  fadeOut(voice, fade);
}
