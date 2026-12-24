import { test, expect } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 주소창이 있는 아이폰 사파리처럼 낮은 세로 화면 (홈 화면에 설치하면 더 길다)
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const ALL = LESSONS.map((l) => l.id);

test.beforeEach(async ({ context }) => {
  await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
});

for (const locale of ['ko', 'en'] as const)
  test(`아이폰 사파리 크기에서 내 방 메뉴 여섯 개가 밀지 않아도 다 보인다 ${locale}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await seed(context, { save: makeSave({ completedLessons: ALL }), locale });
    await page.goto('/');
    await startApp(page);
    const menu = page.locator('nav.grid button');
    await expect(menu).toHaveCount(6);
    for (const box of await menu.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(box.bottom).toBeLessThanOrEqual(664);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(64);
    }
    // 방도 너무 작아지지 않는다
    expect((await page.locator('main section').first().boundingBox())!.height).toBeGreaterThanOrEqual(160);
  });

// 덜어 내기는 안내가 길어 놀이판이 가장 좁다
for (const [width, height, board] of [[390, 664, 230], [375, 553, 170]] as const)
  test(`낮은 화면 ${width}×${height}에서도 '다음'이 보이고 놀이판이 넉넉하다`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ALL.filter((x) => x !== 'subtraction1') }), locale: 'ko' });
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: '놀이하기', exact: true }).click();
    await goToRegion(page, /^도토리 마을/);
    await page.getByRole('button', { name: '덜어 내기' }).first().click();
    const next = page.getByRole('button', { name: '다음', exact: true });
    await expect(next).toBeVisible();
    const box = (await next.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect((await page.locator('[data-play-board]').boundingBox())!.height).toBeGreaterThanOrEqual(board);
  });
