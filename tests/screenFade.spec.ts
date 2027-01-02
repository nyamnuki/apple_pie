import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { mash } from './mash';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 화면이 바뀔 때: 앞 화면의 바탕이 얇게 덮였다가 걷힌다 (src/components/screenFade.ts).
// 덮여 있는 동안에도 새 화면은 바로 눌리고, 문제만 넘어갈 때와 움직임 줄이기에서는 덮지 않는다.
type Veil = { inside: boolean; background: string; blocked: string[] };
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false };
const veil = (page: Page) => page.locator('[data-screen-veil]');

// 덮개가 생길 때마다 적는다. blocked: 그 순간 눌러도 닿지 않는 단추 (덮개가 가로막으면 여기에 모인다)
async function open(page: Page, { settings = {}, hold = false, locale = 'ko' as 'ko' | 'en' } = {}) {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale });
  await page.context().addInitScript(
    ([s, slow]) => {
      if (s) localStorage.setItem('mathTown.settings', JSON.stringify(s));
      const seen: Veil[] = [];
      (window as unknown as { __veils: Veil[] }).__veils = seen;
      document.addEventListener('DOMContentLoaded', () => {
        if (!slow) return;
        const style = document.createElement('style');
        style.id = 'hold';
        style.textContent = '.screen-veil { animation-duration: 60s !important; }';
        document.head.append(style);
      });
      new MutationObserver((list) => {
        for (const node of list.flatMap((m) => [...m.addedNodes])) {
          const el = node instanceof HTMLElement ? (node.matches('[data-screen-veil]') ? node : node.querySelector<HTMLElement>('[data-screen-veil]')) : null;
          if (!el) continue;
          const blocked = [...document.querySelectorAll<HTMLElement>('main button')].filter((b) => {
            const r = b.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el;
          });
          seen.push({ inside: el.dataset.screenVeil === 'inside', background: el.className, blocked: blocked.map((b) => b.innerText) });
        }
      }).observe(document, { subtree: true, childList: true });
    },
    [{ ...QUIET, ...settings }, hold] as const,
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const veils = (page: Page) => page.evaluate(() => (window as unknown as { __veils: Veil[] }).__veils.splice(0));

for (const [locale, textSize, width, height] of [['ko', 'normal', 390, 844], ['ko', 'xlarge', 320, 568], ['en', 'xlarge', 390, 664], ['en', 'normal', 667, 331]] as const)
test(`화면마다 한 번씩 덮였다가 걷히고, 덮인 동안에도 바로 눌린다 (${locale} ${textSize} ${width}x${height})`, async ({ page }) => {
  const w = locale === 'ko' ? ko : en;
  const back = () => page.getByRole('button', { name: w.a11y.goBack, exact: true }).click();
  await page.setViewportSize({ width, height });
  await open(page, { hold: true, locale, settings: { textSize } });
  expect(await veils(page)).toEqual([]); // 앱을 처음 열 때는 덮지 않는다
  const moved = async (from: string) => {
    await expect(veil(page)).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __veils: Veil[] }).__veils.length)).toBe(1);
    const [v] = await veils(page);
    expect(v.background).toContain(from); // 앞 화면의 바탕에서 시작한다
    expect(v.inside).toBe(false);
    expect(v.blocked).toEqual([]);
    // 자리를 차지하지 않는다
    expect(await veil(page).evaluate((el) => {
      const box = el.parentElement!;
      const size = () => [box.scrollWidth, box.scrollHeight, box.clientWidth];
      const on = size();
      (el as HTMLElement).style.display = 'none';
      const off = size();
      (el as HTMLElement).style.display = '';
      return JSON.stringify(on) === JSON.stringify(off);
    })).toBe(true);
  };
  // 덮개를 오래 잡아 둔 채로 계속 누른다: 모두 바로 눌린다
  await page.getByRole('button', { name: w.a11y.openSettings }).click();
  await moved('from-mist');
  await back();
  await moved('bg-cream');
  await page.getByRole('button', { name: w.menu.start, exact: true }).click();
  await moved('from-mist');
  await page.getByRole('button', { name: w.menu.play, exact: true }).click();
  await moved('from-apricot');
  await goToRegion(page, new RegExp(`^${w.regions.acornVillage}`));
  await moved('pixel-meadow');
  await page.getByRole('button', { name: w.lessons.counting1.title }).first().click();
  await moved('from-sky');
  await back();
  await page.evaluate(() => document.getElementById('hold')!.remove());
  await expect(veil(page)).toHaveCount(0);
});

test('놀이 안에서는 문제가 넘어갈 때는 그대로, 끝난 화면으로 갈 때만 머리말을 남기고 덮는다', async ({ page, context }) => {
  test.setTimeout(150_000);
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const game = GAMES.find((g) => g.id === 'frog')!;
  await openBonus(page, game, { reduceMotion: false });
  await expect(veil(page)).toHaveCount(0);
  await page.evaluate(() => {
    const seen: [string, boolean][] = [];
    (window as unknown as { __seen: typeof seen }).__seen = seen;
    new MutationObserver(() => {
      const el = document.querySelector<HTMLElement>('[data-screen-veil]');
      if (!el || el.dataset.noted) return;
      el.dataset.noted = '1';
      seen.push([el.dataset.screenVeil!, !!document.querySelector('[data-bonus-end]')]);
    }).observe(document, { subtree: true, childList: true });
  });
  await mash(page, { presses: 3000, ms: 90_000, leave: [ko.quick.back, ko.a11y.goBack, ko.a11y.hear, ko.a11y.readAloud], stop: ko.quick.again });
  await expect(page.locator('[data-bonus-end]')).toBeAttached();
  expect(await page.evaluate(() => (window as unknown as { __seen: unknown }).__seen)).toEqual([['inside', true]]);
  await expect(veil(page)).toHaveCount(0);
});

for (const [name, settings, device] of [['앱 설정', { reduceMotion: true }, null], ['기기 설정', {}, 'reduce']] as const)
  test(`움직임 줄이기(${name})에서는 덮지 않는다`, async ({ page }) => {
    if (device) await page.emulateMedia({ reducedMotion: device });
    await open(page, { settings });
    await startApp(page);
    await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
    await goToRegion(page, new RegExp(`^${ko.regions.acornVillage}`));
    expect(await veils(page)).toEqual([]);
  });

test('늦게 받는 화면을 기다리는 동안에는 앞 화면이 그대로 있다', async ({ page }) => {
  await open(page);
  let go = () => {};
  const wait = new Promise<void>((r) => (go = r));
  await page.route(/SettingsScreen[^/]*\.js/, async (route) => {
    await wait;
    await route.continue();
  });
  await page.getByRole('button', { name: ko.a11y.openSettings }).click();
  await page.waitForTimeout(500);
  await expect(page.getByRole('button', { name: ko.a11y.openSettings })).toBeVisible();
  await expect(page.getByRole('heading', { name: ko.settings.title })).toHaveCount(0);
  go();
  await expect(page.getByRole('heading', { name: ko.settings.title })).toBeVisible();
  const [v] = await veils(page);
  expect(v.background).toContain('from-mist');
});
