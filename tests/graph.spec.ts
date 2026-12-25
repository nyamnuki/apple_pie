import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 과수원 그래프: 사과 과수원 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.graph', JSON.stringify({ stage: s }));
  }, stage);

async function openGraph(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Apple Orchard/);
  await page.locator('[data-graph-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.graph.title);
}
const board = (page: Page) => page.locator('[data-graph-board]');
// '3-5-1:gap02' 에서 세어야 할 수와 답
async function round(page: Page) {
  const [list, ask] = (await board(page).getAttribute('data-graph-board'))!.split(':');
  const counts = list.split('-').map(Number);
  const pair = ask.startsWith('gap') ? [Number(ask[3]), Number(ask[4])] : null;
  const answer = ask === 'most' ? counts.indexOf(Math.max(...counts)) : ask === 'least' ? counts.indexOf(Math.min(...counts)) : ask === 'all' ? counts.reduce((a, b) => a + b, 0) : Math.abs(counts[pair![0]] - counts[pair![1]]);
  return { counts, answer };
}
const add = async (page: Page, kind: number, times: number) => {
  for (let i = 0; i < times; i++) await page.locator(`[data-graph-add="${kind}"]`).click();
};
const full = (page: Page, kind: number) => page.locator(`[data-graph-column="${kind}"] [data-graph-cell="full"]`);

test('그래프 네 개를 만들고 물음에 답하면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openGraph(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>graph');
  await expect(page.locator('[data-graph-check]')).toBeDisabled();
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  const audit = async () => {
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  };
  for (let i = 0; i < 4; i++) {
    await expect(page.locator('[data-graph-progress]')).toHaveAttribute('data-graph-progress', String(i + 1));
    const { counts, answer } = await round(page);
    for (const [kind, n] of counts.entries()) await add(page, kind, n);
    if (i === 0) {
      await page.screenshot({ path: info.outputPath('graph-build.png') });
      await audit();
    }
    await page.locator('[data-graph-check]').click();
    await expect(board(page)).toHaveAttribute('data-graph-state', 'ask');
    if (i === 0) {
      await page.screenshot({ path: info.outputPath('graph-ask.png') });
      await audit();
    }
    await page.locator(`[data-graph-choice="${answer}"]`).click();
    await expect(board(page)).toHaveAttribute('data-graph-state', 'found');
    await page.getByRole('button', { name: i === 3 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-graph-summary] li')).toHaveCount(4);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.graph')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="appleOrchard"]')).toBeVisible();
  await expect(page.locator('[data-graph-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('하나 빼기, 틀린 줄만 비우고 줄 세우기, 두 번 틀리면 같이 채우기', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openGraph(page);
  await expect(page.locator('[data-graph-pile="mixed"]')).toBeVisible();
  const { counts, answer } = await round(page);
  expect(counts).toHaveLength(4);
  // 하나 더 넣었다가 뺀다
  await add(page, 0, 2);
  await page.locator('[data-graph-undo]').click();
  await expect(full(page, 0)).toHaveCount(1);
  await add(page, 0, counts[0] - 1);
  // 나머지 줄은 틀리게 채운다. 빈 줄이 있으면 아직 확인할 수 없다
  const off = (n: number) => (n === 6 ? 5 : n + 1);
  await expect(page.locator('[data-graph-check]')).toBeDisabled();
  for (const kind of [1, 2, 3]) await add(page, kind, off(counts[kind]));
  await page.locator('[data-graph-check]').dblclick(); // 연달아 눌러도 한 번 틀린 것
  await expect(page.getByText(en.graph.look)).toBeVisible();
  await expect(page.locator('[data-graph-look]')).toHaveCount(3);
  await expect(full(page, 0)).toHaveCount(counts[0]);
  await expect(full(page, 1)).toHaveCount(0);
  await expect(page.locator('[data-graph-pile="sorted"]')).toBeVisible();
  for (const kind of [1, 2, 3]) await add(page, kind, off(counts[kind]));
  await page.locator('[data-graph-check]').click();
  await expect(board(page)).toHaveAttribute('data-graph-state', 'ask');
  for (const [kind, n] of counts.entries()) await expect(full(page, kind)).toHaveCount(n);
  // 물음도 두 번 틀리면 같이 찾는다
  const values = await page.locator('[data-graph-choice]').evaluateAll((list) => list.map((b) => Number(b.getAttribute('data-graph-choice'))));
  const [first, second] = values.filter((v) => v !== answer);
  await page.locator(`[data-graph-choice="${first}"]`).click();
  await expect(page.locator(`[data-graph-choice="${first}"]`)).toBeDisabled();
  await page.locator(`[data-graph-choice="${second}"]`).click();
  await expect(board(page)).toHaveAttribute('data-graph-state', 'together');
});
