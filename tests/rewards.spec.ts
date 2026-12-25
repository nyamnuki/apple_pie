import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, playCountingApples, goToRegion, guide, waitLastButtonEnabled, listBackToMap } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';

// 보상 → 공방 → 방에 놓기 → 가방
test('놀이 보상으로 재료를 모아 공방에서 가구를 만든다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);

  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('tab', { name: 'Shelves', exact: true }).click();
  const bookshelf = page.getByRole('listitem').filter({ hasText: 'Forest Bookshelf' });
  await expect(bookshelf.getByRole('button', { name: /Make it!|Need more materials/ })).toBeDisabled();
  await page.getByRole('tab', { name: 'Lights', exact: true }).click();
  await expect(page.getByText('You can make this when you can visit Moonlight Forest.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();

  // 첫 번째: 처음 보너스(황금 도토리) 포함
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  const firstPraise = await playCountingApples(page);
  await expect(page.getByRole('img', { name: 'Acorn +3' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Sweet Apple +1' })).toBeVisible();
  await expect(page.getByText('First-time bonus!')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Golden Acorn +1' })).toBeVisible();
  await expect(page.getByText(firstPraise)).toBeVisible(); // 그 판에 한 일에 맞는 칭찬

  // 두 번째: 보너스 없음
  await page.getByRole('button', { name: 'Play again' }).click();
  const secondPraise = await playCountingApples(page, false, 1); // 두 번째 판은 수가 바뀐다
  await expect(page.getByText('First-time bonus!')).toHaveCount(0);
  await expect(page.getByText(secondPraise)).toBeVisible();

  // 새로 만들 수 있는 가구가 생기면 공방 단추가 그 이름을 말한다
  const workshopButton = page.getByRole('button', { name: /^Make the .+ in the Workshop!$/ });
  await expect(workshopButton).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make something in the Workshop' })).toHaveCount(0);
  await workshopButton.click();
  await page.getByRole('tab', { name: 'Shelves', exact: true }).click();
  await expect(bookshelf.getByRole('img', { name: 'Acorn: you have 6, need 4' })).toBeVisible();
  await bookshelf.getByRole('button', { name: 'Make it!' }).click();
  await expect(page.getByText('Ta-da! The Forest Bookshelf is ready!')).toBeVisible();

  await page.getByRole('button', { name: 'Put it in my room' }).click();
  await expect(page.getByLabel('1 ready to place')).toBeVisible();
  await page.getByRole('button', { name: /Forest Bookshelf/ }).click();
  await page.getByRole('button', { name: 'Floor spot, row 5, column 4' }).click({ force: true });
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'My Bag' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Forest Bookshelf' })).toContainText('1 of 1 in room');
});

test('공방: 아래쪽 가구를 만들어도 완성 안내가 화면에 보인다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('tab', { name: 'Decor', exact: true }).click();
  await page.getByRole('listitem').filter({ hasText: 'Apple Basket' }).getByRole('button', { name: 'Make it!' }).click();
  await expect(page.getByText('Ta-da! The Apple Basket is ready!')).toBeInViewport();
});

test('공방 다음 목표: 곧 만들 가구, 모자란 재료, 그 재료를 주는 놀이', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 3, apple: 1 }, completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Workshop' }).click();
  const goal = page.getByRole('region', { name: /Next goal/ });
  await expect(goal).toContainText('Make the Clover Cushion!');
  await expect(goal.getByRole('img', { name: 'Apple 1' })).toBeVisible();
  await expect(goal).toContainText('Play to get them: Counting Apples');
});

test('마을 완성: 마지막 놀이를 처음 끝내면 축하, 지도에 리본 (다시 해도 축하는 한 번)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['comparing1', 'addition1', 'subtraction1', 'difference1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('[data-complete]')).toHaveCount(0);
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await expect(page.getByRole('status').filter({ hasText: 'You finished every game in Acorn Village!' })).toBeVisible();
  if (process.env.SHOT_DIR) await page.waitForTimeout(1500).then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/complete-reward.png` }));

  await page.getByRole('button', { name: 'More games' }).click();
  await listBackToMap(page);
  await expect(page.locator('[data-complete="acornVillage"]')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Acorn Village/ })).toHaveAccessibleName('Acorn Village, All games done!');
  if (process.env.SHOT_DIR) await page.locator('[data-complete="acornVillage"]').scrollIntoViewIfNeeded().then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/complete-map.png` }));

  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page, true, 1); // 두 번째 판 (수가 바뀐다)
  await expect(page.getByRole('heading', { name: 'Wonderful!' })).toBeVisible();
  await expect(page.getByText('You finished every game in Acorn Village!')).toHaveCount(0);
});

test('가방: 재료마다 더 얻을 수 있는 놀이 (황금 도토리는 오늘의 문제 도장)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 2, goldenAcorn: 1 } }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'My Bag' }).click();
  await expect(page.locator('[data-from="acorn"]')).toContainText('More from: Counting Apples');
  await expect(page.locator('li', { has: page.locator('[data-from="acorn"]') })).toContainText('Also one a day from each bonus game in this village');
  await expect(page.locator('[data-from="goldenAcorn"]')).toHaveText("More from Today's puzzle stamps (one for every 3)");
});

test('보상 화면 다음 놀이: 같은 마을의 안 한 놀이로 바로 간다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(1500);
    for (const [w, h] of [[320, 640], [844, 390]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.screenshot({ path: `${process.env.SHOT_DIR}/next-${w}.png`, fullPage: true });
    }
  }
  await page.getByRole('button', { name: 'Next: Which Has More?' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Which Has More?');
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible(); // 새 놀이의 살펴보기
});

test('보상 화면 다음 놀이: 모두 끝냈으면 안 해 본 보너스 놀이로 간다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: LESSONS.map((l) => l.id).filter((id) => id !== 'counting1') }) });
  await context.addInitScript(() => localStorage.setItem('mathTown.quickLook', '{"stage":1}'));
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await page.getByRole('button', { name: `Next: ${en.trace.title}` }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.trace.title);
  await expect(page.locator('[data-trace-board]')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible(); // 한 칸 뒤는 그 마을
});

test('놀이: 몇 개 더 많을까? (위아래로 짝지으면 남는 수)', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.getByRole('button', { name: /How Many More\?/ }).click();
  await expect(guide(page)).toHaveText('There are 7 apples and 4 pears. Line them up, one apple with one pear.');
  await page.getByRole('button', { name: 'Next' }).click();
  const match = page.getByRole('button', { name: 'Give this one a partner' });
  await expect(match).toHaveCount(4);
  while (await match.count()) await match.first().click();
  await expect(page.getByRole('status', { name: 'Count: 3' })).toBeVisible();
  await expect(guide(page)).toHaveText('3 apples have no partner. There are 3 more apples than pears!');
  await page.getByRole('button', { name: 'Next' }).click();
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: '14', exact: true }).click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await choices.getByRole('button', { name: '2', exact: true }).click();
  await expect(guide(page)).toHaveText('Yes! 2 more ladybugs.');
});
