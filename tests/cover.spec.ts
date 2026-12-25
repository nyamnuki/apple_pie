import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 바구니 속 도토리(수 가르기): 달빛 숲 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.cover', JSON.stringify({ stage: s }));
  }, stage);

async function openCover(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.locator('[data-cover-open]').getByRole('button', { name: new RegExp(en.cover.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.cover.title);
}
const board = (page: Page) => page.locator('[data-cover-board]');
const total = async (page: Page) => Number(await board(page).getAttribute('data-cover-board'));

// 도토리를 바구니에 넣고, 남은 도토리를 세어 바구니 속의 수를 구한다
async function cover(page: Page) {
  await expect(board(page)).toHaveAttribute('data-cover-state', 'look');
  await expect(page.locator('[data-cover-acorn]')).toHaveCount(await total(page));
  await page.locator('[data-cover-now]').click();
  await expect(board(page)).toHaveAttribute('data-cover-state', 'covered');
  return (await total(page)) - (await page.locator('[data-cover-acorn]').count());
}
const choice = (page: Page, n: number) => page.locator(`[data-cover-choice="${n}"]`);
async function wrongOnes(page: Page, answer: number) {
  const all = await page.locator('[data-cover-choice]').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-cover-choice'))));
  return all.filter((n) => n !== answer);
}
const next = (page: Page, last: boolean) => page.getByRole('button', { name: last ? 'Finish' : 'Next', exact: true }).click();

test('다섯 번 알아내면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openCover(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>cover');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    const answer = await cover(page);
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    await choice(page, answer).click();
    await expect(board(page)).toHaveAttribute('data-cover-state', 'done');
    await expect(page.locator('[data-cover-acorn]')).toHaveCount(await total(page)); // 바구니에서 나온 도토리까지 모두 보인다
    await next(page, i === 4);
  }
  await expect(page.locator('[data-cover-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.cover')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible();
  await expect(page.locator('[data-cover-open] [data-bonus-played]')).toBeVisible();
  // 한 번 끝까지 했으면 보기 없이 바로 시작한다
  await page.locator('[data-cover-open] button').first().click();
  await expect(page.locator('[data-cover-board]')).toBeVisible();
  await expect(page.locator('[data-example]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('틀리면 전체만큼의 칸이 나오고, 두 번 틀리면 바구니에서 꺼내 같이 센다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openCover(page);
  const answer = await cover(page);
  const [first, second] = await wrongOnes(page, answer);
  await choice(page, first).click();
  await expect(page.locator('[data-cover-slot]')).toHaveCount(answer); // 빈칸의 수가 바구니 속 도토리
  await expect(choice(page, first)).toBeDisabled();
  await page.screenshot({ path: info.outputPath('cover-slots.png') });
  await choice(page, second).click();
  await expect(board(page)).toHaveAttribute('data-cover-state', 'done');
  await expect(page.getByText(en.math.foundTogether)).toBeVisible();
  await expect(page.locator('[data-cover-acorn]')).toHaveCount(await total(page));
});

test('힌트를 누르면 빈칸이 나온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  await openCover(page);
  const answer = await cover(page);
  await expect(page.locator('[data-cover-slot]')).toHaveCount(0);
  await page.getByRole('button', { name: en.math.a11y.hint, exact: true }).click();
  await expect(page.locator('[data-cover-slot]')).toHaveCount(answer);
  await choice(page, answer).click();
  await expect(board(page)).toHaveAttribute('data-cover-state', 'done');
});
