import { test } from '@playwright/test';
import { makeSave, seed, startApp, goToRegion } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
import { markTrouble, nextMark, type Mark } from './marks';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';
test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SIZES = [[320, 568], [320, 640], [360, 640], [360, 740], [375, 553], [375, 667], [390, 664], [390, 844], [430, 932], [568, 320], [640, 360], [667, 331], [750, 340], [844, 390], [932, 430], [820, 1180]] as const;
const LEAVE = [ko, en].flatMap((m) => [m.quick.back, m.a11y.goBack, m.a11y.hear, m.daily.back, m.room.quiz.done, m.math.watchAgain]);
const ALL = LESSONS.map((l) => l.id);
const before = V === 'before';
// 고치기 전에는 표시가 없다: 친구의 표정으로 같은 때를 찾는다
const fake = () => { setInterval(() => { const c = document.querySelector('main [aria-live]')?.closest('.storybook-card'); const f = c?.parentElement?.querySelector('[role=img]')?.getAttribute('aria-label') ?? ''; const t = c?.textContent ?? ''; document.querySelectorAll('i[data-answer-mark]').forEach((e) => e.remove()); const k = /기쁜|happy/i.test(f) ? 'right' : /응원|cheer/i.test(f) ? 'again' : ''; if (k && !document.querySelector('[data-bonus-end]')) { const i = document.createElement('i'); i.dataset.answerMark = /같이 찾|together/.test(t) ? 'together' : k; document.body.append(i); } }, 10); };
const slow = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function run(page: import('@playwright/test').Page, id: string, way: string, shots: string[]) {
  const seen: Mark[] = [];
  for (let i = 0; i < 3; i++) {
    const mark = await nextMark(page, seen, LEAVE, 20_000);
    if (!mark) break;
    seen.push(mark);
    const keep = page.viewportSize()!;
    for (const [width, height] of SIZES) {
      const size = `${width}x${height}`;
      if (before && !shots.includes(size)) continue;
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(shots.includes(size) ? 350 : 60);
      if (!before) console.log(`[표시] ${JSON.stringify({ id, way, mark, size, over: await markTrouble(page), fit: await page.evaluate(() => { const b = [...document.querySelectorAll('main button')].filter((x) => x.getClientRects().length && !x.closest('[data-play-board]')); return Math.round(Math.max(0, ...b.map((x) => x.getBoundingClientRect().bottom - innerHeight))); }) })}`);
      if (shots.includes(size)) { const b = await page.screenshot({ type: 'jpeg', quality: 72, scale: size === '390x844' && way === 'ko-normal' ? 'device' : 'css' }); console.log(`[[SNAP ${V}__${id}__${mark}__${way}__${size} ${b.toString('base64')}]]`); }
    }
    await page.setViewportSize(keep);
  }
  console.log(`[본것] ${id} ${way} ${seen.join()}`);
}
for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const) {
    const way = `${locale}-${text}`;
    if (before && way !== 'ko-normal') continue;
    const shots = way === 'ko-normal' ? ['390x844', ...(before ? [] : ['667x331'])] : way === 'en-xlarge' ? ['360x640', '667x331'] : [];
    const set = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: text };
    for (const g of GAMES.filter((x) => x.id !== 'trace'))
      test(`표시 ${way} ${g.id}`, async ({ page }) => {
        test.setTimeout(240_000);
        await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647; });
        if (before) await page.addInitScript(fake);
        await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale });
        await page.setViewportSize({ width: 390, height: 844 });
        await openBonus(page, { ...g, stage: 0 }, { textSize: text }, locale);
        await run(page, g.id, way, shots);
      });
    for (const id of ['counting1', 'addition1', 'chain1', 'shapes1', 'clock2'] as const)
      test(`표시 ${way} 수업 ${id}`, async ({ page }) => {
        const lesson = LESSONS.find((l) => l.id === id) ?? LESSONS[2];
        test.setTimeout(240_000);
        if (before) return;
        await seed(page.context(), { save: makeSave({ completedLessons: ALL, lessonStats: { [lesson.id]: { plays: 1, firstTry: 1 } } }), locale });
        await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), set);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/'); await startApp(page);
        await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
        await goToRegion(page, new RegExp(`^${translate(locale, getRegion(lesson.region).nameKey)}`));
        await page.getByRole('button', { name: translate(locale, lessonKey(lesson.id, 'title')) }).first().click();
        await slow(300);
        await run(page, `lesson-${lesson.id}`, way, shots);
      });
    for (const [id, open] of [['daily', '[data-daily]'], ['basket', '[data-basket-open]'], ['practice', '[data-practice-open]'], ['room', '']] as const)
      test(`표시 ${way} 방 ${id}`, async ({ page }) => {
        test.setTimeout(240_000);
        if (before && id === 'practice') return;
        if (before) await page.addInitScript(fake);
        await seed(page.context(), { save: makeSave({ completedLessons: ALL.slice(0, 8) }), locale });
        await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), set);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/'); await startApp(page);
        if (open) await page.locator(open).click(); else await page.getByRole('button', { name: translate(locale, 'room.quiz.button') }).click();
        if (id === 'practice') await page.getByRole('button', { name: translate(locale, 'practice.mix') }).first().click();
        await slow(300);
        await run(page, id, way, shots);
      });
  }
