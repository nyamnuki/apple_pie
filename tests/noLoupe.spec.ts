import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';

// 톡 누르고 곧바로 길게 누를 때 아이폰·아이패드가 띄우는 돋보기를 막는지 (src/app/noLoupe.ts, 2026-12-30)
// 검사용 브라우저에는 그 돋보기가 없다. 그래서 돋보기를 부르는 둘째 누르기가 막히는지와,
// 막은 누르기도 하나도 빠지거나 두 번 되지 않는지를 본다.

async function openCompare(page: Page, context: BrowserContext, ios = true) {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'ko' });
  await context.addInitScript((on) => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    // 아이폰·아이패드에만 있는 CSS (검사용 브라우저의 답을 바꾼다)
    const real = CSS.supports.bind(CSS) as (...a: string[]) => boolean;
    CSS.supports = ((...a: string[]) => (a[0] === '-webkit-touch-callout' ? on : real(...a))) as typeof CSS.supports;
  }, ios);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기', exact: true }).click();
  await goToRegion(page, /^도토리 마을/);
  await page.getByRole('button', { name: /어느 쪽이 더 많을까\?/ }).first().click();
  await page.getByRole('button', { name: '다음', exact: true }).click();
  await expect(page.getByRole('button', { name: '짝 짓기' }).first()).toBeVisible();
}

const pairs = (page: Page) => page.locator('[data-play-board] .bg-apricot\\/60');

type Step = { type: 'touchstart' | 'touchend' | 'touchcancel'; dx?: number; dy?: number };
// 한 물건 위에서 이어지는 손가락 움직임. touchstart 마다 막혔는지, 끝나고 click 이 몇 번 갔는지
const fingers = (page: Page, selector: string, nth: number, steps: Step[]) =>
  page.evaluate(
    async ({ selector, nth, steps }) => {
      let [x, y] = [0, 0];
      let clicks = 0;
      const count = () => void clicks++;
      window.addEventListener('click', count, true);
      const stopped: boolean[] = [];
      const pressed: boolean[] = [];
      let at: Element = document.body;
      for (const s of steps) {
        if (s.type === 'touchstart') {
          // 누르면 물건이 자리를 옮기므로 누를 때마다 다시 찾는다
          const r = document.querySelectorAll(selector)[nth].getBoundingClientRect();
          [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
          at = document.elementFromPoint(x, y)!;
        }
        const point = { identifier: 1, clientX: x + (s.dx ?? 0), clientY: y + (s.dy ?? 0) };
        const e = Object.assign(new Event(s.type, { bubbles: true, cancelable: true }), { changedTouches: [point], touches: s.type === 'touchstart' ? [point] : [] });
        at.dispatchEvent(e);
        if (s.type === 'touchstart') {
          stopped.push(e.defaultPrevented);
          const button = at.closest('button');
          pressed.push(!!button && getComputedStyle(button).filter === 'brightness(0.88)');
        }
        await new Promise((done) => setTimeout(done)); // 화면이 따라 바뀔 틈
      }
      window.removeEventListener('click', count, true);
      return { stopped, pressed, clicks, left: document.querySelectorAll('[data-pressed]').length };
    },
    { selector, nth, steps },
  );

const TAP: Step[] = [{ type: 'touchstart' }, { type: 'touchend' }];
const rest = (page: Page) => page.waitForTimeout(500);

test('짝짓기가 끝난 그림: 톡 누르고 길게 눌러도 돋보기를 부르지 않는다', async ({ page, context }) => {
  await openCompare(page, context);
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: '짝 짓기' }).first().click();
  await expect(pairs(page)).toHaveCount(7);
  await expect(page.getByText('남았어요', { exact: true })).toBeVisible();
  // 짝 칸마다 도토리 하나, 나뭇잎 하나뿐이다
  for (let i = 0; i < 7; i++) await expect(pairs(page).nth(i).locator('[data-token]')).toHaveCount(2);
  const leaf = '[data-play-board] .bg-apricot\\/60 [data-token]:last-child';
  await pairs(page).nth(2).scrollIntoViewIfNeeded();
  await rest(page);
  // 톡, 그리고 길게: 둘째만 막는다
  expect((await fingers(page, leaf, 2, [...TAP, { type: 'touchstart' }])).stopped).toEqual([false, true]);
  // 한 번만 누르거나 화면을 민 뒤에는 막지 않는다 (밀어서 보기는 그대로)
  await rest(page);
  expect((await fingers(page, leaf, 2, [{ type: 'touchstart' }, { type: 'touchend', dy: -80 }, { type: 'touchstart' }, { type: 'touchend', dy: -80 }])).stopped).toEqual([false, false]);
});

test('막은 누르기도 단추는 한 번씩 눌리고, 눌린 모양이 보인다', async ({ page, context }) => {
  await openCompare(page, context);
  const token = '[data-play-board] button[data-token]';
  await rest(page);
  // 첫 톡의 click 은 브라우저가 만든다 (여기서는 흉내라 없다). 막은 둘째·셋째는 앱이 한 번씩 보낸다
  expect(await fingers(page, token, 0, [...TAP, ...TAP, ...TAP])).toEqual({ stopped: [false, true, true], pressed: [false, true, true], clicks: 2, left: 0 });
  await expect(pairs(page)).toHaveCount(2);
  // 단추 밖에서 떼거나 끊기면 눌리지 않는다
  await rest(page);
  expect(await fingers(page, token, 0, [...TAP, { type: 'touchstart' }, { type: 'touchend', dx: -200 }])).toMatchObject({ stopped: [false, true], clicks: 0, left: 0 });
  await rest(page);
  expect(await fingers(page, token, 0, [...TAP, { type: 'touchstart' }, { type: 'touchcancel' }])).toMatchObject({ stopped: [false, true], clicks: 0, left: 0 });
  await expect(pairs(page)).toHaveCount(2);
  // 어른용 글과 입력 칸은 사파리가 하던 대로
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:999;background:white';
    box.innerHTML = '<p class="selectable" data-t>복사할 글</p><input data-t>';
    document.body.append(box);
  });
  for (const n of [0, 1]) {
    await rest(page);
    expect((await fingers(page, '[data-t]', n, [...TAP, ...TAP])).stopped).toEqual([false, false]);
  }
});

test('진짜 손가락으로 빠르게 일곱 번: 짝이 꼭 일곱', async ({ page, context }) => {
  await openCompare(page, context);
  await page.evaluate(() => {
    const seen = { stopped: 0 };
    (window as unknown as { __seen: typeof seen }).__seen = seen;
    window.addEventListener('touchstart', (e) => void (e.defaultPrevented && seen.stopped++));
  });
  for (let i = 1; i <= 7; i++) {
    const box = (await page.locator('[data-play-board] button[data-token]').first().boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(pairs(page)).toHaveCount(i);
  }
  await expect(page.getByText('남았어요', { exact: true })).toBeVisible();
  console.log('[돋보기] 막은 누르기', await page.evaluate(() => (window as unknown as { __seen: { stopped: number } }).__seen.stopped));
});

test('돋보기가 없는 기기에서는 아무것도 막지 않는다', async ({ page, context }) => {
  await openCompare(page, context, false);
  await rest(page);
  expect(await fingers(page, '[data-play-board] button[data-token]', 0, [...TAP, ...TAP])).toMatchObject({ stopped: [false, false], clicks: 0 });
});
