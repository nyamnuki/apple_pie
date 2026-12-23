import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, readSave } from './helpers';
import { en } from '../src/i18n/locales/en';

// 반짝 세기 (점을 잠깐 보고 몇 개인지): 도토리 마을 놀이 목록 아래 보너스 놀이

const quiet = (context: import('@playwright/test').BrowserContext) =>
  context.addInitScript(() => {
    if (!localStorage.getItem('mathTown.settings')) localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0 }));
  });

async function openQuick(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.locator('[data-quick-open]').getByRole('button', { name: new RegExp(en.quick.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.quick.title);
}

// 보기를 누르고, 점이 보이는 동안 센 뒤, 가려지면 몇 개였는지 돌려준다
async function lookAndCount(page: Page, button: 'look' | 'again' = 'look') {
  await page.locator(button === 'look' ? '[data-quick-look]' : '[data-quick-again]').click();
  const shown = page.locator('[data-quick-shape]');
  await expect(shown).toBeVisible();
  const n = await shown.locator('[data-dot]').count();
  await expect(page.locator('[data-quick-phase="ask"]')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('[data-quick-shape]')).toHaveCount(0); // 고를 때는 가려져 있다
  return n;
}

const choice = (page: Page, n: number) => page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: String(n), exact: true });

test('점을 잠깐 보고 5판 모두 한 번에 맞히면 끝나고, 다음 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await quiet(context);
  await openQuick(page);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers, g.dailyDone]);
  };
  const before = await progress();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>quick');
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-quick-progress="${i}"]`)).toBeVisible();
    const n = await lookAndCount(page);
    expect(n).toBeGreaterThan(0);
    // 고르는 동안 답 단추가 화면 안에 보인다
    await expect(choice(page, n)).toBeInViewport();
    await choice(page, n).click();
    await expect(page.locator(`[data-quick-n="${n}"]`)).toBeVisible(); // 맞히면 점을 다시 보여 준다
    await page.getByRole('button', { name: i === 5 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.getByText(en.quick.done)).toBeVisible();
  await expect(page.getByText(en.quick.moreNext)).toBeVisible();
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.quickLook')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before); // 놀이 기록·재료·스티커는 그대로

  // 마을로 돌아가면 놀이 목록
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall]')).toBeVisible();
});

test('틀리면 다시 봐야 고를 수 있고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await quiet(context);
  await openQuick(page);
  const n = await lookAndCount(page);
  const group = page.getByRole('group', { name: 'Answer choices' });
  const labels = (await group.getByRole('button').allTextContents()).map(Number);
  const wrongs = labels.filter((x) => x !== n);
  await choice(page, wrongs[0]).click();
  await expect(page.getByText(en.quick.lookAgain)).toBeVisible();
  await expect(choice(page, n)).toBeDisabled(); // 다시 보기 전에는 고를 수 없다
  const again = await lookAndCount(page, 'again');
  expect(again).toBe(n);
  await expect(choice(page, wrongs[0])).toBeDisabled();
  await choice(page, wrongs[1]).click();
  await expect(page.getByText(en.quick.together.replace('{n}', String(n)))).toBeVisible();
  await expect(page.locator(`[data-quick-n="${n}"]`)).toBeVisible();
});

test('반짝 세기는 도토리 마을에만 있고, 휴대폰 뒤로 가기는 놀이 목록으로', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }) });
  await quiet(context);
  await openQuick(page);
  await page.goBack();
  await expect(page.locator('[data-hall]')).toBeVisible();
  await expect(page.locator('[data-quick-open]')).toBeVisible();
});

// 작은 폰(360×640)과 낮은 가로 화면에서도 답 단추와 다시 보기가 화면 안에
for (const viewport of [
  { width: 360, height: 640 },
  { width: 740, height: 360 },
])
  test(`화면 맞춤: 반짝 세기 ${viewport.width}×${viewport.height}`, async ({ page, context }) => {
    await page.setViewportSize(viewport);
    await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
    await quiet(context);
    await context.addInitScript(() => localStorage.setItem('mathTown.quickLook', '{"stage":2}'));
    await openQuick(page);
    await expect(page.locator('[data-quick-look]')).toBeInViewport();
    for (let i = 0; i < 2; i++) {
      // 두 번째 판은 10칸 틀 두 개 (가장 큰 모양)
      const n = await lookAndCount(page);
      await expect(choice(page, n)).toBeInViewport();
      await expect(page.locator('[data-quick-again]')).toBeInViewport();
      await choice(page, n).click();
      const shape = page.locator('[data-quick-shape]');
      const box = (await shape.locator('svg').first().boundingBox())!;
      const field = (await page.locator('[data-quick-phase]').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(field.y - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(field.y + field.height + 1);
      await page.getByRole('button', { name: 'Next', exact: true }).click();
    }
  });
