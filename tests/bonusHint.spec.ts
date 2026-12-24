import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 보너스 놀이의 힌트 단추: 틀리기 전에 스스로 도움을 청할 수 있고, 청한 판은 '한 번에 맞힘'으로 세지 않는다
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1'];

async function open(page: Page, context: BrowserContext, region: RegExp, button: string, key: string, stage: number) {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await context.addInitScript(
    ([k, s]) => {
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
      if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, JSON.stringify({ stage: s }));
    },
    [key, stage] as const,
  );
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, region);
  await page.locator(`${button} button`).first().click();
}
const hint = (page: Page) => page.getByRole('button', { name: '힌트 보기' });
const talk = (page: Page) => page.locator('[aria-live="polite"]').first();
const stageOf = (page: Page, key: string) => page.evaluate((k) => (JSON.parse(localStorage.getItem(k)!) as { stage: number }).stage, key);

test('저울 맞추기: = 의 뜻과 왼쪽을 더한 수를 보여 주고, 힌트로만 풀면 단계가 오르지 않는다', async ({ page, context }, info) => {
  await open(page, context, /^수정 동굴/, '[data-balance-open]', 'mathTown.balance', 1);
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-balance-progress="${i}"]`)).toBeVisible();
    await expect(page.locator('[data-balance-total]')).toHaveCount(0);
    const [l, r] = (await page.locator('[data-balance-equation]').textContent())!.split('=');
    const total = l.split('+').reduce((n, x) => n + Number(x), 0);
    await hint(page).click();
    await expect(talk(page)).toHaveText(ko.balance.meaning);
    await expect(page.locator('[data-balance-total]')).toHaveAttribute('data-balance-total', String(total));
    await expect(hint(page)).toHaveCount(0);
    if (i === 1) await page.screenshot({ path: info.outputPath('hint-balance.png') });
    await page.locator(`[data-balance-choice="${total - Number(r.split('+')[0])}"]`).click();
    await page.locator('main button').last().click();
  }
  await expect(page.locator('[data-balance-summary]')).toBeVisible();
  expect(await stageOf(page, 'mathTown.balance')).toBe(0);
});

test('숫자판 빈칸: 규칙을 말해 주고 옆과 위아래 수를 짚어 준다', async ({ page, context }, info) => {
  await open(page, context, /^바람 언덕/, '[data-board-open]', 'mathTown.numberBoard', 0);
  await expect(page.locator('[data-board-lit]')).toHaveCount(0);
  await hint(page).click();
  await expect(talk(page)).toHaveText(ko.numberBoard.rule);
  expect(await page.locator('[data-board-lit]').count()).toBeGreaterThan(0);
  await expect(hint(page)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('hint-board.png') });
});

test('별 걸기: 가운데 수를 보여 주고, 가운데가 이미 있으면 눈금을 모두 보여 준다', async ({ page, context }, info) => {
  await open(page, context, /^달빛 숲/, '[data-star-open]', 'mathTown.starLine', 1); // 10까지, 가운데 눈금 없음
  await expect(page.locator('[data-star-tick]')).toHaveCount(2);
  await hint(page).click();
  await expect(page.locator('[data-star-tick="5"]')).toBeVisible();
  await expect(hint(page)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('hint-star.png') });
  await page.evaluate(() => localStorage.setItem('mathTown.starLine', JSON.stringify({ stage: 0 }))); // 가운데 눈금이 있는 단계
  await page.goBack();
  await page.locator('[data-star-open] button').first().click();
  await expect(page.locator('[data-star-tick]')).toHaveCount(3);
  await hint(page).click();
  await expect(page.locator('[data-star-tick]')).toHaveCount(11);
});

test('짝 찾아 10 만들기: 먼저 누를 카드, 그다음 짝 카드에 별이 붙는다', async ({ page, context }, info) => {
  await open(page, context, /^햇살 들판/, '[data-ten-open]', 'mathTown.tenPairs', 1);
  const star = page.locator('[data-ten-star]');
  await expect(star).toHaveCount(0);
  await hint(page).click();
  await expect(star).toHaveCount(1);
  await expect(talk(page)).toHaveText(ko.tenPairs.star);
  await expect(hint(page)).toHaveCount(0);
  const a = Number(await star.getAttribute('data-ten-card'));
  await star.click();
  await expect(star).toHaveCount(0);
  await hint(page).click();
  await expect(star).toHaveAttribute('data-ten-card', String(10 - a));
  await page.screenshot({ path: info.outputPath('hint-ten.png') });
  await star.click();
  await expect(page.locator('[data-ten-equation]')).toHaveText(`${a} + ${10 - a} = 10`);
  await expect(hint(page)).toBeVisible(); // 다음 짝에서도 청할 수 있다
});
