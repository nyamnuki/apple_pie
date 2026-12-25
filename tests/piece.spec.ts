import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';

// 빠진 조각 찾기: 수정 동굴 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'piece')!;
const board = (page: Page) => page.locator('[data-piece-board]');
const right = async (page: Page) => Number(await board(page).getAttribute('data-piece-board'));
const pick = (page: Page, i: number) => page.locator(`[data-piece-pick="${i}"]`);

test('다섯 번 조각을 찾으면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, { ...GAME, stage: 1 });
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-piece-progress]')).toHaveAttribute('data-piece-progress', String(i + 1));
    await expect(page.locator('[data-piece-pick]')).toHaveCount(4);
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('piece.png') });
    }
    await pick(page, await right(page)).click();
    await expect(board(page)).toHaveAttribute('data-piece-state', 'found');
    await expect(page.getByText(ko.piece.exact)).toBeVisible();
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  await expect(page.locator('[data-piece-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.piece')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('돌아간 조각: 힌트를 누르면 모두 돌려 주고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, GAME);
  await expect(page.getByText(ko.piece.askTurn)).toBeVisible();
  await expect(board(page)).toHaveAttribute('data-piece-turn', 'turned');
  await page.locator('[data-hint-button]').click();
  await expect(page.getByText(ko.piece.hintTurn)).toBeVisible();
  await expect(board(page)).toHaveAttribute('data-piece-turn', 'straight');
  const answer = await right(page);
  const wrong = [0, 1, 2, 3].filter((i) => i !== answer);
  await pick(page, wrong[0]).click();
  await expect(pick(page, wrong[0])).toBeDisabled();
  await pick(page, wrong[1]).click();
  await expect(board(page)).toHaveAttribute('data-piece-state', 'together');
});
