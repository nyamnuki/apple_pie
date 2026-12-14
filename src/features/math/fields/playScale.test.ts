import { describe, expect, it } from 'vitest';
import { boardScale, pieceCount, scaleCap } from './playScale';
import type { MathScene } from '../../../types/math';

describe('놀이판에 맞춘 물건 크기', () => {
  it('휴대폰은 지금 크기, 태블릿은 최대 2배', () => {
    expect(boardScale(340, 520, 8)).toBe(1);
    expect(boardScale(780, 900, 8)).toBe(2);
    expect(boardScale(500, 640, 8)).toBe(1.39);
  });

  it('가로 화면처럼 높이가 짧으면 키우지 않는다', () => {
    expect(boardScale(800, 280, 6)).toBe(1);
  });

  it('물건이 많으면 배율을 낮춘다', () => {
    expect(scaleCap(10)).toBe(2);
    expect(scaleCap(16)).toBe(1.35);
    expect(scaleCap(24)).toBe(1);
    expect(boardScale(780, 900, 18)).toBe(1.35);
    expect(boardScale(780, 900, 30)).toBe(1);
  });

  it('세기 장면의 물건 수를 센다', () => {
    const scene: MathScene = { kind: 'add', item: 'frog', start: 8, add: 7 };
    expect(pieceCount(scene)).toBe(15);
  });
});
