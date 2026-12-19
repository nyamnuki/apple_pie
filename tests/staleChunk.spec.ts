import { test, expect } from '@playwright/test';
import { seed, makeSave } from './helpers';

// 앱을 켜 둔 채 새 버전이 올라가 옛 화면 조각(설정 화면)을 못 받으면: 한 번만 조용히 다시 연다

test('옛 조각을 못 받으면 한 번 다시 열고, 다시 열린 앱에서는 그 화면이 열린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  let blocked = 0;
  await page.route('**/assets/SettingsScreen-*.js', (route) => {
    if (blocked === 0) {
      blocked++;
      return route.abort();
    }
    return route.continue();
  });
  await page.goto('/');
  const reloaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await reloaded;
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.getByRole('button', { name: 'For grown-ups' })).toBeVisible();
  expect(blocked).toBe(1);
  // 진행은 그대로
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.save')!).game.completedLessons)).toEqual(['counting1']);
});

test('다시 연 바로 뒤에 또 못 받으면 되풀이하지 않고 안내 화면', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.route('**/assets/SettingsScreen-*.js', (route) => route.abort());
  await page.goto('/');
  const reloaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await reloaded;
  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.getByRole('alert')).toContainText('Oops! Something went wrong.');
});
