import { test, expect, type Page } from '@playwright/test';
import { answersFor, expectTried, goToRegion, makeSave, playCountingApples, seed, startApp, waitLastButtonEnabled } from './helpers';
import { en } from '../src/i18n/locales/en';

// 흐려서 읽기 어려웠던 곳들 (2026-12-27): 골라 본 답, 아직 안 해 본 그림, 누를 수 없는 단추, 남은 잎.
// 진한 나무색 단추는 한 화면에 하나.

// 글자색과 단추 바탕의 대비 (반투명 바탕은 크림색 종이 위에 얹어 계산)
const contrast = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).evaluate((el) => {
    const nums = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const paper = [255, 245, 223];
    const on = (c: number[], under: number[]) => under.map((u, i) => c[i] * (c[3] ?? 1) + u * (1 - (c[3] ?? 1)));
    const s = getComputedStyle(el);
    const bg = on(nums(s.backgroundColor), paper);
    const fg = on(nums(s.color), bg);
    const light = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [a, b] = [light(bg), light(fg)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });

test('수 세기 놀이: 누를 수 없는 다음 글자와 남은 잎이 보이고, 틀린 답은 흐려지지 않는다', async ({ page, context }) => {
  await seed(context, { locale: 'en' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start', exact: true }).click(); // 처음 온 아이는 바로 첫 놀이로
  const next = page.getByRole('button', { name: en.math.next, exact: true });
  await next.click();
  await expect(next).toBeDisabled();
  expect(await contrast(page, en.math.next)).toBeGreaterThan(4.5);
  await expect(page.locator('[data-leaf-state="todo"] path').first()).toHaveAttribute('stroke', 'rgb(89 72 60 / 0.7)');

  const apple = page.getByRole('button', { name: 'Count this one' });
  while (await apple.count()) await apple.first().click();
  await waitLastButtonEnabled(page);
  await next.click();
  const choices = page.getByRole('group', { name: en.math.a11y.choicesLabel });
  await choices.getByRole('button').first().click();
  await expect(next).toBeEnabled({ timeout: 45_000 });
  await next.click();
  await next.click();
  const right = String(answersFor('counting1').apply);
  const labels = await choices.getByRole('button').allInnerTexts();
  const wrong = labels.findIndex((x) => x !== right);
  await choices.getByRole('button').nth(wrong).click();
  await expectTried(choices.getByRole('button').nth(wrong));
  await expect(choices.getByRole('button').nth(wrong)).toHaveCSS('text-decoration-line', 'line-through');
});

test('스티커 도감: 아직 안 해 본 그림도 제 색으로, 점선 테두리로 구분한다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^Sticker Book/ }).click();
  const later = page.locator('[data-skill-status="later"] button').first();
  await expect(later).toHaveCSS('border-top-style', 'dashed');
  await expect(later.locator('span').first()).toHaveCSS('opacity', '1');
  await expect(later.locator('span').first()).toHaveCSS('filter', 'none');
  await expect(page.locator('[data-skill]:not([data-skill-status="later"]) button').first()).toHaveCSS('border-top-style', 'solid');
});

test('보상 화면: 진한 나무색 단추는 하나뿐이고 공방 가는 길은 남아 있다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  const yes = page.getByRole('button', { name: en.check.yes, exact: true });
  await expect(yes).toBeVisible();
  const wood = await yes.evaluate((el) => getComputedStyle(el).backgroundColor);
  const same = await page.locator('main button').evaluateAll((els, c) => els.filter((e) => getComputedStyle(e).backgroundColor === c).length, wood);
  expect(same).toBe(1);
  await expect(page.getByRole('button', { name: /Workshop/ })).toBeVisible();
});

for (const [width, height, text] of [[844, 390, 'normal'], [375, 553, 'normal'], [390, 844, 'xlarge']] as const) {
  test(`큰 지도: 루루가 선 마을 이름표가 지도 창 안에 다 보인다 (${width}x${height}, ${text})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
    await context.addInitScript((t) => localStorage.setItem('mathTown.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}'), textSize: t })), text);
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.locator('[data-lulu]')).toHaveAttribute('data-at', 'village-acornVillage');
    await expect(page.locator('[data-bubble]')).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const w = document.querySelector('[data-world]')!.getBoundingClientRect();
          const p = document.querySelector('[data-plate-for="acornVillage"]')!.getBoundingClientRect();
          return p.left >= w.left && p.right <= w.right && p.top >= w.top && p.bottom <= w.bottom;
        }),
      )
      .toBe(true);
  });
}
