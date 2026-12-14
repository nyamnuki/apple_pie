import { test, expect } from '@playwright/test';
import { seed, makeSave } from './helpers';

async function overflow(page: import('@playwright/test').Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
}

for (const vp of [
  { width: 320, height: 640 },
  { width: 844, height: 390 },
  { width: 820, height: 1180 },
]) {
  for (const locale of ['en', 'ko'] as const) {
    test(`아주 큰 글씨 넘침 없음 ${locale} ${vp.width}x${vp.height}`, async ({ page, context }) => {
      await seed(context, { save: makeSave(), locale });
      await context.addInitScript(() => {
        const cur = JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}');
        localStorage.setItem('mathTown.settings', JSON.stringify({ ...cur, sound: false, music: false, voice: false, breakMinutes: 0, textSize: 'xlarge' }));
      });
      await page.setViewportSize(vp);
      await page.goto('/');
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-text'))).toBe('xlarge');
      expect(await overflow(page), 'title').toBe(false);
      await page.getByRole('button', { name: locale === 'ko' ? '시작하기' : 'Start' }).click();
      await expect(page.getByRole('button', { name: locale === 'ko' ? '다음' : 'Next' })).toBeVisible();
      const guide = page.locator('[aria-live="polite"]').first();
      const clipped = await guide.evaluate((el) => getComputedStyle(el).textOverflow === 'ellipsis' || el.scrollWidth <= el.clientWidth + 2);
      expect(clipped, '한 줄 요약').toBe(true);
      expect(await overflow(page), 'lesson').toBe(false);
    });
  }
}

test('움직임 줄이기 스위치가 저장되고 기기 설정과 같이 움직임을 줄인다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('switch', { name: /Reduce motion/ }).click();
  expect(await page.evaluate(() => document.documentElement.hasAttribute('data-reduce-motion'))).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}').reduceMotion)).toBe(true);
  await page.getByRole('button', { name: 'Go back' }).click();
  const duration = await page.locator('.animate-bob').first().evaluate((e) => getComputedStyle(e).animationDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
});

test('읽기 쉬운 글씨는 영어 화면에만 적용된다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ sound: false, music: false, voice: false, breakMinutes: 0, easyRead: true }));
  });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Atkinson');
  await page.evaluate(() => localStorage.setItem('mathTown.locale', 'ko'));
  await page.reload();
  const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(family).not.toContain('Atkinson');
  expect(family).toContain('NanumSquareRound');
});

test('왼쪽 모드면 가로 화면에서 놀이판이 오른쪽이다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ sound: false, music: false, voice: false, breakMinutes: 0, leftHand: true }));
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const field = await page.locator('[data-play-board]').boundingBox();
  const next = await page.getByRole('button', { name: 'Next', exact: true }).boundingBox();
  expect(field!.x).toBeGreaterThan(next!.x + next!.width - 8);
});
