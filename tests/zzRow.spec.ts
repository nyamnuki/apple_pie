import { test } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { LESSONS } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';
import { eachStage, rowTrouble } from './stageRow';
test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SIZES = [[320, 568], [320, 640], [360, 640], [360, 740], [375, 553], [375, 667], [390, 664], [390, 844], [430, 932], [568, 320], [640, 360], [667, 331], [750, 340], [844, 390], [932, 430], [820, 1180]] as const;
type P = import('@playwright/test').Page;
// 어느 화면이든: 힌트 단추가 단추 밖의 글을 덮는 곳
const hintOver = (page: P) => page.evaluate(() => {
  const h = document.querySelector('[data-hint-button]')?.getBoundingClientRect(); if (!h) return ['힌트 없음'];
  const out: string[] = []; const w = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
  const hit = (r: DOMRect, what: string) => { const x = Math.min(r.right, h.right) - Math.max(r.left, h.left), y = Math.min(r.bottom, h.bottom) - Math.max(r.top, h.top); if (x > 1 && y > 3) out.push(`${what} ${Math.round(x)}x${Math.round(y)}`); };
  while (w.nextNode()) { const el = w.currentNode.parentElement!; if (el.closest('[data-hint-button], .sr-only') || !w.currentNode.textContent!.trim()) continue;
    if (el.closest('.truncate')) { hit(el.closest('.truncate')!.getBoundingClientRect(), '줄인 글'); continue; }
    const g = document.createRange(); g.selectNodeContents(w.currentNode); for (const r of g.getClientRects()) hit(r as DOMRect, `글 ${w.currentNode.textContent!.trim().slice(0, 14)}`); }
  for (const b of document.querySelectorAll('main button:not([data-hint-button])')) hit(b.getBoundingClientRect(), `단추 ${b.getAttribute('aria-label') ?? b.textContent}`);
  return out; });
const fit = (page: P) => page.evaluate(() => { const b = [...document.querySelectorAll('main button')].filter((x) => x.getClientRects().length && !x.closest('[data-play-board]')); const row = document.querySelector('[data-opponent-lesson]')?.parentElement?.getBoundingClientRect(); const bd = document.querySelector('[data-play-board]'); return { under: Math.round(Math.max(0, ...b.map((x) => x.getBoundingClientRect().bottom - innerHeight))), row: Math.round(row?.height ?? 0), board: Math.round(bd?.getBoundingClientRect().height ?? 0), hide: bd ? bd.scrollHeight - bd.clientHeight : 0 }; });
for (const locale of ['ko', 'en'] as const) for (const text of ['normal', 'large', 'xlarge'] as const) {
  const way = `${locale}-${text}`;
  test(`재기 ${way} 수업`, async ({ page }) => {
    test.setTimeout(240_000);
    await eachStage(page, locale, { textSize: text }, async (stage) => {
      const keep = page.viewportSize()!;
      for (const [width, height] of SIZES) {
        const size = `${width}x${height}`;
        await page.setViewportSize({ width, height }); await page.waitForTimeout(250);
        console.log(`[줄] ${JSON.stringify({ V, way, stage, size, bad: await rowTrouble(page), ...(await fit(page)) })}`);
        if ((text !== 'large' && stage === 'apply' && ['320x568', '360x640', '390x844', '568x320'].includes(size)) || (stage === 'predict' && way === 'en-xlarge' && size === '360x640')) console.log(`[[SNAP ${V}__${stage}__${way}__${size} ${(await page.screenshot({ type: 'jpeg', quality: 72, scale: size === '360x640' ? 'device' : 'css' })).toString('base64')}]]`);
      }
      await page.setViewportSize(keep);
    });
  });
  if (V === 'before') {
    for (const g of GAMES.filter((x) => x.id !== 'quick')) test(`재기 ${way} ${g.id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale });
      await page.setViewportSize({ width: 390, height: 844 });
      await openBonus(page, g, { textSize: text }, locale);
      if (g.id === 'cover') await page.locator('[data-cover-now]').click();
      await page.locator('[data-hint-button]').waitFor();
      for (const [width, height] of SIZES) { await page.setViewportSize({ width, height }); await page.waitForTimeout(80); console.log(`[힌트] ${JSON.stringify({ id: g.id, way, size: `${width}x${height}`, bad: await hintOver(page) })}`); }
    });
    for (const [id, open] of [['daily', '[data-daily]'], ['basket', '[data-basket-open]'], ['practice', '[data-practice-open]']] as const) test(`재기 ${way} 방 ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await seed(page.context(), { save: makeSave({ completedLessons: LESSONS.map((l) => l.id).slice(0, 8) }), locale });
      await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: text });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/'); await startApp(page); await page.locator(open).click();
      if (id === 'practice') await page.getByRole('button', { name: translate(locale, 'practice.mix') }).first().click();
      await page.locator('[data-hint-button]').waitFor();
      for (const [width, height] of SIZES) { await page.setViewportSize({ width, height }); await page.waitForTimeout(80); console.log(`[힌트] ${JSON.stringify({ id, way, size: `${width}x${height}`, bad: await hintOver(page) })}`); }
    });
  }
}
