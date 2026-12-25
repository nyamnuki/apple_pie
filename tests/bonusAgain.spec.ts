import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 해 본 지 일주일이 넘은 덤 놀이 하나에 '다시 해 봐요' (src/features/bonus/again.ts)
test('마을마다 가장 오래된 덤 놀이 하나에만 다시 해 봐요가 붙고, 아주 큰 글씨에서도 넘치지 않는다', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1', 'patterns1', 'shapes1'] }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: 'xlarge' }));
    localStorage.setItem('mathTown.starLine', JSON.stringify({ stage: 1 }));
    localStorage.setItem('mathTown.cover', JSON.stringify({ stage: 1 }));
    localStorage.setItem('mathTown.bonusLast', JSON.stringify({ starLine: '2026-01-05', cover: '2026-01-02' }));
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
  await goToRegion(page, /^달빛 숲/);
  await expect(page.locator('[data-bonus-again]')).toHaveCount(1);
  await expect(page.locator('[data-cover-open] [data-bonus-again]')).toHaveText(ko.quick.playAgain);
  await expect(page.locator('[data-star-open] [data-bonus-played]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
