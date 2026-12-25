import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { topOf, totalOf, type Pile } from '../src/features/cubes/cubes';

// 블록 더미 세기: 햇살 들판 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.cubes', JSON.stringify({ stage: s }));
  }, stage);

async function openCubes(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Sunny Meadow/);
  await page.locator('[data-cubes-open]').getByRole('button', { name: new RegExp(en.cubes.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.cubes.title);
}
const board = (page: Page) => page.locator('[data-cubes-board]');
const answer = async (page: Page) => {
  const pile: Pile = (await board(page).getAttribute('data-cubes-board'))!.split('/').map((r) => [...r].map(Number));
  return (await board(page).getAttribute('data-cubes-ask')) === 'top' ? topOf(pile) : String(totalOf(pile));
};
const pick = (page: Page, c: string) => page.locator(`[data-cubes-choice="${c}"]`).click();
const choices = (page: Page) => page.locator('[data-cubes-choice]').evaluateAll((els) => els.map((e) => e.getAttribute('data-cubes-choice')!));

test('더미 다섯 개를 세면 끝나고, 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openCubes(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>cubes');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-cubes-progress]')).toHaveAttribute('data-cubes-progress', String(i + 1));
    const right = await answer(page);
    await expect(page.locator('[data-cubes-pile]')).toHaveAttribute('data-cubes-pile', right); // 그린 블록의 수가 답이다
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    await pick(page, right);
    await expect(board(page)).toHaveAttribute('data-cubes-state', 'found');
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-cubes-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.cubes')))!)).toEqual({ stage: 1 });
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"cubes":{"first":5,"of":5}}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-cubes-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('틀리면 자리마다 수를 적어 주고, 위에서 본 모양은 윗면을 칠해 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openCubes(page);
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-cubes-progress]')).toHaveAttribute('data-cubes-progress', String(i + 1));
    const ask = (await board(page).getAttribute('data-cubes-ask'))!;
    seen.add(ask);
    const right = await answer(page);
    const all = await choices(page);
    expect(all).toHaveLength(ask === 'top' ? 3 : 4);
    await expect(page.locator('[data-cubes-height]')).toHaveCount(0);
    const wrong = all.filter((c) => c !== right);
    await pick(page, wrong[0]);
    if (ask === 'count') {
      const heights = await page.locator('[data-cubes-height]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-cubes-height'))));
      expect(heights.reduce((a, b) => a + b, 0)).toBe(Number(right)); // 적어 준 수를 더하면 답
    }
    await expect(page.getByText(ask === 'top' ? en.cubes.hintTop : en.cubes.hint)).toBeVisible();
    await pick(page, wrong[1]);
    await expect(board(page)).toHaveAttribute('data-cubes-state', 'together');
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  expect([...seen].sort()).toEqual(['count', 'top']);
});
