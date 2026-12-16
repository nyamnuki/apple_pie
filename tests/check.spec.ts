import { test, expect } from '@playwright/test';
import { seed, makeSave, playCountingApples, startApp } from './helpers';
import { answerOf } from '../src/features/math/answers';
import { getLesson } from '../src/data/math/lessons';
import { itemNameKey } from '../src/data/math/items';
import { translate } from '../src/i18n/translate';
import { CHECK_LESSONS } from '../src/features/check/check';
import type { MathAnswer } from '../src/types/math';

const label = (answer: MathAnswer) => (typeof answer === 'number' ? String(answer) : translate('en', itemNameKey(answer as 'apple')));

test('고른 시작 마을은 놀이를 안 해도 열린다', async ({ page, context }) => {
  const save = makeSave({ completedLessons: ['counting1'] });
  await seed(context, { save: { ...save, schemaVersion: 4, game: { ...save.game, startRegion: 'moonlightForest' } } });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Moonlight Forest/ })).toHaveAccessibleName(/games finished/);
  await expect(page.getByRole('button', { name: /^Crystal Cave/ })).toHaveAttribute('data-locked', '');
});

test('첫 놀이 뒤 짧은 확인에서 네 문제를 맞히면 달빛 숲이 열린다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await playCountingApples(page, false);
  await page.getByRole('button', { name: /Yes, I/ }).click();
  await page.getByRole('button', { name: /Yes, I/ }).click();
  await expect(page.getByText('1 / 4')).toBeVisible();
  for (const id of CHECK_LESSONS) {
    const answer = label(answerOf(getLesson(id).apply));
    await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: new RegExp(`^${answer}$`, 'i') }).click();
    await page.getByRole('button', { name: id === 'measure1' ? 'See how it went' : 'Next', exact: true }).click();
  }
  await expect(page.getByText('Moonlight Forest is open.')).toBeVisible();
  await page.getByRole('button', { name: 'See the map' }).click();
  await expect(page.getByRole('button', { name: /^Moonlight Forest/ })).toHaveAccessibleName(/games finished/);
});
