import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { ko } from '../src/i18n/locales/ko';

// 잠깐 쓰는 것: 앞뒤 비교 그림용 화면 사진을 기록에 글자로 남긴다. 합치기 전에 지운다
test.beforeEach(({}, info) => test.skip(info.project.name === 'iphone'));
const ALL = LESSONS.map((l) => l.id);
async function snap(page: Page, name: string) {
  const b64 = (await page.screenshot({ type: 'jpeg', quality: 72 })).toString('base64');
  const parts = b64.match(/.{1,6000}/g)!;
  console.info(parts.map((p, i) => `[[SNAP ${name} ${i + 1}/${parts.length}]]${p}`).join('\n'));
}
test('앞뒤 사진', async ({ page, context }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const save = makeSave({ resources: { acorn: 9, apple: 9, crystal: 3 }, completedLessons: ALL.slice(0, 9), lessonStats: { counting1: { plays: 2, firstTry: 1, hints: 0, lastPlayed: '2026-12-28T09:00:00Z' } } });
  await seed(context, { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn', 'flower'] } }, locale: 'ko' });
  await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 20, reduceMotion: true })));
  const back = () => page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();
  const nav = (name: string) => page.locator('main nav button').filter({ hasText: name }).click();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
  await snap(page, 'title');
  await startApp(page);
  await page.waitForTimeout(400);
  await snap(page, 'room');
  await nav(ko.menu.workshop);
  await page.waitForTimeout(400);
  await snap(page, 'workshop');
  await back();
  await nav(ko.menu.inventory);
  await page.waitForTimeout(400);
  await snap(page, 'bag');
  await back();
  await nav(ko.stickers.title);
  await page.waitForTimeout(400);
  await snap(page, 'stickers');
  await back();
  await page.locator('[data-daily]').click();
  await page.waitForTimeout(800);
  await snap(page, 'daily');
  await back();
  const leave = page.locator('[role="alertdialog"] button');
  if (await leave.count()) await leave.last().click();
  await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
  await goToRegion(page, new RegExp(`^${ko.regions.acornVillage}`));
  await page.waitForTimeout(400);
  await snap(page, 'village');
});
