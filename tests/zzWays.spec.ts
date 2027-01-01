import { test } from '@playwright/test';
import { makeSave, seed, startApp, goToRegion } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { eachStage } from './stageRow';
import { faintText } from './zzReadable';
import { LESSONS } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';
for (const text of ['normal', 'xlarge'] as const) {
  for (const g of GAMES) test(`en ${text} ${g.id}`, async ({ page }) => {
    await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'en' });
    await page.setViewportSize({ width: 390, height: 844 });
    await openBonus(page, g, { textSize: text }, 'en');
    await faintText(page, `en-${text} ${g.id}`);
  });
  test(`en ${text} 수업`, async ({ page }) => { test.setTimeout(150_000); await eachStage(page, 'en', { textSize: text }, async (s) => void (await faintText(page, `en-${text} 수업 ${s}`))); });
  test(`en ${text} 방`, async ({ page }) => {
    test.setTimeout(120_000);
    const save = makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: LESSONS.map((l) => l.id) });
    await seed(page.context(), { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn'] } }, locale: 'en' });
    await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: text });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await faintText(page, `en-${text} title`);
    await startApp(page);
    await faintText(page, `en-${text} room`);
    for (const i of [1, 2, 3, 4]) { await page.locator('nav button').nth(i).click(); await page.waitForTimeout(500); await faintText(page, `en-${text} menu ${i}`); await page.getByRole('button', { name: en.a11y.goBack, exact: true }).click(); }
    await page.getByRole('button', { name: en.a11y.openSettings }).first().click();
    await faintText(page, `en-${text} settings`);
    await page.goto('/'); await startApp(page);
    await page.getByRole('button', { name: en.menu.play, exact: true }).click();
    await goToRegion(page, new RegExp(`^${en.regions.acornVillage}`));
    await faintText(page, `en-${text} list`);
  });
}
