import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
import { sinoWord } from '../src/features/hearNumber/hearNumber';

// 번호 사과 따기: 사과 과수원 놀이 목록 맨 아래의 덤 놀이
const GAME = GAMES.find((g) => g.id === 'hearNumber')!;
// 스물셋 (화면 코드의 countWord 는 녹음 목록까지 불러와서 검사에서는 못 쓴다)
const nativeWord = (n: number) => ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'][Math.floor(n / 10)] + ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'][n % 10];
const board = (page: Page) => page.locator('[data-hear-board]');
const answer = async (page: Page) => Number(await board(page).getAttribute('data-hear-board'));
const picks = (page: Page) => page.locator('[data-hear-pick]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-hear-pick'))));
const pick = (page: Page, n: number) => page.locator(`[data-hear-pick="${n}"]`).click();
const next = (page: Page, i: number) => page.getByRole('button', { name: i === 4 ? '끝내기' : '다음', exact: true }).click();

test('소리를 끄면 들을 말을 글로 보여 주고, 다섯 개를 찾으면 끝난다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  const problems = collectProblems(page);
  await openBonus(page, GAME);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  const forms = new Set<string>();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-hear-number-progress]')).toHaveAttribute('data-hear-number-progress', String(i + 1));
    const n = await answer(page);
    const form = (await board(page).getAttribute('data-hear-form'))!;
    forms.add(form);
    await expect(page.locator('[data-hear-word]')).toHaveText(form === 'sino' ? sinoWord(n) : nativeWord(n));
    await expect(page.locator('[data-hear-rods]')).toHaveCount(0);
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('hear-number.png') });
    }
    await pick(page, n);
    await expect(board(page)).toHaveAttribute('data-hear-state', 'found');
    await next(page, i);
  }
  expect([...forms].sort()).toEqual(['native', 'sino']);
  await expect(page.locator('[data-hear-summary] li')).toHaveCount(5);
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"hearNumber":{"first":5,"of":5}}');
  expect(await progress()).toBe(before);
  expect(problems).toEqual([]);
});

test('틀리면 10막대와 낱개를 보여 주고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, GAME);
  const n = await answer(page);
  const wrong = (await picks(page)).filter((x) => x !== n);
  expect(wrong).toContain((n % 10) * 10 + Math.floor(n / 10));
  await pick(page, wrong[0]);
  await expect(page.locator(`[data-hear-pick="${wrong[0]}"]`)).toBeDisabled();
  await expect(page.locator('[data-hear-rods]')).toHaveAttribute('data-hear-rods', `${Math.floor(n / 10)}:${n % 10}`);
  await expect(page.getByText(ko.hearNumber.hint.replace('{t}', String(Math.floor(n / 10))).replace('{o}', String(n % 10)))).toBeVisible();
  await pick(page, wrong[1]);
  await expect(board(page)).toHaveAttribute('data-hear-state', 'together');
});
