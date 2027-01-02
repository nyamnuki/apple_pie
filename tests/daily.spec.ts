import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, guide } from './helpers';
import { dailyLesson } from '../src/features/daily/daily';
import { answerOf } from '../src/features/math/answers';

// 오늘의 문제: 내 방의 작은 단추 → 한 문제 → 도장 → 내 방으로 (2026-12-18 지도에서 내 방으로 옮김)
test('오늘의 문제를 풀면 도장을 받고, 내 방에 오늘 푼 것으로 보인다', async ({ page, context }) => {
  const day = new Date(2026, 9, 26, 10, 0);
  await page.clock.setFixedTime(day);
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'addition1'] }) });
  const lesson = dailyLesson(day, ['counting1', 'addition1'])!;
  const right = String(answerOf(lesson.apply));
  const wrong = String(lesson.applyChoices.find((c) => String(c) !== right));

  await page.goto('/');
  await startApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Woodland Room');
  await expect(page.locator('[data-daily]')).toHaveAccessibleName("Today's puzzle");
  await page.getByRole('button', { name: /^Today's puzzle/ }).click();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>daily');
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: wrong, exact: true }).click();
  await expect(guide(page)).toHaveText(/^Let's try another way!/); // 틀리면 힌트
  await choices.getByRole('button', { name: right, exact: true }).click();
  await expect(page.getByText('Puzzle stamps: 1')).toBeVisible();
  await expect(page.getByText('Stamps to go for a golden acorn: 2')).toBeVisible();
  await expect(page.locator('[data-stamp-card] [data-stamped]')).toHaveCount(1); // 도장 판: 3칸 중 1칸
  await page.getByRole('button', { name: 'Back to my room' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Woodland Room');
  await expect(page.locator('[data-daily]')).toHaveAccessibleName(/Solved today\./);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('[data-daily]')).toHaveCount(0); // 지도에는 더 이상 없다 (지도를 크게)
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.save')!).game.dailyDone)).toEqual(['2026-10-26']);
});

test('끝낸 놀이가 없으면 오늘의 문제 버튼이 없다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Woodland Room');
  await expect(page.getByRole('button', { name: /^Today's puzzle/ })).toHaveCount(0);
});

test('도장 3개째에 황금 도토리 선물', async ({ page, context }) => {
  const day = new Date(2026, 9, 26, 10, 0);
  await page.clock.setFixedTime(day);
  const save = makeSave({ completedLessons: ['counting1'] });
  await seed(context, { save: { ...save, game: { ...save.game, dailyDone: ['2026-10-20', '2026-10-21'] } } });
  const lesson = dailyLesson(day, ['counting1'])!;
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^Today's puzzle/ }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: String(answerOf(lesson.apply)), exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'A gift for 3 stamps:' })).toBeVisible();
  if (process.env.SHOT_DIR) await page.waitForTimeout(800).then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/daily-golden.png` }));
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.save')!).game.resources.goldenAcorn)).toBe(1);
});

test('연속 기록은 보이지 않는다: 며칠째인지 대신 모은 도장 수만 (끊겨도 잃는 것이 없게)', async ({ page, context }) => {
  const day = new Date(2026, 9, 26, 10, 0);
  await page.clock.setFixedTime(day);
  const save = makeSave({ completedLessons: ['counting1'] });
  await seed(context, { save: { ...save, game: { ...save.game, dailyDone: ['2026-10-24', '2026-10-25'] } } });
  await page.goto('/');
  await startApp(page);
  await expect(page.locator('[data-daily]')).toHaveAccessibleName("Today's puzzle");
  await expect(page.locator('main')).not.toContainText(/in a row/i);
  await page.getByRole('button', { name: /^Today's puzzle/ }).click();
  const lesson = dailyLesson(day, ['counting1'])!;
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: String(answerOf(lesson.apply)), exact: true }).click();
  await expect(page.getByText('Puzzle stamps: 3')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/in a row|streak/i);
});
