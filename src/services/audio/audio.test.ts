import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_VOLUME, SAMPLE_DEBOUNCE_MS, SAMPLE_GAIN, SAMPLE_MAX_COPIES, sampleAllowed } from './sound';
import { bonusesIn, regionOfBonus } from '../../features/bonus/bonus';
import { KEEP_BUFFERS, LOOP_FROM, LOOP_SECONDS, MUSIC_GAIN, RETRY_MS, trackFor } from './music';

describe('배경 음악 곡 고르기', () => {
  it('마을·바깥은 village, 내 방·안은 room, 달빛 숲과 수정 동굴은 따로', () => {
    expect(trackFor('title', null)).toBe('village');
    expect(trackFor('map', null)).toBe('village');
    expect(trackFor('daily', null)).toBe('village');
    expect(trackFor('math', 'acornVillage')).toBe('village');
    expect(trackFor('lesson', 'sunnyMeadow')).toBe('village');
    expect(trackFor('lesson', 'windyHill')).toBe('village');
    expect(trackFor('lesson', 'rainbowLake')).toBe('village');
    expect(trackFor('lesson', 'appleOrchard')).toBe('village');

    expect(trackFor('room', null)).toBe('room');
    expect(trackFor('decorate', null)).toBe('room');
    expect(trackFor('workshop', null)).toBe('room');
    expect(trackFor('inventory', null)).toBe('room');
    expect(trackFor('stickers', null)).toBe('room');

    expect(trackFor('math', 'moonlightForest')).toBe('night');
    expect(trackFor('lesson', 'moonlightForest')).toBe('night');
    expect(trackFor('math', 'crystalCave')).toBe('cave');
    expect(trackFor('lesson', 'crystalCave')).toBe('cave');
  });

  it('보너스 놀이에서도 그 마을의 곡이 이어진다', () => {
    for (const region of ['moonlightForest', 'crystalCave', 'windyHill'] as const)
      for (const { screen } of bonusesIn(region)) {
        expect(regionOfBonus(screen), screen).toBe(region);
        expect(trackFor(screen, regionOfBonus(screen)), screen).toBe(region === 'moonlightForest' ? 'night' : region === 'crystalCave' ? 'cave' : 'village');
      }
    expect(regionOfBonus('room')).toBeNull();
  });

  it('설정과 어른 화면은 곡을 바꾸지 않는다', () => {
    expect(trackFor('settings', null)).toBeNull();
    expect(trackFor('parentGate', null)).toBeNull();
    expect(trackFor('parent', 'moonlightForest')).toBeNull();
  });

  it('녹음(-20 LUFS)을 목소리(-16.6 LUFS)보다 18–20 dB 작게 튼다', () => {
    const underVoice = -16.6 - (-20 + 20 * Math.log10(MUSIC_GAIN));
    expect(underVoice).toBeGreaterThanOrEqual(18);
    expect(underVoice).toBeLessThanOrEqual(20);
  });
});

// 화면 없이 돌리는 가짜 오디오: 튼 것(루프)과 코드로 만든 음의 수를 센다
describe('배경 음악 틀기', () => {
  let osc = 0;
  let decoded = 0;
  let ok = true;
  let hold: (() => void)[] | null = null; // 받는 중에 멈춰 두기
  const loops: { loopStart: number; loopEnd: number; stopped: boolean; at: number }[] = [];
  const param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ gain: param(), connect: (to: unknown) => to, disconnect() {} });
  class FakeAudio {
    state = 'running';
    currentTime = 0;
    destination = {};
    createGain = node;
    createOscillator() {
      osc++;
      return { ...node(), frequency: param(), type: 'sine', start() {}, stop() {} };
    }
    createBufferSource() {
      const src = {
        ...node(), buffer: null, loop: false, loopStart: 0, loopEnd: 0, stopped: false, at: 0,
        start(_when = 0, at = 0) {
          src.at = at;
          if (src.loop) loops.push(src);
        },
        stop() { src.stopped = true; },
      };
      return src;
    }
    decodeAudioData(_: ArrayBuffer, done: (b: unknown) => void) {
      decoded++;
      done({});
    }
    close = () => Promise.resolve();
    resume = () => Promise.resolve();
  }
  let m: typeof import('./music');
  // 곡 파일의 주소는 동적 import 라 진짜 시간이 조금 걸린다: 가짜 시계와 진짜 차례를 번갈아 돌린다
  const settle = async () => {
    for (let i = 0; i < 20; i++) {
      await vi.advanceTimersByTimeAsync(1);
      await new Promise((go) => setImmediate(go));
    }
  };

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    osc = 0;
    ok = true;
    hold = null;
    loops.length = 0;
    vi.stubGlobal('window', { AudioContext: FakeAudio, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) });
    vi.stubGlobal('fetch', async (url: string) => {
      const music = /(day_a|day_b|night|cave)/.test(url);
      if (music && hold) await new Promise<void>((go) => hold!.push(go));
      return { ok: music ? ok : false, arrayBuffer: async () => new ArrayBuffer(8) };
    });
    await Promise.all([import('../../assets/music/day_a.mp3'), import('../../assets/music/night.mp3'), import('../../assets/music/cave.mp3')]);
    m = await import('./music');
    decoded = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('받는 동안 조용하고, 받으면 되풀이할 자리를 정해 튼다', async () => {
    hold = [];
    m.playMusic('village');
    await settle();
    expect(loops).toHaveLength(0);
    expect(osc).toBe(0);
    hold.forEach((go) => go());
    await settle();
    expect(loops).toHaveLength(1);
    expect(loops[0]).toMatchObject({ loopStart: LOOP_FROM, loopEnd: LOOP_FROM + LOOP_SECONDS.village, at: LOOP_FROM });
    m.playMusic('village');
    await settle();
    expect(loops).toHaveLength(1); // 같은 곡은 다시 시작하지 않는다
    expect(osc).toBe(0);
  });

  it('받는 사이에 끄거나 곡이 바뀌면 옛 곡은 나지 않는다', async () => {
    hold = [];
    m.playMusic('village');
    m.playMusic('night');
    await settle();
    hold.forEach((go) => go());
    await settle();
    expect(loops.map((l) => l.loopEnd)).toEqual([LOOP_FROM + LOOP_SECONDS.night]);
    hold = [];
    m.playMusic('cave');
    await settle();
    m.stopMusic();
    hold.forEach((go) => go());
    await vi.advanceTimersByTimeAsync(RETRY_MS * 2);
    await settle();
    expect(loops).toHaveLength(1);
    expect(loops[0].stopped).toBe(true);
  });

  it('못 받으면 조용히 있다가 조금 뒤 다시 받아 튼다', async () => {
    ok = false;
    m.playMusic('village');
    await settle();
    expect(loops).toHaveLength(0);
    expect(osc).toBe(0);
    ok = true;
    await vi.advanceTimersByTimeAsync(RETRY_MS + 100);
    await settle();
    expect(loops).toHaveLength(1);
  });

  it('풀어 둔 곡은 최근 두 곡만 기억한다', async () => {
    expect(KEEP_BUFFERS).toBe(2);
    for (const t of ['village', 'night', 'village', 'cave'] as const) {
      m.playMusic(t);
      await settle();
    }
    expect(decoded).toBe(3); // village 는 두 번째에 다시 풀지 않는다
    m.playMusic('village'); // cave 다음에도 남아 있다
    await settle();
    expect(decoded).toBe(3);
    m.playMusic('night'); // 가장 오래된 night 은 버렸으므로 다시 푼다
    await settle();
    expect(decoded).toBe(4);
  });

  it('파일은 한 바퀴보다 길고, 처음 받는 부담이 크지 않다', () => {
    for (const [track, file] of Object.entries({ village: 'day_a', room: 'day_b', night: 'night', cave: 'cave' })) {
      const bytes = readFileSync(`src/assets/music/${file}.mp3`).length;
      expect(bytes).toBeLessThan(600 * 1024);
      const seconds = (bytes * 8) / 64_000; // 64kbps 고정
      expect(seconds).toBeGreaterThan(LOOP_SECONDS[track as keyof typeof LOOP_SECONDS] + 2 * LOOP_FROM);
    }
  });
});

describe('효과음 크기와 연타', () => {
  it('소리마다 크기가 있고 1을 넘지 않는다', () => {
    expect(SAMPLE_GAIN).toEqual({
      correct: 0.45,
      reward: 0.45,
      unlock: 0.45,
      place: 0.45,
      craft: 0.5,
      tryAgain: 0.45,
      nope: 0.45,
    });
    expect(Math.max(...Object.values(SAMPLE_GAIN))).toBeLessThanOrEqual(1);
  });

  it('같은 소리는 60ms 안이면 무시하고, 동시에 3개까지만', () => {
    expect(SAMPLE_DEBOUNCE_MS).toBe(60);
    expect(SAMPLE_MAX_COPIES).toBe(3);
    expect(sampleAllowed(0, 59, 0)).toBe(false);
    expect(sampleAllowed(0, 60, 0)).toBe(true);
    expect(sampleAllowed(0, 1000, 2)).toBe(true);
    expect(sampleAllowed(0, 1000, 3)).toBe(false);
  });

  it('코드 소리는 맞춰 둔 녹음처럼 서로 비슷하고 0.3을 넘지 않는다', () => {
    const levels = Object.values(FALLBACK_VOLUME);
    expect(Math.max(...levels)).toBeLessThanOrEqual(0.3);
    expect(Math.min(...levels)).toBeGreaterThanOrEqual(0.07);
    expect(FALLBACK_VOLUME.unlock).toBe(FALLBACK_VOLUME.correct);
    expect(FALLBACK_VOLUME.place).toBeGreaterThanOrEqual(FALLBACK_VOLUME.nope);
  });
});
