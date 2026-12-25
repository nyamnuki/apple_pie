import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { PICTURES, type PictureId } from '../src/features/dots/dots';

// 점 이어 그림 그리기: 바람 언덕 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.dots', JSON.stringify({ stage: s }));
  }, stage);

async function openDots(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Windy Hill/);
  await page.locator('[data-dots-open]').getByRole('button', { name: new RegExp(en.dots.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.dots.title);
}
const board = (page: Page) => page.locator('[data-dots-board]');
const dot = (page: Page, n: number) => page.locator(`[data-dot="${n}"]`);

// 이 판의 처음 수와 뛰는 수는 안내 문장에서 읽는다
async function rule(page: Page) {
  const text = (await page.getByText(/^Start at \d+/).first().textContent())!;
  const picture = (await board(page).getAttribute('data-dots-board')) as PictureId;
  return { start: Number(/Start at (\d+)/.exec(text)![1]), step: Number(/count by (\d+)s/.exec(text)?.[1] ?? 1), length: PICTURES[picture].length };
}
async function finishPicture(page: Page) {
  const { start, step, length } = await rule(page);
  for (let i = 0; i < length; i++) await dot(page, start + step * i).click();
  await expect(board(page)).toHaveAttribute('data-dots-state', 'done');
  await expect(page.locator('[data-dots-picture]')).toBeVisible();
}

test('세 그림을 이으면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openDots(page);
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>dots');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  for (let i = 0; i < 3; i++) {
    expect((await rule(page)).start).toBe(1);
    await expect(dot(page, 1)).toHaveAttribute('data-dot-glow', ''); // 시작할 점은 반짝인다
    await finishPicture(page);
    await page.getByRole('button', { name: i === 2 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-dots-summary] li')).toHaveCount(3);
  expect(await page.evaluate(() => localStorage.getItem('mathTown.dots'))).toBe('{"stage":1}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-dots-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('5씩 뛰어 센다. 차례가 아닌 수는 이어지지 않고, 두 번 틀리거나 힌트를 누르면 다음 점이 반짝인다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 3);
  await openDots(page);
  const { start, step, length } = await rule(page);
  expect([start, step]).toEqual([5, 5]);
  await dot(page, 5).click();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '1');
  await expect(page.locator('[data-dot-glow]')).toHaveCount(0);
  // 차례에 없는 수 (5의 배수가 아닌 점)
  const numbers = await page.locator('[data-dot]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-dot'))));
  const stranger = numbers.find((n) => n % 5 !== 0)!;
  expect(stranger).toBeTruthy();
  await dot(page, stranger).click();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '1');
  await expect(page.getByText('Find the number that is 5 more than 5.')).toBeVisible();
  await dot(page, 20).click();
  await expect(dot(page, 10)).toHaveAttribute('data-dot-glow', '');
  await dot(page, 5).click(); // 이미 이은 점은 눌러도 그대로
  await dot(page, 10).click();
  await expect(page.locator('[data-dot-glow]')).toHaveCount(0);
  await page.locator('[data-hint-button]').click();
  await expect(dot(page, 15)).toHaveAttribute('data-dot-glow', '');
  for (let i = 2; i < length; i++) await dot(page, 5 + 5 * i).click();
  await expect(board(page)).toHaveAttribute('data-dots-state', 'done');
});

test('손가락을 떼지 않고 그어도 이어지고, 처음부터 다시 할 수 있다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  await openDots(page);
  const center = async (n: number) => {
    const r = (await dot(page, n).boundingBox())!;
    return [r.x + r.width / 2, r.y + r.height / 2] as const;
  };
  await page.mouse.move(...(await center(1)));
  await page.mouse.down();
  for (const n of [2, 3, 4]) await page.mouse.move(...(await center(n)), { steps: 6 });
  await page.mouse.up();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '4');
  await page.locator('[data-dots-clear]').click();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '0');
});

// 작은 폰에서도 점 단추가 서로 덮지 않고 판 안에 있다
for (const [width, height] of [
  [320, 640],
  [375, 553],
  [390, 664],
  [667, 331],
] as const)
  test(`점의 자리 ${width}x${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }) });
    await setup(context, 3);
    await openDots(page);
    const found = await page.evaluate(() => {
      const box = document.querySelector('[data-dots-board]')!.closest('section')!.getBoundingClientRect();
      const dots = [...document.querySelectorAll('[data-dot]')].map((e) => ({ n: e.getAttribute('data-dot'), r: e.getBoundingClientRect() }));
      const out: string[] = [];
      for (const [i, a] of dots.entries()) {
        if (a.r.left < box.left - 1 || a.r.right > box.right + 1 || a.r.top < box.top - 1 || a.r.bottom > box.bottom + 1) out.push(`판 밖 ${a.n}`);
        // 보이는 동그라미(40px)끼리 겹치지 않는다
        for (const b of dots.slice(i + 1)) if (Math.hypot(a.r.x - b.r.x, a.r.y - b.r.y) < 41) out.push(`겹침 ${a.n} ${b.n} ${Math.round(Math.hypot(a.r.x - b.r.x, a.r.y - b.r.y))}`);
      }
      return out;
    });
    expect(found).toEqual([]);
    await finishPicture(page);
  });
