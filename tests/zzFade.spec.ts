import { test, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { ko } from '../src/i18n/locales/ko';
test.use({ deviceScaleFactor: 2, viewport: { width: 390, height: 844 } });
const V = process.env.VARIANT ?? 'after';
const shot = async (page: Page, id: string) => console.log(`[[SNAP ${V}__${id} ${(await page.screenshot({ type: 'jpeg', quality: 75 })).toString('base64')}]]`);
async function open(page: Page, hold: boolean) {
  const save = makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: LESSONS.map((l) => l.id) });
  await seed(page.context(), { save, locale: 'ko' });
  await page.context().addInitScript(([s, h]) => {
    localStorage.setItem('mathTown.settings', JSON.stringify(s));
    if (h) document.addEventListener('DOMContentLoaded', () => { const e = document.createElement('style'); e.textContent = '.screen-veil{animation-play-state:paused!important}'; document.head.append(e); });
  }, [{ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false }, hold] as const);
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
}
const steps = (page: Page) => [
  ['room', () => page.getByRole('button', { name: ko.menu.start, exact: true }).click(), 'nav button'],
  ['map', () => page.getByRole('button', { name: ko.menu.play, exact: true }).click(), '[data-world]'],
  ['village', () => page.locator('[data-world]').getByRole('button', { name: new RegExp(`^${ko.regions.acornVillage}`) }).click(), '[data-hall]'],
  ['lesson', () => page.getByRole('button', { name: ko.lessons.counting1.title }).first().click(), '[data-stage-row]'],
  ['back', () => page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click(), '[data-hall], [role=dialog]'],
] as const;
test('장면', async ({ page }) => {
  await open(page, true);
  for (const [id, go, seen] of steps(page)) {
    await page.waitForTimeout(500);
    await shot(page, `${id}__0`);
    await go();
    await page.locator(seen).first().waitFor({ timeout: 20_000 });
    for (const t of [0, 40, 80, 120, 180]) {
      await page.evaluate((ms) => { for (const e of document.querySelectorAll('[data-screen-veil]')) for (const a of e.getAnimations()) a.currentTime = ms; }, t);
      await shot(page, `${id}__${t + 1}`);
      if (V === 'before') break;
    }
    await page.evaluate(() => { for (const e of document.querySelectorAll('[data-screen-veil]')) for (const a of e.getAnimations()) a.finish(); });
  }
});
// 느린 폰 흉내(4배, 6배 느리게): 누른 뒤 새 화면이 처음 그려질 때까지와, 그 뒤 0.4초 동안 가장 긴 멈춤
for (const slow of [1, 4, 6])
  test(`빠르기 ${slow}`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, false);
    const cdp = await page.context().newCDPSession(page);
    await page.waitForTimeout(3000);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    for (let round = 0; round < 3; round++) {
      for (const [id, , seen] of [['room', 0, 'nav button'], ['map', 0, '[data-world]'], ['room-back', 0, 'nav button'], ['title-back', 0, '']] as const) {
        const name = { room: ko.menu.start, map: ko.menu.play, 'room-back': ko.a11y.goBack, 'title-back': ko.a11y.goBack }[id];
        const r = await page.evaluate(async ({ name, seen, start }) => {
          const frame = () => new Promise<number>((res) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => res(performance.now()); c.port2.postMessage(0); }));
          const b = [...document.querySelectorAll<HTMLElement>('main button')].find((x) => (x.getAttribute('aria-label') || x.innerText.trim()) === name)!;
          const t0 = performance.now();
          b.click();
          const there = () => (seen ? document.querySelector(seen) : [...document.querySelectorAll('main button')].some((x) => (x as HTMLElement).innerText.trim() === start));
          while (!there()) await frame();
          const first = (await frame()) - t0;
          let last = performance.now(), worst = 0, n = 0;
          while (performance.now() - t0 - first < 400) { const now = await frame(); worst = Math.max(worst, now - last); last = now; n++; }
          return { first: Math.round(first), worst: Math.round(worst), frames: n };
        }, { name, seen, start: ko.menu.start });
        console.log(`[빠르기] ${JSON.stringify({ V, slow, round, id, ...r })}`);
        await page.waitForTimeout(700);
      }
    }
  });
