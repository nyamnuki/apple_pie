import { test, expect, type Page } from '@playwright/test';
import { makeSave, seed, goToRegion, startApp } from './helpers';
import { mash } from './mash';
import { translate } from '../src/i18n/translate';
import { lessonKey } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const SIZES = [[320, 568], [320, 640], [375, 553], [360, 640], [360, 740], [390, 664], [375, 667], [390, 844], [430, 932], [667, 331], [750, 340], [844, 390], [820, 1180], [1180, 820]] as const;
const WAYS = [
  { id: 'ko', locale: 'ko', text: 'normal' },
  { id: 'koL', locale: 'ko', text: 'large' },
  { id: 'koXL', locale: 'ko', text: 'xlarge' },
  { id: 'en', locale: 'en', text: 'normal' },
  { id: 'enXL', locale: 'en', text: 'xlarge' },
] as const;
async function see(page: Page, state: string, way: (typeof WAYS)[number]) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const mid = document.querySelector<HTMLElement>('[data-end-scroll]')!;
      mid.scrollTop = 0;
      const box = mid.getBoundingClientRect();
      const h = (e: Element) => { const r = e.getBoundingClientRect(); return `${Math.round(r.top - box.top)}~${Math.round(r.bottom - box.top)}`; };
      const got = document.querySelector('[aria-labelledby="reward-got"]')!;
      const chips = [...got.querySelectorAll('[role=img]')].map(h).join(',');
      const bs = [...document.querySelectorAll<HTMLElement>('.end-buttons button')].map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}${b.scrollWidth > b.clientWidth + 1 ? '!잘림' : ''}${r.bottom > innerHeight + 1 ? '!밖' : ''}`; }).join(' ');
      return `보임 ${mid.clientHeight}/${mid.scrollHeight} 말풍선 ${h(mid.children[1])} 카드 ${h(got)} 재료 ${chips} 가로 ${mid.scrollWidth - mid.clientWidth} 단추 ${bs}`;
    });
    console.log(`[끝] ${V} | ${state} | ${way.id} | ${width}x${height} | ${r}`);
    const b = await page.screenshot({ type: 'jpeg', quality: 60, scale: width < 800 && way.id === 'ko' ? 'device' : 'css' });
    console.log(`[[SNAP ${V}__${state}__${way.id}__${width}x${height} ${b.toString('base64')}]]`);
  }
}
for (const way of WAYS) {
  const w = way.locale === 'ko' ? ko : en;
  const start = async (page: Page, done: string[], stickers: string[]) => {
    const save = makeSave({ completedLessons: done });
    await seed(page.context(), { save: { ...save, game: { ...save.game, stickers } }, locale: way.locale });
    await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { ...QUIET, textSize: way.text });
    await page.goto('/');
  };
  const finish = async (page: Page) => {
    await mash(page, { presses: 3000, ms: 100_000, leave: [w.a11y.goBack, w.a11y.readAloud, w.math.watchAgain], stop: w.math.again });
    await expect(page.locator('#reward-got')).toBeAttached();
  };
  test(`첫 놀이 ${way.id}`, async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, [], []);
    await page.getByRole('button', { name: w.menu.start, exact: true }).click();
    await finish(page);
    await see(page, '첫놀이', way);
  });
  test(`둘째 놀이 ${way.id}`, async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, ['counting1'], ['apple']);
    await startApp(page);
    await page.getByRole('button', { name: w.menu.play, exact: true }).click();
    await goToRegion(page, new RegExp(`^${w.regions.acornVillage}`));
    await page.getByRole('button', { name: translate(way.locale, lessonKey('subtraction1', 'title')) }).first().click();
    await finish(page);
    await see(page, '둘째', way);
  });
}
