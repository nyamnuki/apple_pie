import { test, expect } from '@playwright/test';
import { seed, makeSave } from './helpers';

// 처음 저장: 잠긴 마을이 위에 있어도, 지도가 열리면 지금 할 수 있는 마을이 화면 안에 있다
for (const vp of [
  { name: '휴대폰', width: 390, height: 844 },
  { name: '아이패드', width: 820, height: 1180 },
] as const) {
  test(`처음 지도: 도토리 마을이 화면 안에 있다 (${vp.name})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    await seed(context, { save: makeSave(), locale: 'ko' });
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: '시작하기' }).click();
    await page.getByRole('button', { name: '놀이하기' }).click();
    const village = page.getByRole('button', { name: /^도토리 마을/ });
    await expect(village).toBeInViewport();
    await expect(village).toHaveAttribute('data-current', '');
    await context.close();
  });
}
