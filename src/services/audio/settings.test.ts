import { describe, expect, it } from 'vitest';
import { parseSettings } from './settings';

describe('설정 저장 옮기기', () => {
  it('예전 큰 글씨 켬은 조금 크게로, 없음은 보통', () => {
    expect(parseSettings({ bigText: true }).textSize).toBe('large');
    expect(parseSettings({ bigText: false }).textSize).toBe('normal');
    expect(parseSettings({}).textSize).toBe('normal');
  });

  it('새 글씨 크기가 있으면 예전 큰 글씨보다 그 값을 쓴다', () => {
    expect(parseSettings({ bigText: true, textSize: 'xlarge' }).textSize).toBe('xlarge');
    expect(parseSettings({ textSize: 'normal' }).textSize).toBe('normal');
  });

  it('움직임 줄이기·왼손 모드가 없던 저장은 꺼짐', () => {
    const s = parseSettings({ sound: false, bigText: true });
    expect(s.reduceMotion).toBe(false);
    expect(s.leftHand).toBe(false);
    expect(s.sound).toBe(false);
    expect(s.textSize).toBe('large');
  });

  it('망가진 값은 처음 값으로', () => {
    expect(parseSettings(null).breakMinutes).toBe(20);
    expect(parseSettings({ textSize: 'huge', reduceMotion: 'yes' }).textSize).toBe('normal');
    expect(parseSettings({ textSize: 'huge', reduceMotion: 'yes' }).reduceMotion).toBe(false);
  });
});
