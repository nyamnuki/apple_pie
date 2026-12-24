import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 쉬어 가기 알림이 뜬 뒤에는 보너스 놀이만 끝내도 '오늘의 모험 끝' 장면이 나온다 (한 번만)
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1'];

async function playBalance(page: Page) {
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-balance-progress="${i}"]`)).toBeVisible();
    const [l, r] = (await page.locator('[data-balance-equation]').textContent())!.split('=');
    const answer = l.split('+').reduce((n, x) => n + Number(x), 0) - Number(r.split('+')[0]);
    await page.locator(`[data-balance-choice="${answer}"]`).click();
    await page.locator('main button').last().click();
  }
  await expect(page.locator('[data-balance-summary]')).toBeVisible();
}

test('쉬어 가기 알림 뒤 보너스 놀이를 끝내고 나가면 마무리 장면, 더 하기를 고르면 마을로', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (localStorage.getItem('mathTown.dayLog')) return;
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('mathTown.dayLog', JSON.stringify({ date, lessons: [], stickers: [], shownAt: 0, restAt: 0 }));
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^수정 동굴/);
  const open = page.locator('[data-balance-open] button').first();

  // 끝까지 하지 않고 나가면 그냥 마을로
  await open.click();
  await page.getByRole('button', { name: '뒤로 가기' }).click();
  await expect(open).toBeVisible();

  await open.click();
  await playBalance(page);
  await page.getByRole('button', { name: ko.quick.back }).click();
  await expect(page.locator('[data-wrap-up]')).toBeVisible();
  await expect(page.locator('[data-wrap-games] li')).toHaveCount(1);
  await expect(page.locator('[data-wrap-bonus="balance"]')).toBeVisible();
  await page.locator('[data-wrap-more]').click();
  await expect(open).toBeVisible();

  // 한 번 보여 준 뒤에는 또 끝내도 나오지 않는다
  await open.click();
  await playBalance(page);
  await page.getByRole('button', { name: ko.quick.back }).click();
  await expect(open).toBeVisible();
  await expect(page.locator('[data-wrap-up]')).toHaveCount(0);
});
