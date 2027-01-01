import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave } from './helpers';
import { en } from '../src/i18n/locales/en';
import { boxOf, strokesOf } from '../src/features/trace/trace';

// 숫자 따라 그리기: 도토리 마을 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const setup = (context: Context, stage: number | null = null, extra: object = {}) =>
  context.addInitScript(
    ([s, e]) => {
      if (localStorage.getItem('mathTown.settings')) return;
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, ...(e as object) }));
      if (s !== null) localStorage.setItem('mathTown.trace', JSON.stringify({ stage: s }));
    },
    [stage, extra] as const,
  );

async function openTrace(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.locator('[data-trace-open]').getByRole('button', { name: new RegExp(en.trace.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.trace.title);
}

const board = (page: Page) => page.locator('[data-trace-board]');

// 숫자 칸의 자리를 화면 자리로
async function spot(page: Page) {
  const r = (await board(page).boundingBox())!;
  const { w, h } = boxOf(Number(await board(page).getAttribute('data-trace-board')));
  const scale = Math.min(r.width / w, r.height / h);
  return { scale, at: (q: { x: number; y: number }) => [r.x + (r.width - w * scale) / 2 + q.x * scale, r.y + (r.height - h * scale) / 2 + q.y * scale] as const };
}

async function traceDigit(page: Page, n: number) {
  const { at } = await spot(page);
  for (const pts of strokesOf(n)) {
    await page.mouse.move(...at(pts[0]));
    await page.mouse.down();
    for (let i = 4; i < pts.length; i += 4) await page.mouse.move(...at(pts[i]));
    await page.mouse.move(...at(pts[pts.length - 1]));
    await page.mouse.up();
  }
}

test('다섯 숫자를 따라 그리면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context);
  await openTrace(page);
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>trace');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.stickers]);
  };
  const before = await progress();
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  for (let n = 1; n <= 5; n++) {
    await expect(board(page)).toHaveAttribute('data-trace-board', String(n));
    await expect(page.locator('[data-trace-apple]')).toHaveCount(n); // 그 수만큼의 사과
    await expect(page.locator('[data-trace-arrow]').first()).toBeAttached();
    await traceDigit(page, n);
    await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
    await expect(page.locator('[data-answer-mark]')).toHaveAttribute('data-answer-mark', 'right'); // 다른 놀이와 같은 ✓ 표시
    await page.getByRole('button', { name: n === 5 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-trace-summary] li')).toHaveCount(5);
  expect(await page.evaluate(() => localStorage.getItem('mathTown.trace'))).toBe('{"stage":1}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-trace-open] [data-bonus-played]')).toBeVisible();
});

test('거꾸로 그리면 써지지 않고, 손을 떼면 그 자리에서 이어 그린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context);
  await openTrace(page);
  const [pts] = strokesOf(1);
  const { at } = await spot(page);
  // 아래에서 위로
  await page.mouse.move(...at(pts[pts.length - 1]));
  await page.mouse.down();
  for (let i = pts.length - 1; i >= 14; i -= 2) await page.mouse.move(...at(pts[i]));
  await page.mouse.up();
  await expect(board(page)).toHaveAttribute('data-trace-at', '0');
  // 반만 그리고 떼기
  await page.mouse.move(...at(pts[0]));
  await page.mouse.down();
  await page.mouse.move(...at(pts[12]), { steps: 4 });
  await page.mouse.up();
  await expect(board(page)).toHaveAttribute('data-trace-state', 'write');
  expect(Number(await board(page).getAttribute('data-trace-at'))).toBeGreaterThan(9);
  await page.locator('[data-trace-clear]').click(); // 처음부터
  await expect(board(page)).toHaveAttribute('data-trace-at', '0');
  await page.mouse.move(...at(pts[0]));
  await page.mouse.down();
  await page.mouse.move(...at(pts[12]), { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(...at(pts[12]));
  await page.mouse.down();
  await page.mouse.move(...at(pts[pts.length - 1]), { steps: 4 });
  await page.mouse.up();
  await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
});

test('힌트를 누르면 별이 길을 보여 주고, 키보드로도 그릴 수 있다. 마지막 단계는 점선과 화살표가 없다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, 2);
  await openTrace(page);
  await expect(page.locator('[data-trace-arrow]')).toHaveCount(0);
  await page.locator('[data-hint-button]').click();
  await expect(page.locator('[data-trace-star]')).toBeAttached();
  await board(page).focus();
  for (let i = 0; i < 20 && (await board(page).getAttribute('data-trace-state')) !== 'done'; i++) await page.keyboard.press('Enter');
  await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
});

test('엉뚱한 곳에서 두 번 시작하면 별이 길을 다시 보여 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, 2);
  await openTrace(page);
  const { at } = await spot(page);
  const n = Number(await board(page).getAttribute('data-trace-board'));
  // 숫자 칸 밖(사과 쪽)에서 긋기: 어느 숫자의 길과도 멀다
  const wrong = async () => {
    await page.mouse.move(...at({ x: 150, y: 20 }));
    await page.mouse.down();
    await page.mouse.move(...at({ x: 150, y: 120 }), { steps: 4 });
    await page.mouse.up();
  };
  await wrong();
  await expect(page.locator('[data-trace-star]')).toHaveCount(0);
  await wrong();
  await expect(page.locator('[data-trace-star]')).toBeAttached();
  await traceDigit(page, n); // 별이 보여 주는 중에도 바로 그릴 수 있다
  await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
});

test('처음 배우는 단계에서는 숫자마다 별이 그리는 차례를 먼저 보여 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, null, { reduceMotion: false });
  await openTrace(page);
  await expect(page.locator('[data-trace-star]')).toBeAttached();
  await expect(board(page)).toHaveAttribute('data-trace-state', 'write', { timeout: 15_000 });
  await expect(page.locator('[data-trace-dot]')).toBeAttached();
  await traceDigit(page, 1);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(board(page)).toHaveAttribute('data-trace-board', '2');
  await expect(page.locator('[data-trace-star]')).toBeAttached();
});

test('두 자리 수: 앞자리부터 두 숫자를 그리면 10막대와 낱개로 보여 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, 3);
  await openTrace(page);
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator('[data-trace-progress]')).toHaveAttribute('data-trace-progress', String(i));
    const n = Number(await board(page).getAttribute('data-trace-board'));
    expect(n).toBeGreaterThanOrEqual(10);
    expect(n).toBeLessThanOrEqual(20);
    await expect(page.locator('[data-trace-rod]')).toHaveCount(Math.floor(n / 10));
    await expect(page.locator('[data-trace-one]')).toHaveCount(n % 10);
    await traceDigit(page, n);
    await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
    await expect(page.getByText(`Yes! ${n}! One long bar is 10.`)).toBeVisible();
    await page.getByRole('button', { name: i === 5 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-trace-summary] li')).toHaveCount(5);
  expect(await page.evaluate(() => localStorage.getItem('mathTown.trace'))).toBe('{"stage":3}');
});

test('두 자리 수도 작은 폰에서 손가락으로 그릴 만큼 크다', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, 3);
  await openTrace(page);
  const { scale } = await spot(page);
  expect(140 * scale).toBeGreaterThan(150);
  await traceDigit(page, Number(await board(page).getAttribute('data-trace-board')));
  await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
});

// 작은 폰에서도 숫자가 손가락으로 그릴 만큼 크다 (숫자 한 칸 높이)
for (const [width, height] of [
  [375, 553],
  [390, 664],
  [667, 331],
] as const)
  test(`숫자 크기 ${width}x${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
    await setup(context);
    await openTrace(page);
    const { scale } = await spot(page);
    expect(140 * scale).toBeGreaterThan(height < 400 ? 140 : 190);
    await traceDigit(page, 1);
    await expect(board(page)).toHaveAttribute('data-trace-state', 'done');
  });
