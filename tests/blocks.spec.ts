import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 막대로 더하고 빼기: 수정 동굴 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.blocks', JSON.stringify({ stage: s }));
  }, stage);

async function openBlocks(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Crystal Cave/);
  await page.locator('[data-blocks-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.blocks.title);
}
const board = (page: Page) => page.locator('[data-blocks-board]');
// '23+14' 에서 답을 구한다
async function answer(page: Page) {
  const [, a, op, b] = (await page.locator('[data-blocks-sum]').getAttribute('data-blocks-sum'))!.match(/^(\d+)([+-])(\d+)$/)!;
  const n = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
  return { n, tens: Math.floor(n / 10), ones: n % 10 };
}
const add = async (page: Page, part: 'tens' | 'ones', times: number) => {
  for (let i = 0; i < times; i++) await page.locator(`[data-blocks-add="${part}"]`).click();
};
const check = (page: Page) => page.locator('[data-blocks-check]');

test('다섯 문제를 막대와 낱개로 만들면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openBlocks(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>blocks');
  await expect(check(page)).toBeDisabled();
  await expect(page.locator('[data-blocks-problem]')).toBeVisible(); // 첫 단계는 처음부터 그림이 보인다
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-blocks-progress]')).toHaveAttribute('data-blocks-progress', String(i + 1));
    const { n, tens, ones } = await answer(page);
    await add(page, 'tens', tens);
    await add(page, 'ones', ones);
    await expect(board(page)).toHaveAttribute('data-blocks-board', `${tens}:${ones}`);
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('blocks.png') });
    }
    await check(page).click();
    await expect(board(page)).toHaveAttribute('data-blocks-state', 'found');
    await expect(page.locator('[data-blocks-sum]')).toContainText(`= ${n}`);
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-blocks-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.blocks')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="crystalCave"]')).toBeVisible();
  await expect(page.locator('[data-blocks-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('하나 빼기, 틀린 쪽만 비우기, 두 번 틀리면 같이 놓기', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  await openBlocks(page);
  await expect(page.locator('[data-blocks-problem]')).toHaveCount(0);
  const { tens, ones } = await answer(page);
  // 하나 더 놓았다가 뺀다 (막대는 언제나 8개까지라 하나 더 놓을 수 있다)
  await add(page, 'tens', tens + 1);
  await page.locator('[data-blocks-undo]').click();
  const off = ones === 9 ? 8 : ones + 1;
  await add(page, 'ones', off);
  await check(page).dblclick(); // 연달아 눌러도 한 번 틀린 것
  await expect(page.getByText(en.blocks.ones)).toBeVisible();
  await expect(check(page)).toBeDisabled();
  await expect(board(page)).toHaveAttribute('data-blocks-board', `${tens}:0`); // 틀린 낱개만 비운다
  await expect(page.locator('[data-blocks-problem]')).toBeVisible();
  await add(page, 'ones', off);
  await check(page).click();
  await expect(board(page)).toHaveAttribute('data-blocks-state', 'together');
  await expect(board(page)).toHaveAttribute('data-blocks-board', `${tens}:${ones}`);
});

test('낱개 열 개는 막대 하나가 되고, 빼기의 힌트는 막대 하나를 풀어 그린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 4);
  await openBlocks(page);
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-blocks-progress]')).toHaveAttribute('data-blocks-progress', String(i + 1));
    const { tens, ones } = await answer(page);
    const minus = (await page.locator('[data-blocks-sum]').getAttribute('data-blocks-sum'))!.includes('-');
    await page.locator('[data-hint-button]').click();
    await expect(page.getByText(minus ? en.blocks.hintBorrow : en.blocks.hintCarry)).toBeVisible();
    await expect(page.locator('[data-blocks-open-bar]')).toHaveCount(minus ? 1 : 0);
    // 막대 하나는 낱개 열 개를 놓아 만든다
    await add(page, 'tens', tens - 1);
    await add(page, 'ones', 9);
    await expect(board(page)).toHaveAttribute('data-blocks-board', `${tens - 1}:9`);
    await add(page, 'ones', 1);
    await expect(board(page)).toHaveAttribute('data-blocks-board', `${tens}:0`);
    await expect(page.getByText(en.blocks.merged)).toBeVisible();
    if (i === 0) {
      await page.locator('[data-blocks-undo]').click();
      await expect(board(page)).toHaveAttribute('data-blocks-board', `${tens - 1}:9`);
      await add(page, 'ones', 1);
    }
    await add(page, 'ones', ones);
    await check(page).click();
    await expect(board(page)).toHaveAttribute('data-blocks-state', 'found');
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-blocks-summary] li')).toHaveCount(5);
});
