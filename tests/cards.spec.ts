import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import { answer, madeOf, type CardsRound } from '../src/features/cards/cards';

// 숫자 카드로 수 만들기: 햇살 들판 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'cards')!;
const at = (stage: number) => ({ ...GAME, stage });
const board = (page: Page) => page.locator('[data-cards-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-cards-board'))!) as CardsRound;
const card = (page: Page, n: number) => page.locator(`[data-cards-pick="${n}"]`);
const slot = (page: Page, i: number) => page.locator('[data-cards-slot]').nth(i);
const check = (page: Page) => page.locator('[data-cards-check]');
const make = async (page: Page, n: number) => {
  await card(page, Math.floor(n / 10)).click();
  await card(page, n % 10).click();
};

test('수 다섯 개를 만들면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, at(1));
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-cards-progress]')).toHaveAttribute('data-cards-progress', String(i + 1));
    const r = await now(page);
    await expect(check(page)).toBeDisabled();
    await make(page, answer(r));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('cards.png') });
    }
    await check(page).click();
    await expect(board(page)).toHaveAttribute('data-cards-state', 'found');
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  await expect(page.locator('[data-cards-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.cards')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('놓은 카드는 눌러서 되돌리고, 틀리면 고친 뒤에만 다시 확인한다. 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(2));
  const r = await now(page);
  const right = answer(r);
  const wrong = madeOf(r.cards).filter((n) => Math.floor(n / 10) !== Math.floor(right / 10));
  await make(page, wrong[0]);
  await slot(page, 0).click();
  await expect(slot(page, 0)).toHaveAttribute('data-cards-slot', '');
  await expect(check(page)).toBeDisabled();
  await card(page, Math.floor(wrong[0] / 10)).click();
  await check(page).click();
  await expect(check(page)).toBeDisabled();
  await expect(page.getByText(ko.cards.hint[r.goal].replaceAll('{target}', String(r.target)))).toBeVisible();
  await slot(page, 1).click();
  await slot(page, 0).click();
  await make(page, wrong[1]);
  await check(page).click();
  await expect(board(page)).toHaveAttribute('data-cards-state', 'together');
  await expect(slot(page, 0)).toHaveAttribute('data-cards-slot', String(Math.floor(right / 10)));
  await expect(slot(page, 1)).toHaveAttribute('data-cards-slot', String(right % 10));
});

test('0은 맨 앞에 놓이지 않고 까닭을 말해 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  // 지난번에 못 맞힌 문제로 0이 든 문제를 하나 남겨 둔다 (bonus/missed.ts): 다섯 판 가운데 한 번은 나온다
  await context.addInitScript(() => localStorage.setItem('mathTown.bonusMissed', JSON.stringify({ cards: { stage: 1, list: [{ goal: 'small', target: 0, cards: [3, 0, 5] }] } })));
  await openBonus(page, at(1));
  for (let i = 0; i < 5; i++) {
    const r = await now(page);
    if (r.cards.includes(0)) {
      await card(page, 0).click();
      await expect(page.getByText(ko.cards.zero)).toBeVisible();
      await expect(slot(page, 0)).toHaveAttribute('data-cards-slot', '');
      return;
    }
    await make(page, answer(r));
    await check(page).click();
    await page.getByRole('button', { name: '다음', exact: true }).click();
  }
  throw new Error('0이 든 문제가 없다');
});
