import { test, expect } from '@playwright/test';
import { seed, makeSave, startApp } from './helpers';
import { translate } from '../src/i18n/translate';

// 세는 물건 칸이 48px보다 넓은지, 그리고 화면 밖으로 나가지 않는지.
const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 844, height: 390 },
  { width: 820, height: 1180 },
];

async function measure(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    const tokens = [...document.querySelectorAll('[data-token]')].map(box);
    const ten = document.querySelector('[data-ten-frame]');
    const cells = ten ? [...ten.children].map(box).filter((b) => b.w > 0) : [];
    const tenBox = ten ? box(ten) : null;
    const sec = document.querySelector('[data-play-board]');
    const sr = sec?.getBoundingClientRect();
    const outside = sec
      ? [...sec.querySelectorAll('*')].filter((e) => {
          const b = e.getBoundingClientRect();
          return b.width > 0 && sr && (b.right > sr.right + 2 || b.left < sr.left - 2);
        }).length
      : 0;
    return {
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      boardScroll: !!sec && sec.scrollWidth > sec.clientWidth + 1,
      boardW: sec ? Math.round(sec.getBoundingClientRect().width) : 0,
      inner: innerWidth,
      token: tokens[0] ?? null,
      cell: cells[0] ?? null,
      tenBox,
      outside,
    };
  });
}

for (const locale of ['en', 'ko'] as const) {
  for (const textSize of ['normal', 'large', 'xlarge'] as const) {
    test(`세는 칸 ${locale} ${textSize}`, async ({ page, context }) => {
      await seed(context, {
        save: makeSave({ completedLessons: ['counting1', 'comparing1', 'patterns1', 'ordinal1', 'skipCount1', 'skipCount5'] }),
        locale,
      });
      await context.addInitScript((size) => {
        const cur = JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}');
        localStorage.setItem('mathTown.settings', JSON.stringify({ ...cur, sound: false, music: false, voice: false, breakMinutes: 0, textSize: size }));
      }, textSize);
      const rows: string[] = [];
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        await page.goto('/');
        await startApp(page);
        await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
        await page.getByRole('button', { name: new RegExp(`^${translate(locale, 'regions.acornVillage')}`) }).click();
        await page.getByRole('button', { name: translate(locale, 'lessons.counting1.title') }).first().click();
        await page.getByRole('button', { name: /^(Next|다음)$/ }).click();
        const count = await measure(page);
        expect(count.overflow, `${vp.width}x${vp.height} 넘침`).toBe(false);
        expect(count.boardScroll, `${vp.width}x${vp.height} 놀이판 가로 스크롤`).toBe(false);
        expect(count.outside, `${vp.width}x${vp.height} 놀이판 밖`).toBe(0);
        expect(count.token!.w, '세기 칸 너비').toBeGreaterThanOrEqual(56);
        expect(count.token!.h, '세기 칸 높이').toBeGreaterThanOrEqual(56);
        await page.goto('/');
        await startApp(page);
        await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
        await page.getByRole('button', { name: new RegExp(`^${translate(locale, 'regions.sunnyMeadow')}`) }).click();
        await page.getByRole('button', { name: translate(locale, 'lessons.makeTen1.title') }).first().click();
        await page.getByRole('button', { name: /^(Next|다음)$/ }).click();
        const ten = await measure(page);
        expect(ten.overflow, `${vp.width}x${vp.height} 10칸 넘침`).toBe(false);
        expect(ten.boardScroll, `${vp.width}x${vp.height} 10칸 놀이판 가로 스크롤`).toBe(false);
        expect(ten.outside, `${vp.width}x${vp.height} 10칸 놀이판 밖`).toBe(0);
        expect(ten.cell!.w, '10칸 너비').toBeGreaterThan(48);
        expect(ten.cell!.h, '10칸 높이').toBeGreaterThan(48);
        rows.push(`${vp.width}x${vp.height} token ${count.token!.w} ten ${ten.cell!.w} frame ${ten.tenBox?.w} board ${ten.boardW} inner ${ten.inner}`);
        expect(ten.tenBox!.w, `10칸 틀 ${ten.tenBox?.w} board ${ten.boardW} inner ${ten.inner}`).toBeLessThanOrEqual(vp.width);
      }
      console.info(rows.join(' | '));
    });
  }
}
