import { test } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
test('snap', async ({ page, context }) => {
  await page.setViewportSize({ width: 820, height: 1106 });
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기', exact: true }).click();
  await goToRegion(page, /^도토리 마을/);
  await page.getByRole('button', { name: /어느 쪽이 더 많을까\?/ }).first().click();
  await page.getByRole('button', { name: '다음', exact: true }).click();
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: '짝 짓기' }).first().click();
  await page.waitForTimeout(1500);
  const b = (await page.screenshot({ type: 'jpeg', quality: 80, scale: 'css' })).toString('base64');
  for (let i = 0; i < b.length; i += 4000) console.log(`[[SNAP ${test.info().project.name} ${String(i / 4000).padStart(4, '0')} ${b.slice(i, i + 4000)}]]`);
});
