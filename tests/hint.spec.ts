import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, guide, waitLastButtonEnabled, answersFor } from './helpers';
import { dailyLesson } from '../src/features/daily/daily';
import { answerOf } from '../src/features/math/answers';

// 힌트 단추: 틀리기 전에도 아이가 스스로 다음 힌트를 본다 (찍어서 맞히는 대신 도움을 청하게)
test('놀이 해 보기에서 힌트 단추: 다른 방법 말 없이 힌트 1, 맞혀도 한 번에 맞힘 칭찬은 아니다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  const { firstPredict, apply } = answersFor('counting1');
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await expect(page.getByRole('button', { name: 'Show a hint' })).toHaveCount(0); // 살펴보기에는 없다
  await page.getByRole('button', { name: 'Next' }).click();
  const apple = page.getByRole('button', { name: 'Count this one' });
  while (await apple.count()) await apple.first().click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: firstPredict, exact: true }).click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click(); // 해 보기

  await page.getByRole('button', { name: 'Show a hint' }).click();
  // 힌트 1 (물건 이름은 판마다 다르다), 앞에 '다른 방법으로' 말이 붙지 않는다
  await expect(guide(page)).toHaveText(/^Look carefully\. Did you count .+ just once\?$/);
  await expect(choices.getByRole('button', { disabled: true })).toHaveCount(0); // 틀린 답으로 지워진 것이 없다
  await choices.getByRole('button', { name: apply, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Show a hint' })).toHaveCount(0); // 맞힌 뒤에는 없다
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('You kept trying. That is how we learn!')).toBeVisible();
});

test('오늘의 문제 힌트 단추: 두 번 누르면 직접 해 보기라 답이 잠긴다', async ({ page, context }) => {
  const day = new Date(2026, 9, 26, 10, 0);
  await page.clock.setFixedTime(day);
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'addition1'] }) });
  const lesson = dailyLesson(day, ['counting1', 'addition1'])!;
  const right = String(answerOf(lesson.apply));
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^Today's puzzle/ }).click();
  const choices = page.getByRole('group', { name: 'Answer choices' });
  const before = await guide(page).textContent();
  const hint = page.getByRole('button', { name: 'Show a hint' });
  await hint.click();
  await expect(guide(page)).not.toHaveText(before ?? '');
  await expect(guide(page)).not.toHaveText(/^Let's try another way!/);
  await hint.click();
  await expect(hint).toHaveCount(0);
  await expect(choices.getByRole('button', { disabled: false })).toHaveCount(0);
  await expect(choices.getByRole('button', { name: right, exact: true })).toBeDisabled();
});
