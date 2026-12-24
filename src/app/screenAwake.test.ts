import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AWAKE_MS, createAwake } from './screenAwake';

describe('노는 동안 화면 켜 두기', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = (answer: 'ok' | 'no' = 'ok') => {
    const state = { hidden: false, asked: 0, released: 0, onRelease: () => {} };
    const awake = createAwake({
      hidden: () => state.hidden,
      request: () => {
        state.asked++;
        if (answer === 'no') return Promise.reject(new Error('low battery'));
        return Promise.resolve({
          release: () => {
            state.released++;
            return Promise.resolve();
          },
          addEventListener: (_: 'release', fn: () => void) => void (state.onRelease = fn),
        });
      },
    });
    return { state, awake };
  };
  const settle = () => vi.advanceTimersByTimeAsync(0);

  it('누르면 한 번만 부탁하고, 3분 동안 안 누르면 놓아 준다', async () => {
    const { state, awake } = setup();
    awake.touched();
    awake.touched();
    await settle();
    await vi.advanceTimersByTimeAsync(AWAKE_MS - 1000);
    awake.touched(); // 다시 누르면 처음부터 3분
    expect(state.asked).toBe(1);
    await vi.advanceTimersByTimeAsync(AWAKE_MS - 1000);
    expect(state.released).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(state.released).toBe(1);
    awake.touched();
    await settle();
    expect(state.asked).toBe(2);
  });

  it('앱을 내리면 놓고, 브라우저가 먼저 놓았으면 다음에 누를 때 다시 부탁한다', async () => {
    const { state, awake } = setup();
    awake.touched();
    awake.drop(); // 허락이 오기 전에 내렸다
    await settle();
    expect(state.released).toBe(1);
    state.hidden = true;
    awake.touched();
    expect(state.asked).toBe(1);
    state.hidden = false;
    awake.touched();
    await settle();
    state.onRelease();
    awake.touched();
    await settle();
    expect(state.asked).toBe(3);
  });

  it('거절되면 조용히 넘어가고, 다음에 누를 때 다시 부탁한다', async () => {
    const { state, awake } = setup('no');
    awake.touched();
    await settle();
    awake.touched();
    await settle();
    expect(state.asked).toBe(2);
  });
});
