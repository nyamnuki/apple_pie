import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { look, along } from './zzTap';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
const L = (process.env.L ?? 'ko') as 'ko' | 'en';
const T = process.env.T ?? 'normal';
const M = process.env.M ?? 'normal';
const t = (k: string) => translate(L, k);
const ALL = LESSONS.map((l) => l.id);
const S = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: T, mathLevel: M };
const LEAVE = [t('math.watchAgain'), t('quick.back'), t('a11y.goBack'), t('a11y.hear')];
const stats = Object.fromEntries(ALL.map((id) => [id, { plays: 3, firstTry: 3, hints: 0, lastPlayed: '2026-12-28T09:00:00Z', ...(M === 'hard' ? { boost: 3 } : {}) }]));
test.use({ viewport: { width: 390, height: 844 } });
async function open(page: Page, done: string[]) {
  await seed(page.context(), { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: done, lessonStats: Object.fromEntries(Object.entries(stats).filter(([k]) => done.includes(k))) }), locale: L });
  await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), S);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const toMap = async (page: Page) => { await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await expect(page.locator('[data-world]')).toBeVisible(); };
for (const lesson of LESSONS)
  test(`수업 ${lesson.id}`, async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, ALL);
    await toMap(page);
    await goToRegion(page, new RegExp(`^${t(getRegion(lesson.region).nameKey)}`));
    await page.getByRole('button', { name: t(lessonKey(lesson.id, 'title')) }).first().click();
    await along(page, `수업 ${lesson.id}`, 30_000, LEAVE);
  });
if (process.env.BONUS) for (const g of GAMES)
  test(`덤 ${g.id}`, async ({ page }) => {
    test.setTimeout(170_000);
    await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: L });
    for (let stage = 0; stage <= g.last; stage++) {
      await page.evaluate(() => sessionStorage.clear()).catch(() => {});
      await openBonus(page, { ...g, stage }, { textSize: T }, L);
      await along(page, `덤 ${g.id}`, 12_000, LEAVE, 7);
    }
  });
for (const [where, opener, no] of [['오늘의 문제', '[data-daily]', 1], ['마음껏 풀기', '[data-practice-open]', 1], ['마음껏 풀기', '[data-practice-open]', 2], ['마음껏 풀기', '[data-practice-open]', 3], ['마음껏 풀기', '[data-practice-open]', 4]] as const)
  test(`${where} ${no}`, async ({ page }) => {
    test.setTimeout(170_000);
    await open(page, ALL);
    await startApp(page);
    await page.locator(opener).click();
    await along(page, where, 90_000, [t('a11y.goBack'), t('practice.stop')], 60);
  });
test('골고루 바구니', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, ALL.slice(0, 8));
  await startApp(page);
  await page.locator('[data-basket-open]').click();
  await along(page, '골고루 바구니', 40_000, [t('a11y.goBack')]);
});
test('첫 놀이와 살펴보기', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, []);
  await page.getByRole('button', { name: t('menu.start'), exact: true }).click();
  await along(page, '첫 놀이', 60_000, LEAVE, 25);
});
test('간식가게', async ({ page }) => {
  await open(page, ALL);
  await toMap(page);
  await page.locator('[data-shop]').first().click();
  await expect(page.locator('[data-plate]')).toBeVisible({ timeout: 15_000 });
  await look(page, '간식가게');
  for (let i = 0; i < 5; i++) { await page.locator('[data-snack]').nth(i % 3).click(); }
  await look(page, '간식가게');
});
