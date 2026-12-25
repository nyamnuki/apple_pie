import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, readSave } from './helpers';
import { en } from '../src/i18n/locales/en';

// 보너스 놀이를 끝까지 하면 그 마을 재료 하나 (놀이마다 하루에 한 번). 짝 찾아 10 만들기로 본다
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1'];

async function playPairs(page: Page) {
  for (let i = 1; i <= 3; i++) {
    await expect(page.locator(`[data-ten-progress="${i}"]`)).toBeVisible();
    const cards = page.locator('[data-ten-card]:enabled');
    while (await cards.count()) {
      const a = Number(await cards.first().getAttribute('data-ten-card'));
      const left = await cards.count();
      await page.locator(`[data-ten-card="${a}"]:enabled`).first().click();
      await page.locator(`[data-ten-card="${10 - a}"]:enabled`).last().click();
      await expect(cards).toHaveCount(left - 2);
    }
    await page.getByRole('button', { name: i === 3 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-ten-summary]')).toBeVisible();
}

test('끝까지 하면 마을 재료를 하나 받고, 같은 날 또 하면 더 받지 않는다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN, resources: { sunflowerSeed: 2 } }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^Play$/ }).click();
  await goToRegion(page, /^Sunny Meadow/);
  await page.locator('[data-ten-open] button').first().click();
  await playPairs(page);
  await expect(page.locator('[data-bonus-gift="sunflowerSeed"]')).toContainText(en.quick.gift);
  await page.screenshot({ path: info.outputPath('gift.png') });
  await expect.poll(async () => (await readSave(page)).game.resources).toEqual({ sunflowerSeed: 3 });
  await page.getByRole('button', { name: en.quick.again }).click();
  await playPairs(page);
  await expect(page.locator('[data-bonus-gift]')).toHaveCount(0);
  await page.waitForTimeout(600); // 저장이 적힐 때까지
  expect((await readSave(page)).game.resources).toEqual({ sunflowerSeed: 3 });
});
