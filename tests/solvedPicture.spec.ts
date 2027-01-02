import { test, expect, type Page } from '@playwright/test';
import { answersFor, goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
import type { LessonId } from '../src/types/math';

// 맞힌 뒤 그림이 답과 맞고, 다 옮긴 물건이 놀이판 아래로 숨지 않는다 (자체 점검 16~20번, 2027-01-02)
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const t = (key: string) => translate('ko', key);

async function open(page: Page, id: LessonId) {
  await seed(page.context(), { save: makeSave({ completedLessons: ALL.filter((x) => x !== id) }), locale: 'ko' });
  await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기', exact: true }).click();
  await goToRegion(page, new RegExp(`^${t(getRegion(LESSONS.find((l) => l.id === id)!.region).nameKey)}`));
  await page.getByRole('button', { name: t(lessonKey(id, 'title')) }).first().click();
}

const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true });
const choices = (page: Page) => page.getByRole('group', { name: '답 고르기' }).getByRole('button');

async function manipulate(page: Page) {
  await next(page).click();
  const items = page.locator('[data-play-board] button:not([disabled])');
  for (let i = 0; i < 60 && !(await next(page).isEnabled()); i++) {
    const n = await items.count();
    if (n) await items.nth(i % n).click({ timeout: 3000 }).catch(() => {});
    else await page.waitForTimeout(150);
  }
  await expect(next(page)).toBeEnabled();
}

async function solve(page: Page, id: LessonId) {
  await manipulate(page);
  await next(page).click();
  await choices(page).first().click();
  await expect(next(page)).toBeEnabled({ timeout: 40_000 });
  await next(page).click();
  await next(page).click();
  const { lesson, apply } = answersFor(id);
  await choices(page).nth(lesson.applyChoices.findIndex((c) => String(c) === apply)).click();
  await expect(page.locator('[data-cheer="1"]')).toBeVisible();
}

// 놀이판 밖으로 잘린 물건 그림의 수
const hidden = (page: Page) =>
  page.evaluate(() => {
    const board = document.querySelector('[data-play-board]')!;
    const box = board.getBoundingClientRect();
    return [...board.querySelectorAll('[data-scene] img, [data-scene] svg:not([data-icon])')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 4 && (r.bottom > box.bottom + 2 || r.top < box.top - 2);
    }).length;
  });

for (const [width, height] of [[360, 740], [375, 667], [390, 664], [390, 844], [820, 1180]] as const)
  for (const id of ['addition1', 'comparing1'] as const)
    test(`만져 보기 끝: 다 옮긴 물건이 모두 보인다 ${id} ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, id);
      await manipulate(page);
      await expect.poll(() => hidden(page)).toBe(0);
    });

for (const id of ['patterns1', 'makeTen1', 'share1', 'clock1', 'shapes1', 'numberLine1', 'measure1', 'difference1', 'comparing1', 'ordinal1', 'evenOdd1', 'tens1', 'skipCount5'] as const)
  test(`맞힌 뒤: 문제 그림이 남아 답을 보여 준다 ${id}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, id);
    await solve(page, id);
    await expect(page.locator('[data-cheer-scene]')).toBeVisible();
    await expect.poll(() => hidden(page)).toBe(0);
    // 답은 큰 글씨 한 곳에만 (동그라미에 또 쓰지 않는다)
    await expect(page.locator('[data-cheer] [data-count]')).toHaveCount(0);
    if (id === 'patterns1') await expect(page.locator('[data-cheer-scene]').getByRole('img', { name: '다음에 올 것' })).toHaveCount(0);
    if (id === 'makeTen1') await expect(page.locator('[data-cheer] [data-filled]')).toHaveCount(Number(answersFor(id).apply));
    if (id === 'share1') await expect(page.locator('[data-cheer] [data-plate="0"]')).toContainText(answersFor(id).apply);
  });

test('맞힌 뒤: 모은 물건의 수가 답과 같다 (더하기)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 'addition1');
  await solve(page, 'addition1');
  await expect(page.locator('[data-cheer-items]')).toHaveAttribute('data-cheer-items', answersFor('addition1').apply);
});
