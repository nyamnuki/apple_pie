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
  expect(b.left - a.right).toBeGreaterThan(2);
  const y = a.top + a.height / 2;

  // 첫째와 둘째 사이, 둘째 쪽: 누르는 동안 둘째가 눌린 모습이고, 떼면 둘째가 세어진다
  await page.mouse.move(b.left - 1, y);
  await page.mouse.down();
  await expect(open.nth(1)).toHaveAttribute('data-pressed', '');
  await page.mouse.up();
  await expect(counted).toHaveCount(1);
  await expect(page.locator('[data-pressed]')).toHaveCount(0);
  const where = await counted.first().evaluate((e) => e.getBoundingClientRect().left);
  expect(Math.abs(where - b.left)).toBeLessThan(2);

  // 이미 센 둘째 쪽으로 빗나간 누름은 첫째를 세지 않는다
  await page.waitForTimeout(350);
  await page.mouse.click(b.left - 1, y);
  await page.waitForTimeout(100);
  await expect(counted).toHaveCount(1);

  // 센 둘째와 셋째 사이, 셋째 쪽을 톡톡 두 번: 하나만
  await page.waitForTimeout(350);
  const x = c.left - 1;
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await expect(counted).toHaveCount(2);
  await page.waitForTimeout(100);
  await expect(open).toHaveCount(total - 2);
});

test('덜어 내는 칸도 바로 아래로 빗나간 누름을 받고, 놀이판 밖은 그대로다', async ({ page }) => {
  await openDaily(page, 'subtraction1');
  const gone = page.locator('[data-play-board] button[data-token] svg[data-icon]'); // 덜어 낸 것의 ✕
  await expect(gone).toHaveCount(0);
  const last = (await page.locator('[data-play-board] button[data-token]').last().boundingBox())!;
  const bubble = (await page.locator('p[aria-live="polite"]').first().boundingBox())!;
  await page.mouse.click(bubble.x + bubble.width / 2, bubble.y + bubble.height / 2);
  await page.waitForTimeout(350);
  await expect(gone).toHaveCount(0);
  await page.mouse.click(last.x + last.width / 2, last.y + last.height + 3);
  await expect(gone).toHaveCount(1);
});
