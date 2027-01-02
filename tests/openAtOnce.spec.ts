import { test, expect, type Locator, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';

// 마을 놀이 목록과 내 방에서 누른 것은 바로 열리고, 아직 받는 중이면 목록을 그대로 둔 채 누른 카드가 눌린 채로 기다린다 (2027-01-02).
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

// ===== 내 방에서 여는 화면 =====
const nav = (name: string) => (page: Page) => page.locator('[data-room-menu] nav button').filter({ hasText: name });
const DOORS: [what: string, chunk: string, button: (page: Page) => Locator, title: string][] = [
  ['방 꾸미기', 'DecorateScreen', nav(ko.menu.decorate), ko.decorate.title],
  ['공방', 'WorkshopScreen', nav(ko.menu.workshop), ko.workshop.title],
  ['가방', 'InventoryScreen', nav(ko.menu.inventory), ko.inventory.title],
  ['스티커 도감', 'StickerBookScreen', nav(ko.menu.stickers), ko.stickers.title],
  ['설정', 'SettingsScreen', (page) => page.getByRole('button', { name: ko.a11y.openSettings, exact: true }), ko.settings.title],
  ['오늘의 문제', 'DailyScreen', (page) => page.locator('[data-daily]'), ko.daily.title],
  ['마음껏 풀기', 'PracticeScreen', (page) => page.locator('[data-practice-open]'), ko.practice.title],
  ['골고루 바구니', 'BasketScreen', (page) => page.locator('[data-basket-open]'), ko.basket.title],
];
const inRoom = (page: Page) => page.locator('[data-room-menu]');
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
async function toRoom(page: Page) {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false }));
    new MutationObserver(() => {
      if (document.querySelector('div[aria-busy]')) document.documentElement.dataset.sawBlank = '';
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto('/');
  await startApp(page);
}

for (const [what, chunk, button, name] of DOORS)
  test(`내 방: 아직 받는 중이면 방이 그대로 있고 단추가 눌린 채로 기다렸다가 열린다: ${what}`, async ({ page }) => {
    const release = await hold(page, chunk);
    await toRoom(page);
    const it = button(page);
    await it.click();
    await page.mouse.move(1, 1);
    await page.waitForTimeout(600);
    await expect(inRoom(page)).toBeVisible();
    await expect(it).toHaveAttribute('aria-busy', 'true');
    await expect(it).toHaveCSS('filter', 'brightness(0.88)');
    await expect(page.locator('button[aria-busy]')).toHaveCount(1);
    await it.click(); // 또 눌러도 그대로
    release();
    await expect(title(page, name)).toBeVisible();
    await noBlank(page);
  });

test('내 방: 들어가면 미리 받아 두어, 어느 단추든 누르는 그 순간 열린다', async ({ page }) => {
  await toRoom(page);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  for (const [, , button, name] of DOORS) {
    const gone = await button(page).evaluate((b) => {
      (b as HTMLButtonElement).click();
      return new Promise<boolean>((r) => queueMicrotask(() => queueMicrotask(() => r(!document.querySelector('[data-room-menu]')))));
    });
    expect(gone, name).toBe(true);
    await expect(title(page, name)).toBeVisible();
    await page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();
    await expect(inRoom(page)).toBeVisible();
  }
  await noBlank(page);
});

test('내 방: 기다리는 사이에 다른 단추를 누르면 그것이 열리고, 뒤로 가거나 질문을 열면 끼어들지 않는다', async ({ page }) => {
  const release = await hold(page, 'DecorateScreen');
  await toRoom(page);
  const decorate = nav(ko.menu.decorate)(page);
  const back = page.getByRole('button', { name: ko.a11y.goBack, exact: true });
  await decorate.click();
  await expect(decorate).toHaveAttribute('aria-busy', 'true');
  await nav(ko.menu.inventory)(page).click();
  await expect(title(page, ko.inventory.title)).toBeVisible();
  await back.click();
  await decorate.click();
  await expect(decorate).toHaveAttribute('aria-busy', 'true');
  await back.click(); // 처음 화면으로
  await startApp(page);
  await expect(page.locator('button[aria-busy]')).toHaveCount(0);
  await decorate.click();
  await page.getByRole('button', { name: ko.room.quiz.button, exact: true }).click();
  release();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: ko.room.quiz.done, exact: true }).click();
  await expect(inRoom(page)).toBeVisible();
  await expect(page.locator('button[aria-busy]')).toHaveCount(0);
  await noBlank(page);
});

// ===== 처음 화면의 설정과 어른 화면 (2027-01-02) =====
test('처음 화면의 설정과 어른 확인: 받는 동안 앞 화면을 그대로 두고, 빈 화면 없이 열린다', async ({ page }) => {
  const settings = await hold(page, 'SettingsScreen');
  const gate = await hold(page, 'ParentGate');
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript(() =>
    new MutationObserver(() => {
      if (document.querySelector('div[aria-busy]')) document.documentElement.dataset.sawBlank = '';
    }).observe(document, { subtree: true, childList: true }),
  );
  await page.goto('/');
  const open = page.getByRole('button', { name: ko.a11y.openSettings, exact: true });
  await open.click();
  await page.waitForTimeout(500);
  await expect(open).toBeVisible();
  settings();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(ko.settings.title);
  const parent = page.getByRole('button', { name: ko.parent.entry });
  await parent.click();
  await page.waitForTimeout(500);
  await expect(parent).toBeVisible();
  gate();
  await expect(parent).toHaveCount(0);
  await noBlank(page);
});
