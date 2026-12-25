import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import { answer, pieceId, type TableRound } from '../src/features/table/table';

// 그림 표 채우기: 도토리 마을 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'table')!;
const at = (stage: number) => ({ ...GAME, stage }) as unknown as typeof GAME;
const board = (page: Page) => page.locator('[data-table-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-table-board'))!) as TableRound;
const pick = (page: Page, id: string) => page.locator(`[data-table-pick="${id}"]`);

test('다섯 번 빈칸을 채우면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, at(1));
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-table-progress]')).toHaveAttribute('data-table-progress', String(i + 1));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('table.png') });
    }
    await pick(page, pieceId(answer(await now(page)))).click();
    await expect(board(page)).toHaveAttribute('data-table-state', 'found');
    await expect(page.locator('[data-table-blank="filled"]')).toBeVisible();
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  await expect(page.locator('[data-table-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.table')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('틀리면 같은 줄과 칸을 밝히고, 두 번 틀리면 같이 채운다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(2));
  const r = await now(page);
  const wrong = r.picks.map(pieceId).filter((id) => id !== pieceId(answer(r)));
  await pick(page, wrong[0]).click();
  await expect(page.getByText(ko.table.hintOnce)).toBeVisible();
  await expect(page.locator('[data-table-lit]')).toHaveCount(4); // 3×3에서 같은 줄 둘, 같은 칸 둘
  await expect(pick(page, wrong[0])).toBeDisabled();
  await pick(page, wrong[1]).click();
  await expect(board(page)).toHaveAttribute('data-table-state', 'together');
});

test('힌트를 누르면 같은 줄과 칸이 밝아진다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(0));
  await expect(page.locator('[data-table-lit]')).toHaveCount(0);
  await page.locator('[data-hint-button]').click();
  await expect(page.getByText(ko.table.hint)).toBeVisible();
  await expect(page.locator('[data-table-lit]')).toHaveCount(3); // 2×3에서 같은 줄 둘, 같은 칸 하나
});
