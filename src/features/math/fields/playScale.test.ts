import { describe, expect, it } from 'vitest';
import { boardScale, isTight, pieceCount, scaleCap, nextShrink, SMALLEST } from './playScale';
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

  it('낮고 좁은 놀이판만 조인다', () => {
    expect(isTight(314, 244)).toBe(true); // 아이폰 사파리 390×664
    expect(isTight(314, 420)).toBe(false); // 390×844
    expect(isTight(700, 280)).toBe(false); // 넓은 판은 옆으로 늘어놓는다
    expect(isTight(314, 0)).toBe(false);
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

describe('놀이판보다 긴 장면 줄이기', () => {
  // 장면을 by 로 그렸을 때의 높이 (heightAt)로, 맞을 때까지 되풀이
  const settle = (heightAt: (by: number) => number, room: number) => {
    let by = 1;
    for (let i = 0; i < 30; i++) {
      const next = nextShrink(by, heightAt(by), room);
      if (next === by) return by;
      expect(next).toBeLessThan(by);
      by = next;
    }
    throw new Error('멈추지 않음');
  };
  it('들어가면 그대로, 재지 못했으면 그대로', () => {
    expect(settle(() => 200, 200)).toBe(1);
    expect(settle(() => 300, 0)).toBe(1);
  });
  it('넓게 펼쳐지는 장면은 조금만, 그대로인 장면은 높이만큼 줄여서 맞춘다', () => {
    const wraps = settle((by) => 400 * by, 200);
    expect(400 * wraps * wraps).toBeLessThanOrEqual(201);
    expect(wraps).toBeGreaterThan(0.65);
    const rigid = settle(() => 300, 200);
    expect(300 * rigid).toBeLessThanOrEqual(201);
    expect(rigid).toBeGreaterThan(0.6);
  });
  it('너무 작아지지는 않는다', () => {
    expect(settle(() => 1000, 200)).toBe(SMALLEST);
  });
});
