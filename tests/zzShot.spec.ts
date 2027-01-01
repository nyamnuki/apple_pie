import { test } from '@playwright/test';
import { makeSave, seed, startApp, goToRegion } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { eachStage } from './stageRow';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
type P = import('@playwright/test').Page;
const press = async (page: P, id: string, sel: string, n = 0) => {
  const b = page.locator(sel).nth(n);
  await b.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  for (const s of ['rest', 'down']) {
    if (s === 'down') await b.evaluate((e) => e.setAttribute('data-pressed', ''));
    await page.waitForTimeout(250);
    const r = (await b.boundingBox())!;
    const buf = await page.screenshot({ type: 'jpeg', quality: 80 });
    console.log(`[[SNAP ${V}__${id}__${s}__${[r.x, r.y, r.width, r.height].map(Math.round).join('_')} ${buf.toString('base64')}]]`);
  }
  await b.evaluate((e) => e.removeAttribute('data-pressed'));
};
async function open(page: P) {
  const save = makeSave({ resources: { acorn: 9, apple: 9 }, furniture: { leafBed: 1, toyChest: 1 }, completedLessons: LESSONS.map((l) => l.id) });
  await seed(page.context(), { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn', 'flower', 'ladybug'] } }, locale: 'ko' });
  await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
}
test('찍기 수업', async ({ page }) => {
  test.setTimeout(90_000);
  await eachStage(page, 'ko', { reduceMotion: false }, async (stage) => { if (stage === 'predict') { await press(page, 'answer', '[role=group] button', 1); await press(page, 'speaker', '[data-read-aloud]'); } });
});
test('찍기 메뉴', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await page.getByRole('button', { name: ko.a11y.openSettings }).click();
  await press(page, 'setting', '[role=radio]', 3);
  await press(page, 'switch', '[role=switch]');
  await page.goto('/'); await startApp(page);
  await press(page, 'daily', '[data-daily]');
  await press(page, 'menu', 'main nav button', 2);
  await page.locator('main nav button').filter({ hasText: ko.menu.workshop }).click();
  await press(page, 'tab', '[role=tab]', 1);
  await page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();
  await page.locator('main nav button').filter({ hasText: ko.stickers.title }).click();
  await press(page, 'sticker', '[data-sticker="acorn"] button');
});
test('찍기 광장', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page); await startApp(page);
  await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
  await goToRegion(page, new RegExp(`^${ko.regions.acornVillage}`));
  await press(page, 'game', '.game-card');
  await page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();
  await page.locator('[data-festival]').click();
  await page.locator('[data-village="festival"]').waitFor();
  await page.waitForTimeout(800);
  await press(page, 'booth', '[data-village] [data-place]', 1);
});
for (const [id, sel] of [['hearNumber', '[data-hear-pick]'], ['butterfly', '[data-wing-cell]'], ['dots', '[data-dot]'], ['evenPonds', '[data-pond]:enabled'], ['coins', '[data-coin-add]'], ['tenPairs', '[data-ten-card]:enabled']] as const)
  test(`찍기 ${id}`, async ({ page }) => {
    await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await page.setViewportSize({ width: 390, height: 844 });
    await openBonus(page, GAMES.find((g) => g.id === id)!, { reduceMotion: false });
    await press(page, id, sel, 1);
  });
