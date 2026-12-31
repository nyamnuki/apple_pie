import { test, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
import { mash } from './mash';

const ALL = LESSONS.map((l) => l.id);
const parts = (page: Page) =>
  page.evaluate(() => {
    const h = (e: Element | null | undefined) => (e ? Math.round(e.getBoundingClientRect().height * 10) / 10 : null);
    const board = document.querySelector('[data-play-board]');
    const grid = board?.parentElement;
    return { 머리: h(document.querySelector('header')?.parentElement), 칸: grid ? [...grid.children].map(h) : [], 아래: Math.round(Math.max(...[...document.querySelectorAll('main button')].map((b) => b.getBoundingClientRect().bottom)) - innerHeight), 글: document.querySelector('main [aria-live]')?.textContent?.slice(0, 40) };
  });
for (const lesson of LESSONS)
  for (const text of ['normal', 'xlarge'] as const)
    test(`끝 ${lesson.id} ${text}`, async ({ page, context }) => {
      test.setTimeout(120_000);
      await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }] } }));
      await seed(context, { save: makeSave({ completedLessons: ALL.filter((id) => id !== lesson.id) }), locale: 'ko' });
      await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize })), text);
      await page.setViewportSize({ width: 375, height: 553 });
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: '놀이하기', exact: true }).click();
      await goToRegion(page, new RegExp(`^${translate('ko', getRegion(lesson.region).nameKey)}`));
      await page.getByRole('button', { name: translate('ko', lessonKey(lesson.id, 'title')) }).first().click();
      await mash(page, { presses: 900, ms: 60_000, leave: ['뒤로 가기', '소리 내어 읽기', '다시 보기'], stop: '끝내기' });
      for (const [width, height] of [[375, 553], [667, 331], [390, 664]] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(500);
        console.log(`[끝] ${JSON.stringify({ v: process.env.VARIANT, id: lesson.id, text, size: `${width}x${height}`, ...(await parts(page)) })}`);
      }
    });
