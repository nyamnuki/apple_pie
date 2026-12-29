import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

const SIZES = [[390, 797], [390, 664], [375, 553], [750, 340]] as const;
const look = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('main button, main [role=button]')].map((el) => ({ el, r: el.getBoundingClientRect() })).filter((x) => x.r.width > 0);
    const seen = new Map<string, number>();
    const rows = all.map(({ el, r }) => {
      let gap = 99;
      for (const o of all) {
        if (o.el === el) continue;
        const dx = Math.max(o.r.left - r.right, r.left - o.r.right);
        const dy = Math.max(o.r.top - r.bottom, r.top - o.r.bottom);
        gap = Math.min(gap, Math.round(Math.max(dx, dy)));
      }
      const data = [...el.attributes].map((a) => a.name).find((n) => n.startsWith('data-'));
      return `${(data ?? el.getAttribute('aria-label') ?? el.innerText).trim().slice(0, 18)}:${Math.round(r.width)}x${Math.round(r.height)}/${gap}`;
    });
    for (const x of rows) seen.set(x, (seen.get(x) ?? 0) + 1);
    const low = Math.round(innerHeight - Math.max(...all.map((x) => x.r.bottom)));
    return [...seen].map(([k, n]) => (n > 1 ? `${k}*${n}` : k)).join(' ; ') + ` ; 아래 ${low}`;
  });

for (const game of GAMES)
  test(`survey ${game.id}`, async ({ page, context }) => {
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await openBonus(page, game, {});
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const field = await page.locator(game.field).boundingBox();
      console.info(`@@ ${game.id} ${width}x${height} 판 ${Math.round(field?.width ?? 0)}x${Math.round(field?.height ?? 0)} | ${await look(page)}`);
    }
  });

for (const lesson of LESSONS)
  test(`survey lesson ${lesson.id}`, async ({ page, context }) => {
    await seed(context, { save: makeSave({ completedLessons: LESSONS.map((l) => l.id) }), locale: 'ko' });
    await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, mathLevel: 'hard' })));
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: '놀이하기', exact: true }).click();
    await goToRegion(page, new RegExp(`^${translate('ko', getRegion(lesson.region).nameKey)}`));
    await page.getByRole('button', { name: translate('ko', lessonKey(lesson.id, 'title')) }).first().click();
    await page.waitForTimeout(400);
    const all = async (step: string) => {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(400);
        console.info(`@@ L ${lesson.id} ${step} ${width}x${height} | ${await look(page)}`);
      }
    };
    await all('1');
    const next = page.getByRole('button', { name: '다음', exact: true });
    if ((await next.count()) && (await next.isEnabled())) {
      await next.click();
      await page.waitForTimeout(600);
      await all('2');
    }
    expect(true).toBe(true);
  });
