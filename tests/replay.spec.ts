import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, guide, waitLastButtonEnabled, answersFor, collectProblems, goToRegion, playCountingApples, readSave, savedStats } from './helpers';
import { sceneKey } from '../src/features/math/variation';
import { answerOf, sceneVars } from '../src/features/math/answers';
import { getLesson } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';
import type { MathScene } from '../src/types/math';

// 다시 할 때 (물건까지 바뀌는 문제): 수만이 아니라 물건·많은 쪽도 바뀌고, 문장과 답 버튼 이름이 그 장면을 따른다
test('다시 하면 물건도 바뀌고 문장·답 버튼이 그 물건 이름을 쓴다 (비교, 4번째 판)', async ({ page, context }) => {
  const { lesson } = answersFor('comparing1', 3);
  // 이 판의 물건과 문장 (판 번호로 정해진다)
  const words = (scene: MathScene) => sceneVars(scene, String, (k) => translate('en', k));
  const first = words(lesson.predict);
  const last = words(lesson.apply);
  expect([last.itemA, last.itemB]).not.toEqual([words(getLesson('comparing1').apply).itemA, words(getLesson('comparing1').apply).itemB]);
  await seed(context, { save: makeSave({ lessonStats: { comparing1: { plays: 3, firstTry: 3, hints: 0, lastPlayed: '2026-10-26T09:00:00Z' } } }) });
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Acorn Village/ }).click();
  await page.getByRole('button', { name: /Which Has More\?/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const pair = page.getByRole('button', { name: 'Make a pair' });
  while (await pair.count()) await pair.first().click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(guide(page)).toHaveText(`Look at the ${first.itemA} and the ${first.itemB}. Which group has more?`);
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await expect(choices.getByRole('button', { name: `The ${first.itemA}` })).toBeVisible();
  await choices.getByRole('button', { name: "They're the same" }).click();
  await waitLastButtonEnabled(page);
  await expect(guide(page)).toContainText(first.pairsSeen); // 똑같은지, 남는 쪽이 있는지에 맞는 말
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(guide(page)).toHaveText(`Look at the ${last.itemA} and the ${last.itemB}. Which group has more?`);
  await choices.getByRole('button', { name: answerOf(lesson.apply) === 'same' ? "They're the same" : `The ${last.more}` }).click();
  await expect(guide(page)).toHaveText(last.pairsRight);
  expect(problems).toEqual([]);
});

test('같은 놀이를 여러 번 해도 똑같은 문제가 다시 나오지 않는다 (앱과 같은 규칙으로 30판)', () => {
  const keys = Array.from({ length: 30 }, (_, p) => sceneKey(answersFor('subtraction1', p).lesson.apply));
  expect(new Set(keys).size).toBe(30);
});

test('잘 아는 놀이(도전 단계가 오른 끝낸 놀이)는 다시 할 때 바로 예상하기부터, 살펴보기는 다시 보기로', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'], lessonStats: { comparing1: { plays: 2, firstTry: 2, hints: 0, lastPlayed: '2026-10-26T09:00:00Z', boost: 1 } } }) });
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.getByRole('button', { name: /Which Has More\?/ }).click();
  await expect(page.getByRole('group', { name: 'Answer choices' })).toBeVisible(); // 첫 화면이 바로 예상하기
  await expect(page.getByText(/^Step 3 of 6/)).toBeAttached();
  await expect(page.getByRole('button', { name: 'Watch again' })).toBeVisible();
  // 아직 아무것도 안 했으면 묻지 않고 놀이 목록으로
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('button', { name: /Which Has More\?/ })).toBeVisible();
  // 아직 잘 모르는 놀이(도전 단계 0)는 그대로 살펴보기부터
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Answer choices' })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('자주 못 맞힌 놀이(천천히 단계)는 작은 수로 내고, 한 번에 맞혀도 도전 단계를 알리지 않는다', async ({ page, context }) => {
  const { lesson } = answersFor('counting1', 2, -1);
  expect(lesson.apply.kind === 'count' && lesson.apply.total <= 13).toBe(true);
  await seed(context, { save: makeSave({ completedLessons: ['counting1'], lessonStats: { counting1: { plays: 2, firstTry: 0, hints: 4, lastPlayed: '2026-10-26T09:00:00Z', boost: -1 } } }) });
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page, true, 2);
  await expect(page.getByText(/Challenge level/i)).toHaveCount(0);
  await savedStats(page, 'counting1', 3); // 이번 판 기록이 저장될 때까지
  const save = await readSave(page);
  expect(save.game.lessonStats.counting1).toMatchObject({ plays: 3, boost: -1, streak: 1 });
  expect(problems).toEqual([]);
});
