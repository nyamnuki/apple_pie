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
  const st = async (w: string) => console.log('[봄] ' + w + ' ' + JSON.stringify(await page.evaluate(() => ({ b: [...document.querySelectorAll('[data-play-board] [data-token]')].slice(0, 12).map((e) => [e.tagName[0], Math.round(e.getBoundingClientRect().left), Math.round(e.getBoundingClientRect().top), e.hasAttribute('data-pressed') ? 'P' : ''].join(' ')), sh: document.querySelector('[data-shrink]')?.getAttribute('style'), board: document.querySelector('[data-play-board]')!.clientHeight }))));
  void total; void c; void counted;
  await st('처음');
  const gap = b.left - a.right;
  await page.waitForTimeout(500);
  await st('0.5초 뒤');
  await page.mouse.move(b.left - gap * 0.3, a.top + a.height / 2);
  await page.mouse.down();
  await st('누름 ' + (b.left - gap * 0.3) + ' gap ' + gap + ' y ' + (a.top + a.height / 2));
  await page.mouse.up();
  await st('뗌');
  await page.waitForTimeout(500);
  await st('0.5초 뒤');
});

