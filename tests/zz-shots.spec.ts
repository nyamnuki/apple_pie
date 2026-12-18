import { test, type Page } from '@playwright/test';
import { seed, makeSave } from './helpers';

// 임시: 화면 사진을 CI 기록에 글자로 남긴다 (전후 비교용). 합치기 전에 지운다.
async function dump(page: Page, name: string) {
  await page.waitForTimeout(1200);
  const b64 = (await page.screenshot({ type: 'jpeg', quality: 72 })).toString('base64');
  for (let i = 0; i < b64.length; i += 6000) console.log(`SHOT ${name} ${i / 6000} ${b64.slice(i, i + 6000)}`);
  console.log(`SHOTEND ${name}`);
}

test('shots', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await seed(context, { save: makeSave({ resources: { acorn: 3, apple: 1 }, completedLessons: ['counting1', 'addition1', 'compare1'] }), locale: 'ko' });
  const page = await context.newPage();
  await page.goto('/');
  await dump(page, 'title');
  await page.locator('main button:has(svg[data-icon="play"])').click();
  await dump(page, 'room');
  await page.locator('nav button').nth(0).click();
  await dump(page, 'map');
  await page.getByRole('button', { name: '들어가기' }).click();
  await dump(page, 'village');
  await page.getByRole('button', { name: /돌아가기|뒤로/ }).first().click();
  await page.getByRole('button', { name: /돌아가기|뒤로/ }).first().click();
  await page.locator('nav button').nth(3).click();
  await page.mouse.click(5, 5);
  await dump(page, 'workshop');
  await context.close();
});
