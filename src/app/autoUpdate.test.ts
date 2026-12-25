import { describe, expect, it, vi } from 'vitest';
import { CHECK_MS, createAutoUpdate } from './autoUpdate';
import type { Screen } from './screens';

const setup = (first: Screen, old = true) => {
  const s = { now: 0, hidden: false };
  const ask = vi.fn();
  const reload = vi.fn();
  const u = createAutoUpdate({ now: () => s.now, hidden: () => s.hidden, ask, outdated: async () => old, reload }, first);
  const leave = () => ((s.hidden = true), u.visibility());
  const back = () => ((s.hidden = false), u.visibility());
  return { s, u, ask, reload, leave, back };
};

describe('켜 둔 앱을 새 버전으로 바꾸기', () => {
  it('오랜만에 돌아왔을 때만 새 버전이 있는지 묻는다', () => {
    const { s, ask, leave, back } = setup('room');
    leave();
    s.now = CHECK_MS - 1;
    back();
    expect(ask).not.toHaveBeenCalled();
    leave();
    s.now = CHECK_MS;
    back();
    leave();
    back();
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('타이틀에서는 바로 다시 열고, 같은 버전이면 아무것도 하지 않는다', async () => {
    const a = setup('title');
    await a.u.taken();
    expect(a.reload).toHaveBeenCalledTimes(1);
    const b = setup('title', false);
    await b.u.taken();
    b.leave();
    b.back();
    expect(b.reload).not.toHaveBeenCalled();
  });

  it('놀이 중에는 다시 열지 않고 기다렸다가, 타이틀로 나오면 다시 연다', async () => {
    const { u, reload, leave, back } = setup('lesson');
    await u.taken();
    leave();
    back();
    u.moved('math');
    u.moved('map');
    u.moved('room');
    expect(reload).not.toHaveBeenCalled(); // 만지고 있는 동안에는 방에서도 그대로
    u.moved('title');
    u.moved('title');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('방에서는 막 돌아와 아직 누르지 않았을 때만 다시 연다', async () => {
    const a = setup('room');
    a.leave();
    a.back();
    a.u.touched();
    await a.u.taken();
    expect(a.reload).not.toHaveBeenCalled();
    a.leave();
    expect(a.reload).not.toHaveBeenCalled();
    a.back();
    expect(a.reload).toHaveBeenCalledTimes(1);
  });
});
