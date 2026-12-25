import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { lessonKey } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';
import { lessonForPlay } from '../src/features/math/variation';
import { pieceCount } from '../src/features/math/fields/playScale';
import type { MathLesson } from '../src/types/math';

// 수업의 예상하기·해 보기: 작은 아이폰에서도 셀 물건이 놀이판 아래에 숨지 않는다 (숨으면 아이가 틀리게 센다)
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };

const measure = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector('[data-play-board]')!;
    const sec = el.getBoundingClientRect();
    const under = Math.round(Math.max(el.scrollHeight - el.clientHeight, el.querySelector('[data-scene]')!.getBoundingClientRect().bottom - sec.bottom));
    // 줄인 뒤 가장 작은 물건 그림의 긴 쪽 (단추 그림은 빼고, 10개를 한 덩어리로 읽는 10 상자와 10묶음은 상자째로)
    const icons = [...el.querySelectorAll('[data-scene] img, [data-scene] svg:not([data-icon])')].map((e) => {
      const box = e.closest('[data-ten-box], [data-ten-group]');
      const r = (box ?? e).getBoundingClientRect();
      return box ? r.height : Math.max(r.width, r.height);
    }).filter((w) => w > 0);
    const icon = Math.round(Math.min(...icons, 99));
    return { under, icon, board: Math.round(sec.height), shrink: document.querySelector('[data-shrink]')?.getAttribute('data-shrink') ?? '' };
  });

// 느린 기계에서는 놀이판을 재고 줄이는 데 몇 프레임이 걸린다: 다 보일 때까지 잠깐 기다리고, 그래도 숨으면 그 값을
async function hidden(page: Page) {
  let m = await measure(page);
  for (let i = 0; i < 10 && m.under > 24; i++) {
    await page.waitForTimeout(200);
    m = await measure(page);
  }
  return m;
}

// 가장 어려운 단계(어려움 + 도전 3)에서 물건이 가장 많이 나오는 판
function fullest(lesson: MathLesson): number {
  const pieces = (p: number) => {
    const v = lessonForPlay(lesson, p, 'hard', 3);
    return Math.max(pieceCount(v.predict), pieceCount(v.apply));
  };
  return Array.from({ length: 20 }, (_, i) => i + 1).reduce((best, p) => (pieces(p) > pieces(best) ? p : best), 1);
}

for (const [width, height, level] of [[375, 553, 'normal'], [390, 664, 'normal'], [750, 340, 'normal'], [375, 553, 'hard'], [390, 664, 'hard']] as const)
  for (const lesson of LESSONS.filter((l) => l.area !== 'chain'))
    test(`수업 문제가 한눈에: ${lesson.id} ${width}×${height}${level === 'hard' ? ' 가장 어려운 단계' : ''}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      const plays = level === 'hard' ? fullest(lesson) : 2;
      // 도전 단계가 있는 끝낸 놀이는 바로 예상하기부터
      await seed(context, { save: makeSave({ completedLessons: ALL, lessonStats: { [lesson.id]: { plays, firstTry: plays, hints: 0, lastPlayed: '2026-11-01T00:00:00Z', boost: level === 'hard' ? 3 : 1 } } }), locale: 'ko' });
      await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { ...QUIET, mathLevel: level });
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: '놀이하기', exact: true }).click();
      await goToRegion(page, new RegExp(`^${translate('ko', getRegion(lesson.region).nameKey)}`));
      await page.getByRole('button', { name: translate('ko', lessonKey(lesson.id, 'title')) }).first().click();
      const choices = page.locator('[role=group] button');
      await expect(choices.first()).toBeVisible();
      await page.waitForTimeout(250);
      const predict = await hidden(page);
      await choices.first().click();
      const next = page.getByRole('button', { name: '다음', exact: true });
      await expect(next).toBeEnabled({ timeout: 25_000 });
      await next.click();
      await next.click();
      await expect(choices.first()).toBeVisible();
      await page.waitForTimeout(250);
      const apply = await hidden(page);
      console.info(`${lesson.id} ${width}x${height} ${level} 배율 ${predict.shrink || 1}, ${apply.shrink || 1} / 숨은 높이 ${predict.under}, ${apply.under}`);
      const found = [predict.under > 24 && `예상하기 ${predict.under}/${predict.board} ${predict.shrink}`, apply.under > 24 && `해 보기 ${apply.under}/${apply.board} ${apply.shrink}`].filter(Boolean);
      console.info(`${lesson.id} ${width}x${height} ${level} 가장 작은 그림: 예상하기 ${predict.icon}px, 해 보기 ${apply.icon}px`);
      expect(found).toEqual([]);
      // 아이가 하나씩 짚어 셀 수 있는 크기
      expect(Math.min(predict.icon, apply.icon), '가장 작은 물건 그림').toBeGreaterThanOrEqual(15);
    });
