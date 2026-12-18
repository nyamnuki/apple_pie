import { test } from '@playwright/test';
import { seed, makeSave } from './helpers';

// 임시: 공방 화면 사진과 잘린 그림 찾기 (CI 기록에 남김). 원인을 찾으면 지운다.
for (const vp of [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 390, height: 844 }, { width: 412, height: 915 }]) {
  for (const locale of ['ko', 'en'] as const) {
    test(`shot workshop ${locale} ${vp.width}x${vp.height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
      await seed(context, { save: makeSave({ resources: { acorn: 3, apple: 1 }, completedLessons: ['counting1', 'addition1'] }), locale });
      const page = await context.newPage();
      await page.goto('/');
      await page.locator('main button:has(svg[data-icon="play"])').click();
      await page.locator('nav button').nth(3).click();
      await page.waitForTimeout(1500);
      const clipped = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement | SVGElement>('main img, main svg')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          let p = el.parentElement;
          while (p && p !== document.body) {
            const cs = getComputedStyle(p);
            if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
              const pr = p.getBoundingClientRect();
              if (r.left < pr.left - 0.5 || r.right > pr.right + 0.5 || r.top < pr.top - 0.5 || r.bottom > pr.bottom + 0.5) {
                if (!(r.bottom > pr.bottom && p.scrollHeight > p.clientHeight && cs.overflowY !== 'hidden' && r.top >= pr.top)) {
                  out.push(`${el.tagName} ${(el as HTMLElement).className?.toString?.().slice(0, 60)} in ${p.tagName}.${p.className.toString().slice(0, 80)} r=${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)} p=${Math.round(pr.left)},${Math.round(pr.top)},${Math.round(pr.width)}x${Math.round(pr.height)}`);
                }
              }
            }
            p = p.parentElement;
          }
        }
        return out;
      });
      console.log(`CLIP ${locale} ${vp.width}x${vp.height}: ${JSON.stringify(clipped)}`);
      await page.screenshot({ path: `test-results/shots/workshop-${locale}-${vp.width}.png`, fullPage: true });
      await page.locator('[data-goal]').screenshot({ path: `test-results/shots/goal-${locale}-${vp.width}.png` }).catch(() => console.log('no goal box'));
      await context.close();
    });
  }
}
