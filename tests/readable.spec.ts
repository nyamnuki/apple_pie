import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { faintAlong, faintText } from './readable';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { REGIONS, getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
import { ko } from '../src/i18n/locales/ko';

// 모든 화면의 글씨가 배경 위에서 또렷한지 (2026-12-29). 보통 글씨 4.5 이상, 큰 글씨 3 이상 (WCAG AA).
// 재는 방법은 tests/readable.ts. 색은 어느 기기에서나 같으므로 크로미움에서만 본다.
// 새 화면이나 새 놀이를 만들면: 보너스 놀이와 수업은 목록에서 저절로 들어오고, 그 밖의 화면은 아래에 더한다.
test.beforeEach(({}, info) => test.skip(info.project.name === 'iphone', '색은 크로미움에서만 잰다'));

const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const LEAVE = [ko.quick.back, ko.a11y.goBack, ko.a11y.hear];
const TALL = { width: 412, height: 2600 }; // 길게 밀어 보는 화면을 한 번에

const stats = Object.fromEntries(ALL.map((id, i) => [id, { plays: 1 + (i % 4), firstTry: i % 3, hints: (i % 5) * 2, lastPlayed: '2026-12-28T09:00:00Z' }]));
const RICH = { acorn: 9, apple: 9, goldenAcorn: 3, glowBranch: 9, moonDew: 3, crystal: 9, sunflowerSeed: 9, honey: 3, feather: 9, cloudCotton: 3, lilyPad: 9, pearl: 3, mithril: 2, basket: 9, pie: 3 };
const STICKERS = 'apple acorn flower ladybug butterfly frog moon star'.split(' ');

type Child = { save?: ReturnType<typeof makeSave>; stickers?: string[]; settings?: object; store?: Record<string, unknown> };
const played = (n = ALL.length) => makeSave({ resources: RICH, furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1 }, completedLessons: ALL.slice(0, n), lessonStats: Object.fromEntries(Object.entries(stats).slice(0, n)) });

async function open(page: Page, { save = makeSave(), stickers = [], settings = {}, store = {} }: Child = {}) {
  await seed(page.context(), { save: { ...save, game: { ...save.game, stickers } }, locale: 'ko' });
  await page.context().addInitScript(
    ([s, extra]) => {
      if (sessionStorage.getItem('__readable')) return;
      sessionStorage.setItem('__readable', '1');
      localStorage.setItem('mathTown.settings', JSON.stringify(s));
      const d = new Date();
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, JSON.stringify(v).replaceAll('TODAY', date));
    },
    [{ ...QUIET, ...settings }, store] as const,
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const nav = (page: Page, name: string) => page.locator('main nav button').filter({ hasText: name });
const back = (page: Page) => page.getByRole('button', { name: ko.a11y.goBack, exact: true }).click();
const toMap = async (page: Page) => {
  await startApp(page);
  await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
};

test('또렷한 글씨: 처음 화면과 내 방', async ({ page }) => {
  const found: string[] = [];
  const see = async (screen: string) => found.push(...(await faintText(page, screen)));
  await open(page, { save: played(), stickers: STICKERS });
  await see('처음 화면 (다시 온 아이)');
  await startApp(page);
  await see('내 방');
  await page.locator('button:has(svg[data-icon="question"])').first().click();
  await see('내 방 질문');
  for (const b of await page.locator('[role=group] button').all()) if (await b.isEnabled()) await b.click();
  await see('내 방 질문에 답한 뒤');
  expect(found).toEqual([]);
});

test('또렷한 글씨: 처음 온 아이, 망가진 저장 안내', async ({ page, context }) => {
  const found: string[] = [];
  await seed(context, { rawSave: '{망가짐', locale: 'ko' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  found.push(...(await faintText(page, '처음 화면 (저장 안내)')));
  await startApp(page);
  found.push(...(await faintText(page, '내 방 (처음 온 아이)')));
  expect(found).toEqual([]);
});

test('또렷한 글씨: 꾸미기, 공방, 가방, 스티커 도감과 옷장', async ({ page }) => {
  test.setTimeout(240_000); // 긴 화면을 여러 번 찍는다
  const found: string[] = [];
  const see = async (screen: string) => found.push(...(await faintText(page, screen)));
  await open(page, { save: played(9), stickers: STICKERS });
  await startApp(page);
  await nav(page, ko.menu.decorate).click();
  await see('꾸미기');
  await page.locator('ul li button').last().click();
  await see('꾸미기 놓는 중');
  await back(page);
  await page.setViewportSize(TALL);
  await nav(page, ko.menu.inventory).click();
  await see('내 가방');
  await back(page);
  await nav(page, ko.menu.workshop).click();
  await see('공방');
  const seen = new Set<string>();
  for (const tab of await page.locator('main button[aria-pressed], main [role="tab"], main [role="radio"]').all()) {
    await tab.click();
    found.push(...(await faintText(page, '공방 갈래', seen)));
  }
  found.push(...(await faintAlong(page, '공방에서 만들기', { ms: 6_000, leave: LEAVE, within: 'main li button:not([disabled])' })));
  await page.goto('/');
  await startApp(page);
  await nav(page, ko.stickers.title).click();
  await see('스티커 도감');
  await page.locator('[data-sticker="apple"] button').click();
  await see('스티커 크게 보기');
  expect(found).toEqual([]);
});

test('또렷한 글씨: 재료와 스티커가 아직 없는 가방·공방·도감', async ({ page }) => {
  const found: string[] = [];
  await page.setViewportSize(TALL);
  await open(page, { save: makeSave({ completedLessons: ['counting1'] }) });
  await startApp(page);
  for (const name of [ko.menu.inventory, ko.menu.workshop, ko.stickers.title]) {
    await nav(page, name).click();
    found.push(...(await faintText(page, `빈 ${name}`)));
    await back(page);
  }
  expect(found).toEqual([]);
});

test('또렷한 글씨: 설정과 어른 화면', async ({ page }) => {
  test.setTimeout(240_000);
  const found: string[] = [];
  const see = async (screen: string) => found.push(...(await faintText(page, screen)));
  await page.setViewportSize({ width: 412, height: 6000 });
  await open(page, { save: played(12), stickers: STICKERS });
  await page.getByRole('button', { name: ko.a11y.openSettings }).click();
  await see('설정');
  await page.getByRole('button', { name: ko.parent.entry }).click();
  await see('어른 확인');
  const answer = async (extra: number) => {
    const [a, b] = ((await page.locator('[aria-live="polite"]').textContent()) ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b + extra)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await see('어른 확인 누르는 중');
    await page.getByRole('button', { name: ko.parent.a11y.submit }).click();
  };
  await answer(1);
  await see('어른 확인 틀린 뒤');
  await answer(0);
  await answer(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(ko.parent.title);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true))); // 접힌 기록과 안내도
  await see('어른 설정');
  found.push(...(await faintAlong(page, '어른 설정 고르기', { ms: 15_000, leave: [...LEAVE, ko.parent.resetConfirm] })));
  expect(found).toEqual([]);
});

for (const [name, n] of [['처음', 1], ['모두 열린', ALL.length]] as const)
  test(`또렷한 글씨: 마을 지도, 간식가게, 수학대회 (${name} 지도)`, async ({ page }) => {
    test.setTimeout(150_000);
    const found: string[] = [];
    const see = async (screen: string) => found.push(...(await faintText(page, `${screen} (${name})`)));
    await page.setViewportSize({ width: 412, height: 1700 });
    await open(page, { save: played(n), stickers: STICKERS });
    await toMap(page);
    await see('지도');
    const locked = page.locator('[data-world] button[data-locked]').first();
    if (await locked.count()) {
      await locked.click();
      await page.waitForTimeout(300);
      await see('지도에서 아직 안 열린 마을');
    }
    await page.locator('[data-shop]').first().click();
    await expect(page.locator('[data-plate]')).toBeVisible({ timeout: 15_000 });
    await see('간식가게');
    for (let i = 0; i < 5; i++) await page.locator('[data-snack]').nth(i % 3).click();
    await see('간식가게 가득 찬 접시');
    await back(page);
    await page.locator('[data-festival]').click();
    await expect(page.locator('[data-village="festival"]')).toBeVisible({ timeout: 15_000 });
    await see('수학대회 광장');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(400);
    await page.keyboard.up('ArrowUp');
    await see('수학대회 광장에서 걷는 중');
    expect(found).toEqual([]);
  });

test('또렷한 글씨: 마을마다 놀이 목록', async ({ page }) => {
  test.setTimeout(150_000);
  const found: string[] = [];
  await page.setViewportSize(TALL);
  await open(page, { save: played(14), stickers: STICKERS, store: { 'mathTown.dayLog': { date: 'TODAY', lessons: [], stickers: [], bonus: ['pie', 'quick'], shownAt: 0, restAt: null } } });
  await toMap(page);
  for (const region of REGIONS) {
    const village = page.locator('[data-world]').getByRole('button', { name: new RegExp(`^${translate('ko', region.nameKey)}`) });
    if ((await village.getAttribute('data-locked')) !== null) continue;
    await goToRegion(page, new RegExp(`^${translate('ko', region.nameKey)}`));
    found.push(...(await faintText(page, `놀이 목록 ${region.id}`)));
    await back(page);
    await expect(page.locator('[data-world]')).toBeVisible();
  }
  expect(found).toEqual([]);
});

test('또렷한 글씨: 마무리 장면과 쉬어 가기', async ({ page }) => {
  test.setTimeout(150_000);
  const found: string[] = [];
  const see = async (screen: string) => found.push(...(await faintText(page, screen)));
  await page.clock.install();
  // 쉬어 가기 알림이 뜬 뒤 덤 놀이를 끝까지 하면 마을로 돌아갈 때 마무리 장면
  await open(page, { save: played(), stickers: STICKERS, settings: { breakMinutes: 20 }, store: { 'mathTown.dayLog': { date: 'TODAY', lessons: ['counting1', 'addition1'], stickers: ['acorn', 'flower'], bonus: ['pie'], shownAt: 0, restAt: 0, restBonus: true } } });
  await toMap(page);
  await goToRegion(page, new RegExp(`^${ko.regions.acornVillage}`));
  await page.locator('[data-quick-open] button').first().click();
  await expect(page.locator('[data-quick-phase]')).toBeVisible();
  await back(page);
  const leave = page.locator('[role="alertdialog"] button');
  if (await leave.count()) {
    await see('그만할지 묻는 창');
    await leave.last().click();
  }
  await expect(page.locator('[data-wrap-stop]')).toBeVisible();
  await see('마무리 장면');
  await page.clock.runFor(21 * 60 * 1000);
  await expect(page.locator('[aria-modal="true"]')).toBeVisible();
  await see('쉬어 가기');
  await page.clock.runFor(21 * 1000);
  await see('쉬어 가기 끝');
  expect(found).toEqual([]);
});

for (const [where, opener, count] of [['오늘의 문제', '[data-daily]', ALL.length], ['마음껏 풀기', '[data-practice-open]', ALL.length], ['골고루 바구니', '[data-basket-open]', 8]] as const)
  test(`또렷한 글씨: ${where}`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, { save: played(count), stickers: STICKERS });
    await startApp(page);
    await page.locator(opener).click();
    expect(await faintAlong(page, where, { ms: 40_000, leave: [ko.a11y.goBack] })).toEqual([]);
  });

test('또렷한 글씨: 첫 놀이 뒤 짧은 확인', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, {});
  await page.getByRole('button', { name: ko.menu.start, exact: true }).click();
  expect(await faintAlong(page, '첫 놀이와 짧은 확인', { ms: 50_000, leave: LEAVE })).toEqual([]);
});

for (const lesson of LESSONS)
  test(`또렷한 글씨: 수업 ${lesson.id}`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, { save: makeSave({ completedLessons: ALL.filter((id) => id !== lesson.id) }) });
    await toMap(page);
    await goToRegion(page, new RegExp(`^${translate('ko', getRegion(lesson.region).nameKey)}`));
    await page.getByRole('button', { name: translate('ko', lessonKey(lesson.id, 'title')) }).first().click();
    expect(await faintAlong(page, `수업 ${lesson.id}`, { ms: 24_000, leave: LEAVE })).toEqual([]);
  });

for (const game of GAMES)
  test(`또렷한 글씨: 보너스 놀이 ${game.id}`, async ({ page, context }) => {
    test.setTimeout(170_000);
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    const found: string[] = [];
    await openBonus(page, game);
    found.push(...(await faintAlong(page, `${game.id} 단계 ${game.stage}`, { ms: 22_000, leave: LEAVE })));
    // 나머지 단계는 처음 모습만: 단계마다 놓이는 것이 다르다.
    // 여는 때마다 처음 온 아이로 (seed 가 다시 심게): 앞에서 마구 눌러 틀린 기록이 남아 있으면 놀이 대신 보기가 나온다
    const again = () => page.evaluate(() => sessionStorage.clear());
    for (let stage = 0; stage <= game.last; stage++) {
      if (stage === game.stage) continue;
      await again();
      await openBonus(page, { ...game, stage });
      found.push(...(await faintText(page, `${game.id} 단계 ${stage}`)));
    }
    // 처음 해 보는 아이에게 먼저 나오는 보기: 장면이 바뀌는 동안 새 글씨가 나올 때마다
    await again();
    await context.addInitScript((key) => localStorage.removeItem(key), game.key);
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: ko.menu.play, exact: true }).click();
    await goToRegion(page, new RegExp(`^${ko.regions[game.region]}`));
    await page.locator(`${game.open} button`).first().click();
    await expect(page.locator(`${game.field}, [data-example]`).first()).toBeVisible();
    const seen = new Set<string>();
    for (const end = Date.now() + 8_000; Date.now() < end; await page.waitForTimeout(300)) {
      found.push(...(await faintText(page, `${game.id} 보기`, seen)));
      if (!(await page.locator('[data-example]').count())) break;
    }
    expect([...new Set(found)]).toEqual([]);
  });
