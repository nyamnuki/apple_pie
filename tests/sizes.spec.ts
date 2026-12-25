import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 크기대로 차례차례: 달빛 숲 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.sizes', JSON.stringify({ stage: s }));
  }, stage);

async function openSizes(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.locator('[data-sizes-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.sizes.title);
}
const board = (page: Page) => page.locator('[data-sizes-board]');
const order = async (page: Page) => (await board(page).getAttribute('data-sizes-board'))!.split('').map(Number);
const item = (page: Page, i: number) => page.locator(`[data-sizes-item="${i}"]`);

test('다섯 번 차례대로 누르면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openSizes(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>sizes');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-sizes-progress]')).toHaveAttribute('data-sizes-progress', String(i + 1));
    const [first, second] = await order(page);
    await item(page, first).click();
    await expect(item(page, first).locator('[data-sizes-badge="1"]')).toBeVisible();
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    await page.screenshot({ path: info.outputPath(`sizes-${i}.png`) });
    await item(page, second).click();
    await expect(board(page)).toHaveAttribute('data-sizes-state', 'found');
    await expect(page.locator('[data-sizes-badge]')).toHaveCount(3);
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-sizes-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.sizes')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible();
  await expect(page.locator('[data-sizes-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('무게는 마지막 단계에서 시소 두 개를 보고 견주고, 도와줄 때는 내려간 쪽을 가리킨다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openSizes(page);
  for (let i = 0; i < 5; i++) {
    const [first, second, third] = await order(page);
    if ((await board(page).getAttribute('data-sizes-kind')) === 'weight') {
      // 가장 무거운 것은 제 시소에서, 가운데 것은 다른 시소에서 내려가 있다
      const down = await page.locator('[data-sizes-seesaw]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-sizes-seesaw'))));
      expect(down.sort()).toEqual([first, second].sort());
      await page.screenshot({ path: info.outputPath('seesaw.png') });
      await item(page, third).click();
      await expect(page.getByText(en.sizes.hintSeesaw)).toBeVisible();
      await item(page, first).click();
      await item(page, second).click();
      await expect(board(page)).toHaveAttribute('data-sizes-state', 'found');
      return;
    }
    await item(page, first).click();
    await item(page, second).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  throw new Error('무게 문제가 나오지 않았다');
});

test('한 번 틀리면 견주기 쉽게 도와주고, 두 번 틀리면 같이 놓는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  await openSizes(page);
  const ask = (await board(page).getAttribute('aria-label'))!;
  const [, second, third] = await order(page);
  await item(page, third).click();
  await expect(board(page)).toHaveAttribute('data-sizes-state', 'open');
  await expect(page.locator('p[aria-live="polite"]').first()).toContainText(ask);
  await expect(page.locator('p[aria-live="polite"]').first()).not.toHaveText(ask); // 도와주는 말이 앞에 붙는다
  await expect(page.locator('[data-sizes-badge]')).toHaveCount(0);
  await item(page, second).click();
  await expect(board(page)).toHaveAttribute('data-sizes-state', 'together');
  await expect(page.locator('[data-sizes-badge]')).toHaveCount(3);
});
