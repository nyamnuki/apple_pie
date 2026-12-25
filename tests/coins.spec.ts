import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { MAX_COINS, fewest, kindsOf } from '../src/features/coins/coins';

// 동전으로 딱 맞게: 수정 동굴 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.coins', JSON.stringify({ stage: s }));
  }, stage);

async function openCoins(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Crystal Cave/);
  await page.locator('[data-coins-open]').getByRole('button', { name: new RegExp(en.coins.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.coins.title);
}
const board = (page: Page) => page.locator('[data-coins-board]');
const price = async (page: Page) => Number(await page.locator('[data-coins-price]').getAttribute('data-coins-price'));
const put = async (page: Page, coins: number[]) => {
  for (const c of coins) await page.locator(`[data-coin-add="${c}"]`).click();
};
const check = (page: Page) => page.locator('[data-coins-check]').click();

test('다섯 번 만들면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openCoins(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>coins');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-coins-progress]')).toHaveAttribute('data-coins-progress', String(i + 1));
    await expect(page.locator('[data-coins-check]')).toBeDisabled(); // 아무것도 안 넣고는 확인하지 않는다
    await put(page, fewest(await price(page), kindsOf(0)));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    await check(page);
    await expect(board(page)).toHaveAttribute('data-coins-board', 'found');
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-coins-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.coins')))!)).toEqual({ stage: 1 });
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"coins":{"first":5,"of":5}}'); // 어른 화면에 보여 줄 지난번 결과
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="crystalCave"]')).toBeVisible();
  await expect(page.locator('[data-coins-open] [data-bonus-played]')).toBeVisible();
  // 한 번 끝까지 했으면 보기 없이 바로 시작한다
  await page.locator('[data-coins-open] button').first().click();
  await expect(page.locator('[data-coins-board]')).toBeVisible();
  await expect(page.locator('[data-example]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('모자라거나 많으면 알려 주고 합을 보여 주며, 두 번 틀리면 같이 만든다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  await openCoins(page);
  await expect(page.locator('[data-coins-total]')).toHaveCount(0);
  await put(page, [10]);
  await page.locator('[data-coins-check]').dblclick(); // 연달아 눌러도 한 번 틀린 것
  await expect(page.getByText(en.coins.under)).toBeVisible();
  await expect(page.locator('[data-coins-total]')).toHaveAttribute('data-coins-total', '10');
  // 뺀 동전은 합에서도 빠진다
  await page.locator('[data-coin-back]').click();
  await expect(page.locator('[data-coins-total]')).toHaveAttribute('data-coins-total', '0');
  await put(page, [50, 50, 50]);
  await page.screenshot({ path: info.outputPath('coins.png') });
  await check(page); // 두 번째: 150원은 언제나 많다
  await expect(board(page)).toHaveAttribute('data-coins-board', 'together');
  await expect(page.locator('[data-coins-total]')).toHaveAttribute('data-coins-total', String(await price(page)));
});

test('다른 동전으로 만들어도 맞고, 접시가 가득 차면 더 큰 동전을 쓰라고 한다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  await openCoins(page);
  const p = await price(page);
  const tens = Array<number>(MAX_COINS).fill(10);
  if (p <= 120) {
    await put(page, tens.slice(0, p / 10)); // 모두 10원으로
  } else {
    await put(page, [...tens, 10]);
    await expect(page.getByText(en.coins.full)).toBeVisible();
    await expect(page.locator('[data-coins-board] [data-coin]')).toHaveCount(MAX_COINS);
    for (let i = 0; i < 5; i++) await page.locator('[data-coin-back]').click();
    await put(page, [50, ...tens.slice(0, (p - 120) / 10)]);
  }
  await check(page);
  await expect(board(page)).toHaveAttribute('data-coins-board', 'found');
});

test('지난번에 못 맞힌 문제가 다음에 열 때 첫 문제 뒤에 한 번 섞여 나온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  // 이 단계에서 새로는 나오지 않는 값(150원)으로 적어 두어 섞인 것을 알아본다
  await context.addInitScript(() => {
    if (!localStorage.getItem('mathTown.bonusMissed')) localStorage.setItem('mathTown.bonusMissed', JSON.stringify({ coins: { stage: 1, list: [{ price: 150, item: 'apple' }] } }));
  });
  await openCoins(page);
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusMissed'))).toBe('{}'); // 꺼내면서 지운다
  const prices: number[] = [];
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-coins-progress]')).toHaveAttribute('data-coins-progress', String(i + 1));
    prices.push(await price(page));
    await put(page, fewest(prices[i], kindsOf(1)));
    await check(page);
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  expect(prices.filter((p) => p === 150)).toHaveLength(1);
  expect(prices[0]).not.toBe(150);
});
