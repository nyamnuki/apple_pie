import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';

// 마을 놀이 목록에서 누른 놀이는 바로 열리고, 아직 받는 중이면 목록을 그대로 둔 채 누른 카드가 눌린 채로 기다린다 (2027-01-02).
// 새 버전이 올라간 뒤 처음 열면 놀이 화면이 아직 휴대폰에 없어서, 누른 뒤에 빈 바탕만 보였다
const MAP = ko.map.title;
const fill = GAMES.find((g) => g.id === 'fillBaskets')!;
const graph = GAMES.find((g) => g.id === 'graph')!;
const card = (page: Page, g: { open: string }) => page.locator(`${g.open} button`).first();
const list = (page: Page) => page.locator('[data-hall]');

async function toOrchard(page: Page) {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false }));
    for (const key of ['mathTown.fillBaskets', 'mathTown.graph']) localStorage.setItem(key, JSON.stringify({ stage: 1 }));
    // 빈 바탕(받는 동안의 화면)이 한 번이라도 나왔는지
    new MutationObserver(() => {
      if (document.querySelector('div[aria-busy]')) document.documentElement.dataset.sawBlank = '';
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
  await goToRegion(page, new RegExp(`^${ko.regions.appleOrchard}`));
}
// 이름이 맞는 조각을 붙잡아 둔다. 돌려받은 것을 부르면 놓아 준다
async function hold(page: Page, chunk: string) {
  let release = () => {};
  const open = new Promise<void>((r) => (release = r));
  await page.route(`**/assets/${chunk}-*.js`, async (route) => {
    await open;
    await route.continue();
  });
  return release;
}
const noBlank = async (page: Page) => expect(await page.evaluate(() => document.documentElement.dataset.sawBlank)).toBeUndefined();

for (const [what, chunk, pick, there] of [
  ['덤 놀이', 'FillBasketsScreen', fill.open + ' button', fill.field],
  ['수업', 'LessonScreen', '.village-list button', '[data-play-board]'],
] as const)
  test(`아직 받는 중이면 목록에서 눌린 채로 기다렸다가 열린다: ${what}`, async ({ page }) => {
    const release = await hold(page, chunk);
    await toOrchard(page);
    const it = page.locator(pick).first();
    await it.click();
    await page.mouse.move(1, 1); // 손을 뗀 뒤에도
    await page.waitForTimeout(600);
    await expect(list(page)).toBeVisible();
    await expect(it).toHaveAttribute('aria-busy', 'true');
    await expect(it).toHaveCSS('filter', 'brightness(0.88)');
    await expect(it).toHaveCSS('translate', '0px 4px');
    await expect(page.locator('button[aria-busy]')).toHaveCount(1);
    await it.click(); // 기다리는 카드를 또 눌러도 그대로
    release();
    await expect(page.locator(there).first()).toBeVisible();
    await noBlank(page);
  });

test('기다리는 사이에 다른 놀이를 누르면 그 놀이가 열리고, 먼저 누른 놀이는 끼어들지 않는다', async ({ page }) => {
  const release = await hold(page, 'FillBasketsScreen');
  await toOrchard(page);
  await card(page, fill).click();
  await expect(card(page, fill)).toHaveAttribute('aria-busy', 'true');
  await card(page, graph).click();
  await expect(page.locator(graph.field)).toBeVisible();
  release();
  await page.waitForTimeout(500);
  await expect(page.locator(graph.field)).toBeVisible();
  await noBlank(page);
});

test('기다리는 사이에 뒤로 가면 지도에 그대로 있는다', async ({ page }) => {
  const release = await hold(page, 'FillBasketsScreen');
  await toOrchard(page);
  await card(page, fill).click();
  await page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
  release();
  await page.waitForTimeout(500);
  await expect(page.locator('[data-world]')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: MAP })).toBeVisible();
});

test('마을에 들어가면 미리 받아 두어, 누르는 그 순간 열린다', async ({ page }) => {
  await toOrchard(page);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  // 누르기가 끝나자마자(다음 그리기 전에) 이미 놀이 화면이다
  const at = await card(page, fill).evaluate((b, field) => {
    (b as HTMLButtonElement).click();
    return new Promise<boolean>((r) => queueMicrotask(() => queueMicrotask(() => r(!!document.querySelector(field)))));
  }, fill.field);
  expect(at).toBe(true);
  await noBlank(page);
});

test('미리 받기가 실패해도 목록은 그대로이고, 그 놀이를 누르면 안내 화면 대신 앱을 한 번 다시 연다', async ({ page }) => {
  let broken = true;
  await page.route(/\/assets\/(FillBaskets|Graph|HearNumber|Train)Screen-.*\.js/, (route) => (broken ? route.abort() : route.continue()));
  await toOrchard(page);
  await page.evaluate(() => ((window as unknown as { same: boolean }).same = true));
  await page.waitForTimeout(800);
  await expect(list(page)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  broken = false;
  // 브라우저는 한 번 못 받은 조각을 다시 받지 않는다 (tests/staleChunk.spec.ts)
  await card(page, fill).click();
  await expect(page.locator(fill.field).or(page.getByRole('button', { name: ko.menu.start, exact: true }))).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('인터넷이 끊긴 채 마을에 들어갔다가 다시 이어지면, 누른 놀이가 그대로 열린다', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false }));
  let asked = 0;
  await page.route('**/assets/FillBasketsScreen-*.js', (route) => {
    asked++;
    return route.continue();
  });
  await toOrchard(page);
  await page.waitForTimeout(500);
  expect(asked).toBe(0);
  await card(page, fill).click();
  await expect(page.locator(fill.field)).toBeVisible();
  await noBlank(page);
});
