import { describe, expect, it } from 'vitest';
import { boardScale, isTight, pieceCount, scaleCap, shrinkToFit, widenToFit } from './playScale';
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
  it('들어가면 그대로, 넘치면 딱 맞게, 너무 작아지지는 않게', () => {
    expect(shrinkToFit(200, 200)).toBe(1);
    expect(shrinkToFit(0, 200)).toBe(1);
    expect(shrinkToFit(250, 200)).toBe(0.8);
    expect(300 * shrinkToFit(300, 200)).toBeLessThanOrEqual(200);
    expect(shrinkToFit(1000, 200)).toBe(0.5);
    expect(shrinkToFit(300, 0)).toBe(1); // 아직 재지 못했을 때
  });
});

describe('물건이 아주 많은 장면은 펼쳐서 줄이기', () => {
  // 54px 물건 50개를 너비 343 / by 에 놓은 높이
  const fifty = (by: number) => Math.ceil(50 / Math.floor(343 / by / 54)) * 54;
  it('그냥 줄일 때보다 크게, 놀이판 안에 들어온다', () => {
    const by = widenToFit(fifty, 214);
    expect(fifty(by) * by).toBeLessThanOrEqual(215);
    expect(by).toBeGreaterThan(shrinkToFit(fifty(1), 214));
    expect(36 * by).toBeGreaterThanOrEqual(20); // 짚어 셀 수 있는 그림 크기
  });
  it('펼쳐도 낮아지지 않으면 가장 작은 배율에서 멈춘다', () => {
    expect(widenToFit(() => 1000, 200)).toBe(0.5);
  });
});
