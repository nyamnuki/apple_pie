import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';

// 보너스 놀이에서 한 번에 못 맞힌 문제는 '한 번 더'의 새 5판에 다시 나온다 (첫 판은 아니다)
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1'];

const equation = async (page: Page) => {
  const text = (await page.locator('[data-balance-equation]').textContent())!.replace(/\s/g, '');
  const [l, r] = text.split('=');
  const known = Number(r.split('+')[0]);
  return { id: `${l}=${known}`, answer: l.split('+').reduce((n, x) => n + Number(x), 0) - known };
};

test('저울 맞추기: 틀린 식이 한 번 더 할 때 다시 나온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (!localStorage.getItem('mathTown.balance')) localStorage.setItem('mathTown.balance', JSON.stringify({ stage: 1 }));
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^수정 동굴/);
  await page.locator('[data-balance-open] button').first().click();

  const play = async (wrongAt: number[]) => {
    const seen: string[] = [];
    for (let i = 1; i <= 5; i++) {
      await expect(page.locator(`[data-balance-progress="${i}"]`)).toBeVisible();
      const { id, answer } = await equation(page);
      seen.push(id);
      if (wrongAt.includes(i)) {
        const choices = await page.locator('[data-balance-choice]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-balance-choice'))));
        await page.locator(`[data-balance-choice="${choices.find((c) => c !== answer)}"]`).click();
      }
      await page.locator(`[data-balance-choice="${answer}"]`).click();
      await page.locator('main button').last().click();
    }
    await expect(page.locator('[data-balance-summary]')).toBeVisible();
    return seen;
  };
  const first = await play([2, 4]); // 3판은 한 번에: 같은 단계에 머문다
  // 끝까지 한 보너스 놀이는 하루 마무리 화면에 쓰려고 오늘 기록에 적힌다
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('mathTown.dayLog')!) as { bonus: string[] }).bonus)).toEqual(['balance']);
  await page.getByRole('button', { name: '한 번 더' }).click();
  const second = await play([]);
  for (const id of [first[1], first[3]]) expect(second).toContain(id);
  expect([first[1], first[3]]).not.toContain(second[0]);
});
