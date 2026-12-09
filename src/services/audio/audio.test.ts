import { describe, expect, it } from 'vitest';
import { FALLBACK_VOLUME, SAMPLE_DEBOUNCE_MS, SAMPLE_GAIN, SAMPLE_MAX_COPIES, sampleAllowed } from './sound';
import { MUSIC_GAIN, trackFor } from './music';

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
    expect(trackFor('ledger', null)).toBe('room');

    expect(trackFor('math', 'moonlightForest')).toBe('night');
    expect(trackFor('lesson', 'moonlightForest')).toBe('night');
    expect(trackFor('math', 'crystalCave')).toBe('cave');
    expect(trackFor('lesson', 'crystalCave')).toBe('cave');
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
