import type { Page } from '@playwright/test';

// 보이는 단추를 마구 누른다. 늘 같은 순서로 (실패하면 다시 해 볼 수 있게).
// stuck: STUCK_MS 동안 누를 단추가 하나도 나오지 않았는지 (시범을 보는 동안에는 잠깐 없을 수 있다)
export const STUCK_MS = 25_000;
export const mash = (page: Page, opts: { presses: number; ms: number; leave: string[] }) =>
  page.evaluate(
    async ({ presses, ms, leave, stuckMs }) => {
      let s = 20261225;
      const rand = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
      const wait = (t: number) => new Promise((r) => setTimeout(r, t));
      const open = () =>
        [...document.querySelectorAll<HTMLButtonElement>('main button:not([disabled])')].filter((b) => {
          const name = b.getAttribute('aria-label') || b.innerText.trim();
          return b.getClientRects().length > 0 && !leave.includes(name) && !b.closest('header, [data-trail]');
        });
      const end = performance.now() + ms;
      let n = 0;
      let last = performance.now(); // 마지막으로 누를 것이 있던 때
      while (n < presses && (performance.now() < end || performance.now() - last > 1000)) {
        const list = open();
        if (list.length === 0) {
          if (performance.now() - last > stuckMs) return { presses: n, stuck: true };
          await wait(50);
          continue;
        }
        last = performance.now();
        list[Math.floor(rand() * list.length)].click();
        n += 1;
        await wait(25);
      }
      return { presses: n, stuck: false };
    },
    { ...opts, stuckMs: STUCK_MS },
  );
