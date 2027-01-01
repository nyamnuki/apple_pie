import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { pressTrouble } from './press';
import { eachStage } from './stageRow';
import { LESSONS } from '../src/data/math/lessons';
import { ko } from '../src/i18n/locales/ko';

// 어느 화면의 어느 단추든 누르는 순간 똑같이 눌려 보이고, 눌려도 다른 것이 밀리거나 누른 것이 사라지지 않는다 (2027-01-02).
// 재는 방법은 tests/press.ts. 새 단추는 아무것도 안 해도 눌린 모습이 된다: 여기서 걸리면 단추에 따로 붙인 모양을 먼저 본다.
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false };
const SIZES = [[390, 844], [320, 568], [667, 331]] as const;
const see = async (page: Page, screen: string) => {
  const keep = page.viewportSize()!;
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => pressTrouble(page), { message: `${screen} ${width}x${height}` }).toEqual([]);
  }
  await page.setViewportSize(keep);
};
async function open(page: Page, settings: object = {}) {
  const save = makeSave({ resources: { acorn: 9, apple: 9 }, furniture: { leafBed: 1, toyChest: 1 }, completedLessons: LESSONS.map((l) => l.id) });
  await seed(page.context(), { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn', 'flower', 'ladybug'] } }, locale: 'ko' });
  await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { ...QUIET, ...settings });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const back = (page: Page) => page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();

test('눌린 모습: 처음 화면, 설정, 내 방과 그 메뉴', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page);
  await see(page, '처음 화면');
  await page.getByRole('button', { name: ko.a11y.openSettings }).click();
  await see(page, '설정');
  await page.getByRole('button', { name: ko.parent.entry }).click();
  await see(page, '어른 확인');
  await page.goto('/');
  await startApp(page);
  await see(page, '내 방');
  for (const name of [ko.menu.decorate, ko.menu.workshop, ko.menu.inventory, ko.stickers.title]) {
    await page.locator('main nav button').filter({ hasText: name }).click();
    await expect(page.locator('main nav')).toHaveCount(0);
    await see(page, name);
    await back(page);
  }
});

test('눌린 모습: 지도, 마을 안 놀이 목록, 대회 광장', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await startApp(page);
  await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
  await see(page, '지도');
  await goToRegion(page, new RegExp(`^${ko.regions.acornVillage}`));
  await see(page, '놀이 목록');
  await back(page);
  await page.locator('[data-festival]').click();
  await expect(page.locator('[data-village="festival"]')).toBeVisible({ timeout: 15_000 });
  await see(page, '대회 광장');
});

test('눌린 모습: 수업의 단계마다', async ({ page }) => {
  test.setTimeout(150_000);
  await eachStage(page, 'ko', { reduceMotion: false }, (stage) => see(page, `수업 ${stage}`));
});

for (const game of GAMES)
  test(`눌린 모습: 보너스 놀이 ${game.id}`, async ({ page, context }) => {
    test.setTimeout(90_000);
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await page.setViewportSize({ width: 390, height: 844 });
    await openBonus(page, game, { reduceMotion: false });
    await see(page, game.id);
  });

for (const reduceMotion of [false, true])
  test(`단추의 맨 위 가장자리를 눌러도 눌린다${reduceMotion ? ' (움직임 줄이기: 제자리에서)' : ''}`, async ({ page }) => {
    await open(page, { reduceMotion });
    await page.getByRole('button', { name: ko.a11y.openSettings }).click();
    const sizes = page.getByRole('radio', { name: ko.settings.textLarge, exact: true });
    const box = (await sizes.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 1);
    await page.mouse.down();
    expect(await sizes.evaluate((e) => getComputedStyle(e).translate)).toBe(reduceMotion ? 'none' : '0px 4px');
    expect(await sizes.evaluate((e) => getComputedStyle(e).filter)).toBe('brightness(0.88)');
    await page.waitForTimeout(150); // 꾹 누르고 있어도
    await page.mouse.up();
    await expect(sizes).toBeChecked();
    // 아주 짧게 톡 눌러도 보이게: 떼고 나서 잠깐 남는다 (움직임 줄이기에서도)
    expect(await sizes.evaluate((e) => getComputedStyle(e).transitionDelay)).toContain('0.06s');
  });
