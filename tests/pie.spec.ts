import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import type { PieRound } from '../src/features/pie/pie';

// 파이 똑같이 나누기: 무지개 호수 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'pie')!;
const at = (stage: number) => ({ ...GAME, stage });
const board = (page: Page) => page.locator('[data-pie-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-pie-board'))!) as PieRound;
const pick = (page: Page, i: number) => page.locator(`[data-pie-pick="${i}"]`);

test('똑같이 나눈 파이를 다섯 번 찾으면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, at(1));
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-pie-progress]')).toHaveAttribute('data-pie-progress', String(i + 1));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('pie.png') });
    }
    const r = await now(page);
    await expect(page.getByText(ko.pie.ask[r.ask])).toBeVisible();
    await pick(page, r.right).click();
    await expect(board(page)).toHaveAttribute('data-pie-state', 'found');
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  await expect(page.locator('[data-pie-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.pie')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('반만 남은 파이: 틀리면 가운데에 줄을 긋고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(2));
  const r = await now(page);
  const wrong = [0, 1, 2, 3].filter((i) => i !== r.right);
  await expect(page.getByText(ko.pie.ask.half)).toBeVisible();
  await pick(page, wrong[0]).click();
  await expect(page.getByText(ko.pie.hintHalf)).toBeVisible();
  await expect(board(page)).toHaveAttribute('data-pie-hinted', '');
  await expect(pick(page, wrong[0])).toBeDisabled();
  await pick(page, wrong[1]).click();
  await expect(board(page)).toHaveAttribute('data-pie-state', 'together');
});

test('힌트를 누르면 조각을 벌려 크기를 견주게 한다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(0));
  await expect(board(page)).not.toHaveAttribute('data-pie-hinted', '');
  await page.locator('[data-hint-button]').click();
  await expect(page.getByText(ko.pie.hint)).toBeVisible();
  await expect(board(page)).toHaveAttribute('data-pie-hinted', '');
});
