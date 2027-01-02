import { test, expect, type Page } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 놀이판 안의 세는 칸: 칸 사이를 눌러도 가장 가까운 칸이 눌리고, 이미 센 것 옆은 세지 않는다 (src/features/math/fields/nearTap.ts)
async function openDaily(page: Page, lessonId: string) {
  await seed(page.context(), { save: makeSave({ completedLessons: LESSONS.map((l) => l.id), lessonStats: { [lessonId]: { plays: 3, firstTry: 3, hints: 0, lastPlayed: '2026-11-01T00:00:00Z', boost: 3 } } }), locale: 'ko' });
  await page.context().addInitScript((id) => {
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('mathTown.dailyPick', JSON.stringify({ date, lessonId: id }));
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, mathLevel: 'hard' }));
  }, lessonId);
  await page.setViewportSize({ width: 375, height: 553 });
  await page.goto('/');
  await startApp(page);
  await page.locator('[data-daily]').click();
  await expect(page.locator('[data-play-board] button[data-token]').first()).toBeVisible();
  await page.waitForTimeout(400); // 놀이판이 장면을 재고 줄일 때까지
}

test('칸 사이를 눌러도 가까운 칸이 세어지고, 센 것 옆과 두 번 톡톡은 더 세지 않는다', async ({ page }) => {
  await openDaily(page, 'counting1');
  const open = page.locator('[data-play-board] button[data-token]');
  const counted = page.locator('[data-play-board] [data-token]:not(button)');
  const total = await open.count();
  const boxes = (await page.locator('[data-play-board] [data-token]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) as DOMRect[];
  const [a, b, c] = boxes;
  expect(b.top).toBe(a.top); // 한 줄에 나란히
  const gap = b.left - a.right;
  expect(gap).toBeGreaterThan(2);
  const y = a.top + a.height / 2;

  // 첫째와 둘째 사이, 둘째 쪽: 누르는 동안 둘째가 눌린 모습이고, 떼면 둘째가 세어진다
  await page.mouse.move(b.left - gap * 0.3, y);
  await page.mouse.down();
  await expect(open.nth(1)).toHaveAttribute('data-pressed', '');
  await page.mouse.up();
  await expect(counted).toHaveCount(1);
  await expect(page.locator('[data-pressed]')).toHaveCount(0);
  const where = await counted.first().evaluate((e) => e.getBoundingClientRect().left);
  expect(Math.abs(where - b.left)).toBeLessThan(2);

  // 이미 센 둘째 쪽으로 빗나간 누름은 첫째를 세지 않는다
  await page.waitForTimeout(350);
  await page.mouse.click(b.left - gap * 0.3, y);
  await page.waitForTimeout(100);
  await expect(counted).toHaveCount(1);

  // 센 둘째와 셋째 사이, 셋째 쪽을 톡톡 두 번: 하나만
  await page.waitForTimeout(350);
  const x = c.left - gap * 0.3;
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await expect(counted).toHaveCount(2);
  await page.waitForTimeout(100);
  await expect(open).toHaveCount(total - 2);
});

test('칸에서 먼 곳이나 놀이판 밖을 누른 것은 세지 않는다', async ({ page }) => {
  await openDaily(page, 'subtraction1');
  const crossed = page.locator('[data-play-board] button[data-token] svg[data-icon]'); // 덜어 낸 것의 ✕
  const before = await crossed.count();
  const last = await page.locator('[data-play-board] button[data-token]').last().evaluate((e) => e.getBoundingClientRect().toJSON() as DOMRect);
  const board = await page.locator('[data-play-board]').evaluate((e) => e.getBoundingClientRect().toJSON() as DOMRect);
  const far = { x: board.left + 6, y: board.top + 6 };
  const near = await page.locator('[data-play-board] button[data-token]').evaluateAll((els, p) => Math.min(...els.map((e) => { const r = e.getBoundingClientRect(); return Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom)); })), far);
  if (near > 30) {
    await page.mouse.click(far.x, far.y);
    await page.waitForTimeout(100);
    expect(await crossed.count()).toBe(before);
  }
  // 바로 아래로 조금 빗나간 것은 마지막 것이 눌린다
  await page.waitForTimeout(350);
  await page.mouse.click(last.left + last.width / 2, last.bottom + 3);
  await expect(crossed).toHaveCount(before + 1);
});
