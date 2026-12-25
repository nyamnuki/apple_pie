import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import { answer, type RulerRound } from '../src/features/ruler/ruler';

// 자로 길이 재기: 바람 언덕 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'ruler')!;
const at = (stage: number) => ({ ...GAME, stage });
const board = (page: Page) => page.locator('[data-ruler-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-ruler-board'))!) as RulerRound;
const pick = (page: Page, i: number) => page.locator(`[data-ruler-pick="${i}"]`);

test('길이를 다섯 번 알아내면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, at(1));
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-ruler-progress]')).toHaveAttribute('data-ruler-progress', String(i + 1));
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('ruler.png') });
    }
    const r = await now(page);
    expect(r.start).toBeGreaterThan(0); // 0에 맞추지 않은 물건
    await pick(page, answer(r)).click();
    await expect(board(page)).toHaveAttribute('data-ruler-state', 'found');
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  await expect(page.locator('[data-ruler-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.ruler')))!)).toEqual({ stage: 2 });
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('두 리본의 차이: 틀리면 더 긴 곳만 한 칸씩 세어 보여 주고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(2));
  const r = await now(page);
  const wrong = r.picks.filter((n) => n !== answer(r));
  await expect(page.getByText(ko.ruler.askMore)).toBeVisible();
  await expect(page.locator('[data-ruler-hop]')).toHaveCount(0);
  await pick(page, wrong[0]).click();
  await expect(page.getByText(ko.ruler.hintMore)).toBeVisible();
  await expect(page.locator('[data-ruler-hop]')).toHaveCount(answer(r));
  await expect(pick(page, wrong[0])).toBeDisabled();
  await pick(page, wrong[1]).click();
  await expect(board(page)).toHaveAttribute('data-ruler-state', 'together');
});

test('힌트를 누르면 1cm씩 뛴 자국과 번호가 나온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, at(0));
  const r = await now(page);
  await page.locator('[data-hint-button]').click();
  await expect(page.getByText(ko.ruler.hint)).toBeVisible();
  await expect(page.locator('[data-ruler-hop]')).toHaveCount(r.len);
});

test('아주 큰 글씨에서도 두 자리 보기의 cm 가 잘리지 않는다', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  // 지난번에 못 맞힌 문제로 두 자리 보기가 있는 것을 남겨 둔다 (bonus/missed.ts): 다섯 판 가운데 한 번은 나온다
  await context.addInitScript(() => localStorage.setItem('mathTown.bonusMissed', JSON.stringify({ ruler: { stage: 0, list: [{ thing: 'pencil', start: 0, len: 10, other: 0, picks: [9, 10, 11, 12] }] } })));
  await openBonus(page, at(0), { textSize: 'xlarge' });
  let seen = 0;
  for (let i = 0; i < 5; i++) {
    const r = await now(page);
    if (r.picks.some((n) => n >= 10)) seen++;
    const cut = await page.locator('[data-ruler-pick]').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.getAttribute('aria-label')));
    expect(cut).toEqual([]);
    await pick(page, answer(r)).click();
    await page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();
  }
  expect(seen).toBeGreaterThan(0);
});
