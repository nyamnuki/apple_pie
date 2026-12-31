import type { Page } from '@playwright/test';

// 마구 눌러 볼 화면들. 아이폰 쪽(WebKit)은 첫째만 제 크기(390×664)로 본다.
//  - 낮은 세로: 주소창이 있는 아이폰 SE, 옆으로: 옆으로 돌린 아이폰 SE, 영어: 글이 더 길다, 큰 글씨: 설정의 '아주 큰 글씨'를 보통 아이폰과 가장 작은 아이폰(SE)에서. 조금 큰 글씨를 옆으로 볼 때는 보통 글씨와 크기가 같아서(index.css) 따로 보지 않는다
export const WAYS = [
  { name: '', locale: 'ko', text: 'normal', size: { width: 375, height: 553 } },
  { name: ' (옆으로)', locale: 'ko', text: 'normal', size: { width: 667, height: 331 } },
  { name: ' (영어)', locale: 'en', text: 'normal', size: { width: 375, height: 553 } },
  { name: ' (큰 글씨)', locale: 'ko', text: 'xlarge', size: { width: 390, height: 664 } },
  { name: ' (큰 글씨 SE)', locale: 'ko', text: 'xlarge', size: { width: 375, height: 553 } },
  { name: ' (조금 큰 글씨)', locale: 'ko', text: 'large', size: { width: 390, height: 664 } },
  { name: ' (조금 큰 글씨 SE)', locale: 'ko', text: 'large', size: { width: 375, height: 553 } },
  { name: ' (큰 글씨 옆으로)', locale: 'ko', text: 'xlarge', size: { width: 667, height: 331 } },
] as const;

// 보이는 단추를 마구 누른다. 늘 같은 순서로 (실패하면 다시 해 볼 수 있게).
// field: 놀이판. 주면, 놀이판이 있는 화면마다 단추가 화면 밖으로 나가거나 작아지지 않는지도 본다 (tight).
// outside: 놀이판 안의 단추는 보지 않는다 (수업의 놀이판은 안에서 따로 밀어 볼 수 있다)
// stop: 이 이름의 단추가 나오면 거기까지
// stuck: STUCK_MS 동안 누를 단추가 하나도 나오지 않았는지 (시범을 보는 동안에는 잠깐 없을 수 있다)
export const STUCK_MS = 25_000;
export const mash = (page: Page, opts: { presses: number; ms: number; leave: string[]; field?: string; outside?: boolean; stop?: string }) =>
  page.evaluate(
    async ({ presses, ms, leave, field, outside, stop, stuckMs }) => {
      let s = 20261225;
      const rand = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
      const wait = (t: number) => new Promise((r) => setTimeout(r, t));
      const open = () =>
        [...document.querySelectorAll<HTMLButtonElement>('main button:not([disabled])')].filter((b) => {
          const name = b.getAttribute('aria-label') || b.innerText.trim();
          return b.getClientRects().length > 0 && !leave.includes(name) && (b.matches('[data-read-aloud]') || !b.closest('header, [data-trail]')); // 소리 단추는 머리말에 있어도 놀이의 단추
        });
      // 화면에 맞지 않는 단추들. 자리를 잡는 중일 수 있어서 조금 뒤에도 그대로인 것만 센다
      const look = () => {
        const found: string[] = [];
        if (!field || !document.querySelector(`${field}, [data-bonus-end]`)) return found; // 보너스 놀이는 다 끝난 화면도
        for (const b of document.querySelectorAll<HTMLElement>('main button')) {
          const r = b.getBoundingClientRect();
          if (!r.width || (outside && b.closest(field))) continue;
          const name = (b.getAttribute('aria-label') || b.innerText).trim().slice(0, 16);
          if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1 || r.left < -1) found.push(`화면 밖: ${name} ${Math.round(r.right)}/${innerWidth} ${Math.round(r.bottom)}/${innerHeight}`);
          if (b.scrollWidth > b.clientWidth + 1) found.push(`글자 잘림: ${name} ${b.scrollWidth}/${b.clientWidth}`);
          if (r.width < 47.5 || r.height < 47.5) found.push(`작은 단추: ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return found;
      };
      const tight = new Set<string>();
      const check = async () => {
        if (tight.size >= 8 || look().length === 0) return;
        await wait(400);
        const text = document.querySelector('main [aria-live], main [role="status"]')?.textContent?.trim().slice(0, 60) ?? '';
        for (const x of look()) tight.add(`${x} (${text})`);
      };
      const end = performance.now() + ms;
      let n = 0;
      let last = performance.now(); // 마지막으로 누를 것이 있던 때
      while (n < presses && (performance.now() < end || performance.now() - last > 1000)) {
        const list = open();
        if (list.length === 0) {
          if (performance.now() - last > stuckMs) return { presses: n, stuck: true, tight: [...tight] };
          await wait(50);
          continue;
        }
        last = performance.now();
        if (stop && list.some((b) => b.innerText.trim() === stop)) break;
        list[Math.floor(rand() * list.length)].click();
        n += 1;
        await wait(25);
        await check();
      }
      return { presses: n, stuck: false, tight: [...tight] };
    },
    { ...opts, stuckMs: STUCK_MS },
  );
