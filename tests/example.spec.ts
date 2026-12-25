import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 처음 해 보는 덤 놀이의 보기: 글을 못 읽어도 알 수 있게 푸는 모습을 먼저 보여 준다
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const GAMES = [
  { id: 'cover', region: /^달빛 숲/, end: '[data-example] [data-cover-bond="5=3+2"]' },
  { id: 'coins', region: /^수정 동굴/, end: '[data-example] [data-coin]:nth-of-type(3)' },
  { id: 'frog', region: /^햇살 들판/, end: '[data-example] [data-frog-mouth="="]' },
  { id: 'set-clock', region: /^무지개 호수/, end: '[data-example] circle[fill="#B9CF8E"]' },
  { id: 'graph', region: /^사과 과수원/, end: '[data-example] [data-graph-column="2"] [data-graph-cell="full"]' },
  { id: 'sizes', region: /^달빛 숲/, end: '[data-example] [data-sizes-badge="3"]' },
  { id: 'cubes', region: /^햇살 들판/, end: '[data-example]:has-text("= 4")' },
  { id: 'solids', region: /^도토리 마을/, end: '[data-example] [data-example-found="beachBall"]' },
  { id: 'piece', region: /^수정 동굴/, end: '[data-example] [data-example-piece="in"]' },
  { id: 'cards', region: /^햇살 들판/, end: '[data-example] [data-example-picked="73"]' },
  { id: 'train', region: /^사과 과수원/, end: '[data-example] [data-example-picked="10"]' },
  { id: 'ruler', region: /^바람 언덕/, end: '[data-example] [data-example-picked="4"]' },
  { id: 'pie', region: /^무지개 호수/, end: '[data-example] [data-example-even]' },
  { id: 'table', region: /^도토리 마을/, end: '[data-example] [data-example-filled]' },
  { id: 'butterfly', region: /^달빛 숲/, end: '[data-example] [data-example-wings="3"]' },
  { id: 'hear-number', region: /^사과 과수원/, end: '[data-example] [data-example-picked="12"]' },
  { id: 'duck-walk', region: /^무지개 호수/, end: '[data-example] [data-walk-duck="5"]' },
  { id: 'story', region: /^바람 언덕/, end: '[data-example]:has-text("= 5")' },
  { id: 'blocks', region: /^수정 동굴/, end: '[data-example]:has-text("= 37")' },
] as const;

async function open(page: Page, game: (typeof GAMES)[number], textSize = 'normal') {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size })), textSize);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, game.region);
  await page.locator(`[data-${game.id}-open] button`).first().click();
  await expect(page.locator('[data-example]')).toBeVisible();
}

for (const game of GAMES) {
  test(`${game.id}: 보기가 끝까지 나오고, 누르면 놀이가 시작된다`, async ({ page }, info) => {
    await open(page, game);
    await expect(page.locator(game.end).first()).toBeVisible({ timeout: 12_000 });
    await page.screenshot({ path: info.outputPath(`example-${game.id}.png`) });
    await page.getByRole('button', { name: ko.quick.try }).click();
    await expect(page.locator(`[data-${game.id}-progress="1"]`)).toBeVisible();
    await expect(page.locator('[data-example]')).toHaveCount(0);
  });

  for (const [width, height, size] of [
    [375, 553, 'normal'],
    [667, 331, 'normal'],
    [320, 640, 'xlarge'],
  ] as const)
    test(`${game.id}: 보기 화면이 맞는다 ${width}x${height} ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, game, size);
      const start = (await page.locator('[data-example-start]').boundingBox())!;
      expect(start.y + start.height).toBeLessThanOrEqual(height + 1);
      expect(start.height).toBeGreaterThanOrEqual(48);
      const field = (await page.locator('[data-example]').boundingBox())!;
      expect(field.height).toBeGreaterThan(70);
      expect(field.y + field.height).toBeLessThanOrEqual(height + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
}

test('지난번에 어려워한 놀이를 다시 열면 푸는 모습부터, 잘한 놀이는 바로 시작한다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    for (const key of ['coins', 'piece']) localStorage.setItem(`mathTown.${key}`, JSON.stringify({ stage: 1 }));
    localStorage.setItem('mathTown.bonusScore', JSON.stringify({ coins: { first: 1, of: 5 }, piece: { first: 4, of: 5 } }));
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^수정 동굴/);
  await page.locator('[data-piece-open] button').first().click();
  await expect(page.locator('[data-piece-progress="1"]')).toBeVisible();
  await expect(page.locator('[data-example]')).toHaveCount(0);
  await page.getByRole('button', { name: ko.a11y.goBack }).first().click();
  await page.locator('[data-coins-open] button').first().click();
  await expect(page.locator('[data-example]')).toBeVisible();
  await page.getByRole('button', { name: ko.quick.try }).click();
  await expect(page.locator('[data-coins-progress="1"]')).toBeVisible();
});
