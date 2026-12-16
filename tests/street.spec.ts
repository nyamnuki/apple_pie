import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, readSave } from './helpers';

// 1단계 숲속 학원가: 교실 사이 간식가게, 길 끝 이정표(다음 마을 · 수학대회 자리)

test('학원가: 간식가게에서 사 먹고, 맛본 간식은 공짜로 또 먹는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 3 } }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forest School Lane');
  await expect(page.locator('[data-stop="snack"]')).toHaveCount(1);

  await page.getByRole('button', { name: /Acorn Snack Stand/ }).click();
  const shop = page.getByRole('dialog', { name: 'Acorn Snack Stand' });
  await expect(shop).toBeVisible();
  await expect(shop.getByRole('button', { name: 'Buy Apple Muffin' })).toBeDisabled(); // 사과가 없다
  await shop.getByRole('button', { name: 'Buy Acorn Cookie' }).click();
  await expect(shop.getByRole('button', { name: 'Eat Acorn Cookie again' })).toBeEnabled();
  await expect(shop.locator('[data-snack-book]')).toHaveText('Snack book 1/14');

  await expect.poll(async () => (await readSave(page))?.game?.snacks).toEqual(['acornCookie']);
  expect((await readSave(page)).game.resources.acorn).toBe(1); // 도토리 2개를 썼다

  await shop.getByRole('button', { name: 'Eat Acorn Cookie again' }).click(); // 또 먹어도 그대로
  expect((await readSave(page)).game.resources.acorn).toBe(1);

  await shop.getByRole('button', { name: 'Close' }).click();
  await expect(shop).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Acorn Snack Stand/ })).toBeFocused();
});

test('이정표: 다음 마을은 앞 마을 놀이 2개 뒤에 열리고, 수학대회는 곧 열린다고 알린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);

  const sign = page.getByRole('region', { name: 'Signpost at the crossroads' });
  await expect(sign.locator('[data-next-locked="moonlightForest"]')).toContainText('(1/2)');
  await expect(sign.locator('[data-slot="grandContest"]')).toContainText('Grand Math Contest');
  await expect(sign.locator('[data-slot="grandContest"]')).not.toHaveAttribute('data-open', /.*/);
});
