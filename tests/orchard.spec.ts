import { test, expect } from '@playwright/test';
import { seed, makeSave, guide, waitLastButtonEnabled, collectProblems, goToRegion } from './helpers';

// 사과 과수원: 무지개 호수 놀이 2개 다음. 같은 수 묶기, 칸 배열, 곱하기 표시
const LAKE = ['share1', 'double1'] as const;

test('지도: 무지개 호수 놀이 2개를 끝내면 사과 과수원이 열린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['share1'] }) });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('button', { name: /^Apple Orchard/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Apple Orchard/ })).toContainText('Finish 2 games in Rainbow Lake to open it. (1/2)');
});

test('놀이: 같은 수씩 묶기 (바구니를 누르면 2씩 늘어난다)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: [...LAKE] }) });
  const problems = collectProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Apple Orchard/);
  await page.getByRole('button', { name: /Equal Groups/ }).click();
  await expect(guide(page)).toHaveText('Three baskets, with 2 apples in each. Shall we count them together?');
  await page.getByRole('button', { name: 'Next' }).click();
  const basket = page.getByRole('button', { name: 'Count this basket of 2' });
  await expect(basket).toHaveCount(3);
  await basket.first().click();
  await expect(page.getByRole('status', { name: 'Count: 2' })).toBeVisible();
  while (await basket.count()) await basket.first().click();
  await expect(page.getByRole('status', { name: 'Count: 6' })).toBeVisible();
  await expect(guide(page)).toHaveText('Two, four, six! There are 6 apples.');
  await page.getByRole('button', { name: 'Next' }).click();
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: '4', exact: true }).click(); // 바구니 수만 센 실수
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await choices.getByRole('button', { name: '20', exact: true }).click();
  await expect(guide(page)).toHaveText('Yes! There are 20 cookies.');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('img', { name: 'Basket +3' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Apple Pie +1' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('놀이: 칸에 놓기와 곱하기 표시 (한국어)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: [...LAKE] }), locale: 'ko' });
  const problems = collectProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기' }).click();
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^사과 과수원/);
  await page.getByRole('button', { name: /칸에 놓기/ }).click();
  await expect(guide(page)).toHaveText('사과가 두 줄, 한 줄에 세 개씩 있어요. 같이 세어 볼까요?');
  await page.getByRole('button', { name: '다음' }).click();
  const row = page.getByRole('button', { name: '한 줄에 3개, 이 줄 세기' });
  await expect(row).toHaveCount(2);
  while (await row.count()) await row.first().click();
  await expect(page.getByRole('status', { name: '센 수: 6' })).toBeVisible();
  await page.getByRole('button', { name: '뒤로 가기' }).click();
  await page.getByRole('button', { name: '그만하기' }).click();
  await page.getByRole('button', { name: /곱하기 표시/ }).click();
  await expect(page.locator('[data-times-sign]')).toHaveText('2 × 3');
  await expect(guide(page)).toHaveText('바구니 두 개에 사과가 세 개씩 있어요. 이것은 2 × 3이에요.');
  await page.getByRole('button', { name: '다음' }).click();
  const basket = page.getByRole('button', { name: '3개씩인 바구니 세기' });
  await expect(basket).toHaveCount(2);
  await basket.first().click();
  await expect(page.getByRole('status', { name: '센 수: 3' })).toBeVisible();
  expect(problems).toEqual([]);
});
