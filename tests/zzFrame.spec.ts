import { test } from '@playwright/test';
import { makeSave, seed } from './helpers';
test('첫 그리기까지', async ({ page }) => {
  await seed(page.context(), { save: makeSave() });
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  console.log('[그리기] ' + JSON.stringify(await page.evaluate(async () => { const o: number[] = []; let t = performance.now(); for (let i = 0; i < 6; i++) { await new Promise((r) => requestAnimationFrame(r)); o.push(Math.round(performance.now() - t)); t = performance.now(); } return o; })));
});
