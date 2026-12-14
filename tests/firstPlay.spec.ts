import { test, expect } from '@playwright/test';
import { seed, makeSave, startApp } from './helpers';

// 처음 오는 아이: 시작하기 한 번으로 사과 세기. 이미 한 아이는 방으로.
test('새 아이는 시작하기 한 번으로 사과 세기 살펴보기에 간다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: /보통|어려움/ })).toHaveCount(0);
  await page.getByRole('button', { name: '시작하기' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('사과 세기');
  await expect(page.getByRole('button', { name: '다음' })).toBeVisible();
});

test('이미 놀이를 끝낸 아이는 시작하기가 내 방으로 간다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'ko' });
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기' }).click();
  await expect(page.getByRole('button', { name: '놀이하기' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('사과 세기');
});

test('첫 놀이를 끝내면 내 방과 마을 지도를 소개한다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기' }).click();
  await page.getByRole('button', { name: '다음' }).click();
  const apple = page.getByRole('button', { name: '이것 세기' });
  while (await apple.count()) await apple.first().click();
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByRole('group', { name: '답 고르기' }).getByRole('button').first().click();
  await expect(page.getByRole('button', { name: '다음' })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByRole('button', { name: '다음' }).click();
  // 해 보기 정답은 사과 세기 처음 판의 17이 아니라 살펴보기와 다른 문제다. 버튼 글을 모두 눌러 맞는 것을 찾는다.
  await page.getByRole('button', { name: '17', exact: true }).click();
  await expect(page.locator('[data-cheer="1"]')).toBeVisible();
  await page.getByRole('button', { name: '끝내기' }).click();
  await expect(page.getByRole('heading', { name: '잘했어요!' })).toBeVisible();
  await expect(page.getByText('모은 것은 내 방에 있어요.')).toBeVisible();
  await expect(page.getByText('마을 지도에서 다른 놀이도 만나요.')).toBeVisible();
  await page.getByRole('button', { name: '내 방 보기' }).click();
  await expect(page.getByRole('button', { name: '놀이하기' })).toBeVisible();
});

test('움직임 줄이기에서는 맞힌 뒤 통통 튐이 없다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const apple = page.getByRole('button', { name: 'Count this one' });
  while (await apple.count()) await apple.first().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button').first().click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: '17', exact: true }).click();
  const motion = await page.locator('[data-cheer-number]').evaluate((el) => getComputedStyle(el).animationName);
  expect(motion === 'none' || motion === '').toBe(true);
});

test('이미 한 아이의 시작하기도 방으로 간다 (도우미)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});
