import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { collectProblems, makeSave, readSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';
import { WAYS, mash } from './mash';
import { answerOf } from '../src/features/math/answers';
import { basketLessons, chooseBasket } from '../src/features/basket/basket';

// 마음껏 풀기: 끝낸 놀이의 문제만 원하는 만큼 (내 방의 작은 단추)
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };

async function openRoom(page: Page, completed: string[], locale: 'en' | 'ko' = 'en', settings: object = QUIET) {
  await seed(page.context(), { save: makeSave({ completedLessons: completed }), locale });
  await page.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), settings);
  await page.goto('/');
  await startApp(page);
}

const choices = (page: Page) => page.getByRole('group', { name: /^(Answer choices|답 고르기)$/ }).getByRole('button');

// n 번째 사과를 얻을 때까지 아무거나 누른다. 같이 찾은 답일 때만 '다음'이 나온다
async function solveUntil(page: Page, n: number) {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const next = [...document.querySelectorAll<HTMLButtonElement>('main button')].find((b) => b.innerText.trim() === 'Next');
          const open = [...document.querySelectorAll<HTMLButtonElement>('[role=group] button:not([disabled]), [data-play-board] button:not([disabled])')].filter((b) => b.getClientRects().length > 0);
          const count = Number(document.querySelector('[data-practice-apples]')?.getAttribute('data-practice-apples') ?? document.querySelector('[data-practice-rest]')?.getAttribute('data-practice-rest'));
          (next ?? open[Math.floor(Math.random() * open.length)])?.click();
          return count;
        }),
      { timeout: 90_000 * Math.max(1, n / 5), intervals: [80] },
    )
    .toBeGreaterThanOrEqual(n);
}

test('놀이를 끝내기 전에는 마음껏 풀기 단추가 없다', async ({ page }) => {
  await openRoom(page, []);
  await expect(page.locator('[data-practice-open]')).toHaveCount(0);
});

test('끝낸 놀이의 종류만 고를 수 있고, ← 는 내 방으로 간다', async ({ page }) => {
  await openRoom(page, ['counting1', 'patterns1']);
  await page.locator('[data-practice-open]').click();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>practice');
  expect(await page.locator('[data-practice-kind]').evaluateAll((els) => els.map((e) => e.getAttribute('data-practice-kind')))).toEqual(['mix', 'counting', 'patterns']);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-practice-open]')).toBeVisible();
});

test('스무 문제를 풀면 더 할지 물어보고, 더 풀기·그만하기·다른 문제 고르기가 되며 저장은 그대로다', async ({ page }) => {
  test.setTimeout(240_000);
  const problems = collectProblems(page);
  await openRoom(page, ['counting1', 'patterns1']);
  const before = JSON.stringify((await readSave(page)).game);
  await page.locator('[data-practice-open]').click();
  await page.locator('[data-practice-kind="patterns"]').click();
  await solveUntil(page, 20);
  await expect(page.locator('[data-practice-rest="20"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(en.practice.rest)).toBeVisible();
  await page.getByRole('button', { name: en.practice.more }).click();
  await expect(page.locator('[data-play-board]')).toBeVisible();
  await page.getByRole('button', { name: en.practice.stop, exact: true }).click();
  await expect(page.locator('[data-practice-rest="20"]')).toBeVisible();
  await page.getByRole('button', { name: en.practice.other }).click();
  await page.locator('[data-practice-kind="mix"]').click();
  await expect(choices(page).first()).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-practice-open]')).toBeVisible();
  expect(JSON.stringify((await readSave(page)).game)).toBe(before);
  expect(problems).toEqual([]);
});

// 맞히면 설명도 '다음'도 없이 바로 다음 문제. 바로 '그만하기'를 눌러도 그 문제까지 센다
test('짧은 질문만 나오고, 맞히면 저절로 다음 문제로 넘어간다', async ({ page }) => {
  await openRoom(page, ['addition1']);
  await page.locator('[data-practice-open]').click();
  await page.locator('[data-practice-kind="addition"]').click();
  const question = page.getByText(/^\d+ \+ \d+ = \?$/);
  for (let i = 1; i <= 4; i++) {
    const [a, b] = (await question.innerText()).match(/\d+/g)!.map(Number);
    await choices(page).filter({ hasText: new RegExp(`^${a + b}$`) }).click();
    await expect(page.locator('[data-practice-apples]')).toHaveAttribute('data-practice-apples', String(i));
    await expect(page.getByRole('button', { name: en.math.next, exact: true })).toHaveCount(0);
    if (i < 4) await expect(question).toBeVisible();
  }
  await page.getByRole('button', { name: en.practice.stop, exact: true }).click();
  await expect(page.locator('[data-practice-rest="4"]')).toBeVisible();
});

// 두 번 틀려 직접 해 보기를 끝낸 뒤 또 틀리면, 시범이 끝까지 돌고 답이 나와야 한다 (바구니에서 시범이 멈추던 문제)
test('골고루 바구니: 직접 해 본 뒤 또 틀려도 같이 해 보기 시범이 끝난다', async ({ page }) => {
  const ids = ['counting1', 'addition1', 'subtraction1'] as const;
  await openRoom(page, [...ids]);
  const now = new Date();
  const [first] = basketLessons(chooseBasket(ids, {}, now), now);
  await page.locator('[data-basket-open]').click();
  const wrong = first.applyChoices.filter((c) => c !== answerOf(first.apply)).slice(0, 3);
  expect(wrong).toHaveLength(3);
  for (const [i, c] of wrong.entries()) {
    if (i === 2) {
      // 직접 해 보기: 놀이판의 물건을 모두 누르면 답 단추가 다시 켜진다
      const item = page.locator('[data-play-board] button:not([disabled])');
      while ((await item.count()) > 0) await item.first().click();
    }
    await choices(page).filter({ hasText: new RegExp(`^${c}$`) }).click();
  }
  await expect(page.getByText(en.math.foundTogether)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: en.math.next, exact: true })).toBeVisible();
});

// 작은 단추가 셋이어도 메뉴 여섯 개가 밀지 않고 다 보인다 (shortScreen.spec.ts 와 같은 크기)
for (const [locale, width, height] of [['ko', 390, 664], ['en', 390, 664], ['ko', 375, 553], ['en', 375, 553], ['ko', 750, 340], ['en', 750, 340]] as const)
  test(`작은 단추가 셋일 때도 내 방 메뉴가 다 보인다 ${locale} ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openRoom(page, ALL.slice(0, 4), locale);
    await expect(page.locator('[data-room-extras] [data-small]')).toHaveCount(3);
    const menu = page.locator('nav.grid button');
    await expect(menu).toHaveCount(6);
    for (const box of await menu.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) expect(box.bottom).toBeLessThanOrEqual(height + 1);
  });

// 내 방의 작은 단추 셋과 종류 고르기가 어떤 크기·말·글씨에서도 잘리지 않는다
for (const way of [...WAYS, { name: ' (키 큰 폰)', locale: 'en', text: 'normal', size: { width: 390, height: 844 } }, { name: ' (좁은 폰 영어)', locale: 'en', text: 'normal', size: { width: 320, height: 568 } }] as const)
  test(`마음껏 풀기 화면 맞춤과 마구 눌러 보기${way.name}`, async ({ page }, info) => {
    test.skip(info.project.name === 'iphone' && way.name !== '', '다른 크기와 말은 크로미움에서만');
    test.setTimeout(170_000);
    if (info.project.name !== 'iphone') await page.setViewportSize(way.size);
    const words = way.locale === 'en' ? en : ko;
    const problems = collectProblems(page);
    await openRoom(page, ALL.slice(0, 8), way.locale, { ...QUIET, textSize: way.text });
    const cut = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-room-extras] [data-small], [data-room-extras] [data-small] .line-clamp-2, [data-practice-kind]')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2 || r.right > innerWidth + 1 || r.height < 16;
          })
          .map((b) => `${b.innerText.trim()} ${b.scrollWidth}/${b.clientWidth} ${b.scrollHeight}/${b.clientHeight}`),
      );
    await expect(page.locator('[data-practice-open]')).toBeVisible();
    await expect(page.locator('[data-room-extras] [data-small]')).toHaveCount(3);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/room${way.name}.png` });
    expect(await cut()).toEqual([]);
    await page.locator('[data-practice-open]').click();
    await expect(page.locator('[data-practice-kind="mix"]')).toBeVisible();
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/pick${way.name}.png` });
    expect(await cut()).toEqual([]);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    await page.locator('[data-practice-kind="mix"]').click();
    await expect(page.locator('[data-play-board]')).toBeVisible();
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/solve${way.name}.png` });
    const r = await mash(page, { presses: 90, ms: 45_000, leave: [words.practice.stop, words.a11y.goBack], field: '[data-play-board]', outside: true });
    expect(r.stuck).toBe(false);
    expect(r.tight).toEqual([]);
    // 마구 눌러 쉬는 화면에 있을 수도 있다. 거기가 아니면 그만하기로
    const rest = page.locator('[data-practice-rest]');
    if ((await page.locator('[data-play-board]').count()) > 0) await page.getByRole('button', { name: words.practice.stop, exact: true }).click();
    if (await rest.count()) {
      for (const name of [words.practice.more, words.daily.back]) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 0.99 });
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/rest${way.name}.png` });
    }
    expect(problems).toEqual([]);
  });
