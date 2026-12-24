import { test, expect } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 오늘의 문제와 골고루 바구니: 작은 폰에서 어떤 놀이가 나와도 답 단추가 밀지 않아도 보이고, 놀이판이 넉넉하다
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const half = Math.ceil(ALL.length / 2);

for (const [width, height, board] of [[375, 553, 118], [390, 664, 158], [750, 340, 158]] as const)
  for (const [part, ids] of [['앞', ALL.slice(0, half)], ['뒤', ALL.slice(half)]] as const)
    test(`오늘의 문제: 답 단추가 다 보인다 ${width}×${height} (${part} 놀이들)`, async ({ context }) => {
      await seed(context, { save: makeSave({ completedLessons: ALL }), locale: 'ko' });
      await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
      const problems: string[] = [];
      const shrunk: string[] = []; // 줄인 장면 (알려만 준다)
      for (const id of ids) {
        // 놀이마다 새 탭에서, 오늘 문제로 고른 놀이를 바꿔 연다 (한 탭을 열 번 넘게 새로 고치면 리눅스의 WebKit 이 죽는다)
        const page = await context.newPage();
        await page.setViewportSize({ width, height });
        await page.addInitScript((lessonId) => {
          const d = new Date();
          const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          localStorage.setItem('mathTown.dailyPick', JSON.stringify({ date, lessonId }));
        }, id);
        await page.goto('/');
        await startApp(page);
        await page.locator('[data-daily]').click();
        await expect(page.locator('[data-play-board]')).toBeVisible();
        await page.waitForTimeout(250);
        const measure = () => page.evaluate(() => {
          const el = document.querySelector('[data-play-board]')!;
          const sec = el.getBoundingClientRect();
          const buttons = [...document.querySelectorAll('[role=group] button')].map((b) => b.getBoundingClientRect());
          return {
            count: buttons.length,
            bottom: Math.round(Math.max(...buttons.map((b) => b.bottom))),
            small: Math.round(Math.min(...buttons.map((b) => Math.min(b.width, b.height)))),
            board: Math.round(sec.height),
            wide: el.scrollWidth > el.clientWidth + 1,
            // 밀 수 있는 만큼과, 장면의 아래 끝이 놀이판 밖으로 나간 만큼 (줄인 뒤의 실제 자리)
            under: Math.round(Math.max(el.scrollHeight - el.clientHeight, el.querySelector('[data-scene]')!.getBoundingClientRect().bottom - sec.bottom)),
            shrink: document.querySelector('[data-shrink]')?.getAttribute('data-shrink') ?? '',
          };
        });
        let m = await measure();
        for (let i = 0; i < 10 && m.under > 24; i++) {
          await page.waitForTimeout(200); // 느린 기계에서는 재고 줄이는 데 몇 프레임이 걸린다
          m = await measure();
        }
        if (m.count < 2) problems.push(`${id}: 답 단추 ${m.count}`);
        if (m.bottom > height) problems.push(`${id}: 답 단추 아래 끝 ${m.bottom}/${height}`);
        if (m.small < 47.5) problems.push(`${id}: 작은 답 단추 ${m.small}`);
        if (m.board < board) problems.push(`${id}: 놀이판 높이 ${m.board}`);
        if (m.wide) problems.push(`${id}: 놀이판 가로 넘침`);
        if (m.under > 24) problems.push(`${id}: 놀이판 안에서 ${m.under}px 숨음 (줄이기 ${m.shrink})`); // 셀 물건이 가려지지 않게
        if (m.shrink) shrunk.push(`${id} ${m.shrink}`);
        await page.close();
      }
      console.info(`${width}x${height} 줄인 장면: ${shrunk.join(', ') || '없음'}`);
      expect(problems).toEqual([]);
    });

test('골고루 바구니도 아이폰 SE 에서 답 단추가 다 보인다', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await seed(context, { save: makeSave({ completedLessons: ALL.slice(0, 8) }), locale: 'ko' });
  await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
  await page.goto('/');
  await startApp(page);
  await page.locator('[data-basket-open]').click();
  const board = page.locator('[data-play-board]');
  await expect(board).toBeVisible();
  const last = (await page.locator('[role=group] button').last().boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(553);
  expect((await board.boundingBox())!.height).toBeGreaterThanOrEqual(118);
});
