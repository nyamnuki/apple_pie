import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import { answer, stepOf, type TrainRound } from '../src/features/train/train';

// 사과 기차: 사과 과수원 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'train')!;
const at = (stage: number) => ({ ...GAME, stage });
const board = (page: Page) => page.locator('[data-train-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-train-board'))!) as TrainRound;
const pick = (page: Page, i: number) => page.locator(`[data-train-pick="${i}"]`);

test('기차 다섯 대를 채우면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, at(1));
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-train-progress]')).toHaveAttribute('data-train-progress', String(i + 1));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('train.png') });
    }
    const r = await now(page);
    await expect(page.locator('[data-train-car="?"]')).toHaveCount(1);
    await pick(page, answer(r)).click();
    await expect(board(page)).toHaveAttribute('data-train-state', 'found');
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  await expect(page.locator('[data-train-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.train')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('힌트를 누르면 칸 사이에 얼마나 바뀌는지 나오고, 두 번 틀리면 같이 찾아 규칙을 말해 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(2));
  const r = await now(page);
  const step = stepOf(r);
  await expect(page.locator('[data-train-hop]')).toHaveCount(0);
  await page.locator('[data-hint-button]').click();
  await expect(page.getByText(ko.train.hint)).toBeVisible();
  await expect(page.locator('[data-train-hop]')).toHaveCount(4);
  await expect(page.locator('[data-train-hop]').first()).toHaveText(`${step > 0 ? '+' : '-'}${Math.abs(step)}`);
  const wrong = r.picks.filter((n) => n !== answer(r));
  await pick(page, wrong[0]).click();
  await expect(pick(page, wrong[0])).toBeDisabled();
  await pick(page, wrong[1]).click();
  await expect(board(page)).toHaveAttribute('data-train-state', 'together');
  await expect(page.locator('[data-train-car="?"]')).toHaveCount(0);
  await expect(page.getByText((step > 0 ? ko.train.up : ko.train.down).replace('{n}', String(Math.abs(step))))).toBeVisible();
});
