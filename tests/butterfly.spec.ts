import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import { mirrored, type WingRound } from '../src/features/butterfly/butterfly';

// 나비 날개 똑같이: 달빛 숲 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'butterfly')!;
const board = (page: Page) => page.locator('[data-wing-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-wing-board'))!) as WingRound;
const cell = (page: Page, i: number) => page.locator(`[data-wing-cell="${i}"]`);
const fill = async (page: Page, want: readonly number[]) => {
  for (const [i, m] of want.entries()) for (let k = 0; k < m; k++) await cell(page, i).click();
};
const check = (page: Page) => page.locator('[data-wing-check]').click();
const next = (page: Page, i: number) => page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();

test('다섯 번 똑같이 꾸미면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, { ...GAME, stage: 1 } as unknown as typeof GAME);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-butterfly-progress]')).toHaveAttribute('data-butterfly-progress', String(i + 1));
    await expect(page.locator('[data-wing-check]')).toBeDisabled();
    await fill(page, mirrored(await now(page)));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('butterfly.png') });
    }
    await check(page);
    await expect(board(page)).toHaveAttribute('data-wing-state', 'found');
    await next(page, i);
  }
  await expect(page.locator('[data-wing-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.butterfly')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('그대로 옮기면 다른 칸을 알려 주고, 두 번 틀리면 같이 채운다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, GAME); // 물에 비친 모습
  await expect(page.getByText(ko.butterfly.askWater)).toBeVisible();
  const r = await now(page);
  await fill(page, r.marks);
  const want = mirrored(r);
  await page.locator('[data-wing-check]').dblclick(); // 연달아 눌러도 한 번 틀린 것
  await expect(page.getByText(ko.butterfly.look)).toBeVisible();
  await expect(page.locator('[data-wing-off]')).toHaveCount(want.filter((m, i) => m !== r.marks[i]).length);
  await expect(page.locator('[data-wing-check]')).toBeDisabled();
  await page.locator('[data-wing-off]').first().click();
  // 아직 다른 칸이 남아 있다 (두 칸 넘게 달랐다)
  await check(page);
  await expect(board(page)).toHaveAttribute('data-wing-state', 'together');
  expect(await page.locator('[data-wing-mark]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-wing-mark'))))).toEqual(want);
});

test('힌트는 한 칸을 맞게 채워 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, { ...GAME, stage: 0 } as unknown as typeof GAME);
  const want = mirrored(await now(page));
  await page.locator('[data-hint-button]').click();
  await expect(page.getByText(ko.butterfly.hint)).toBeVisible();
  const at = want.findIndex((m) => m > 0);
  await expect(cell(page, at)).toHaveAttribute('data-wing-mark', '1');
  await expect(page.locator('[data-wing-cell][data-wing-mark="1"]')).toHaveCount(1);
});
