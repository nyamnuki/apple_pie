import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 개구리 입은 어느 쪽?: 햇살 들판 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.frog', JSON.stringify({ stage: s }));
  }, stage);

async function openFrog(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Sunny Meadow/);
  await page.locator('[data-frog-open]').getByRole('button', { name: new RegExp(en.frog.title.replace('?', '\\?')) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.frog.title);
}
const board = (page: Page) => page.locator('[data-frog-board]');
// 화면에 적힌 두 쪽('29:31', '3 + 4:7')에서 답을 구한다
async function answer(page: Page) {
  const [a, b] = (await board(page).getAttribute('data-frog-board'))!.split(':').map((s) => s.split(' + ').reduce((n, x) => n + Number(x), 0));
  return a > b ? '>' : a < b ? '<' : '=';
}
const choice = (page: Page, s: string) => page.locator(`[data-frog-choice="${s}"]`);
const wrongs = (s: string) => ['>', '=', '<'].filter((x) => x !== s);

test('여섯 번 비교하면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openFrog(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>frog');
  await expect(page.locator('[data-frog-dots]')).toHaveCount(2); // 첫 단계는 처음부터 그림이 보인다
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('[data-frog-progress]')).toHaveAttribute('data-frog-progress', String(i + 1));
    const s = await answer(page);
    await choice(page, s).click();
    await expect(board(page)).toHaveAttribute('data-frog-state', 'found');
    await expect(board(page).locator('[data-frog-mouth]')).toHaveAttribute('data-frog-mouth', s);
    await page.getByRole('button', { name: i === 5 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-frog-summary] li')).toHaveCount(6);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.frog')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="sunnyMeadow"]')).toBeVisible();
  await expect(page.locator('[data-frog-open] [data-bonus-played]')).toBeVisible();
  // 한 번 끝까지 했으면 보기 없이 바로 시작한다
  await page.locator('[data-frog-open] button').first().click();
  await expect(page.locator('[data-frog-board]')).toBeVisible();
  await expect(page.locator('[data-example]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('두 자리 수: 힌트를 누르면 10개 막대가 나오고, 두 번 틀리면 같이 찾는다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openFrog(page);
  await expect(page.locator('[data-frog-bars]')).toHaveCount(0);
  await page.getByRole('button', { name: en.math.a11y.hint, exact: true }).click();
  await expect(page.locator('[data-frog-bars]')).toHaveCount(2);
  await expect(page.getByText(en.frog.bars)).toBeVisible();
  await page.screenshot({ path: info.outputPath('frog-bars.png') });
  const [first, second] = wrongs(await answer(page));
  await choice(page, first).click();
  await expect(choice(page, first)).toBeDisabled();
  await expect(board(page)).toHaveAttribute('data-frog-state', 'open');
  await choice(page, second).click();
  await expect(board(page)).toHaveAttribute('data-frog-state', 'together');
});
