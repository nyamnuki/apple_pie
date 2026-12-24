import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

// 보너스 놀이 일곱 개가 편의 설정(아주 큰 글씨·왼손 모드)에서도 수업 화면과 같게 맞는지
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const GAMES = [
  { id: 'quick', region: /^도토리 마을/, open: '[data-quick-open]', key: 'mathTown.quickLook', stage: 2, field: '[data-quick-phase]' },
  { id: 'starLine', region: /^달빛 숲/, open: '[data-star-open]', key: 'mathTown.starLine', stage: 4, field: '[data-star-track]' },
  { id: 'balance', region: /^수정 동굴/, open: '[data-balance-open]', key: 'mathTown.balance', stage: 2, field: '[data-balance-state]' },
  { id: 'tenPairs', region: /^햇살 들판/, open: '[data-ten-open]', key: 'mathTown.tenPairs', stage: 2, field: '[data-ten-box]' },
  { id: 'numberBoard', region: /^바람 언덕/, open: '[data-board-open]', key: 'mathTown.numberBoard', stage: 3, field: '[data-board-grid]' },
  { id: 'evenPonds', region: /^무지개 호수/, open: '[data-pond-open]', key: 'mathTown.evenPonds', stage: 2, field: '[data-pond-board]' },
  { id: 'fillBaskets', region: /^사과 과수원/, open: '[data-fill-open]', key: 'mathTown.fillBaskets', stage: 1, field: '[data-fill-board]' },
] as const;

async function open(page: Page, game: (typeof GAMES)[number], settings: object) {
  await page.context().addInitScript(
    ([s, key, stage]) => {
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, mathLevel: 'hard', ...(s as object) }));
      localStorage.setItem(key as string, JSON.stringify({ stage }));
    },
    [settings, game.key, game.stage] as const,
  );
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, game.region);
  await page.locator(`${game.open} button`).first().click();
  await expect(page.locator(game.field)).toBeVisible();
}


const look = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
    if (document.documentElement.scrollHeight > innerHeight + 1) found.push(`세로 ${document.documentElement.scrollHeight}`);
    for (const el of document.querySelectorAll<HTMLElement>('*')) { const st = getComputedStyle(el); if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(st.overflowY)) found.push(`칸 스크롤 ${el.tagName} ${el.clientHeight}/${el.scrollHeight}`); }
    for (const el of document.querySelectorAll<HTMLElement>('button,[role=button]')) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 18);
      if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1) found.push(`밖 ${name} ${Math.round(r.top)}~${Math.round(r.bottom)}`);
      if (r.width < 43.5 || r.height < 43.5) found.push(`작음 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (el instanceof HTMLButtonElement && el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
    }
    const bd = document.querySelector('[data-play-board]');
    if (bd) { const b = bd.getBoundingClientRect(); const all = [...bd.querySelectorAll('button')]; const hid = all.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > b.bottom + 1 || r.top < b.top - 1; }); if (hid.length) found.push(`숨은 단추 ${hid.length}/${all.length} 최대 ${Math.round(Math.max(...hid.map((e) => e.getBoundingClientRect().bottom - b.bottom)))}px`); if (document.querySelector('[data-tight]')) found.push('조임'); }
    for (const sel of ['[data-play-board]', 'main section']) { const b = document.querySelector(sel)?.getBoundingClientRect(); if (b) { found.push(`(판 ${Math.round(b.width)}x${Math.round(b.height)})`); break; } }
    return found;
  });
const say = (where: string, f: string[]) => console.log(`SURVEY ${where} | ${f.join(' ; ')}`);
const S = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
for (const [width, height] of [[750, 340], [667, 331], [844, 390]] as const) {
  const vp = `${width}x${height}`;
  test.describe(vp, () => {
    test.use({ viewport: { width, height } });
    for (const game of GAMES) test(`b ${game.id}`, async ({ page, context }) => {
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      await open(page, game, {});
      say(`${vp} 보너스 ${game.id}`, await look(page));
    });
    for (const lesson of LESSONS) test(`l ${lesson.id}`, async ({ page, context }) => {
      await seed(context, { save: makeSave({ completedLessons: LESSONS.map((l) => l.id).filter((x) => x !== lesson.id) }), locale: 'ko' });
      await context.addInitScript((v) => localStorage.setItem('mathTown.settings', JSON.stringify(v)), S);
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: '놀이하기', exact: true }).click();
      await goToRegion(page, new RegExp(`^${translate('ko', getRegion(lesson.region).nameKey)}`));
      await page.getByRole('button', { name: translate('ko', lessonKey(lesson.id, 'title')) }).first().click();
      const next = page.getByRole('button', { name: '다음', exact: true });
      await expect(next).toBeVisible();
      await page.waitForTimeout(400);
      say(`${vp} 수업 ${lesson.id} 0`, await look(page));
      await next.click();
      await page.waitForTimeout(400);
      say(`${vp} 수업 ${lesson.id} 1`, await look(page));
      for (let k = 0; k < 150 && !(await next.isEnabled()); k++) {
        const b = page.locator('main section button:not([disabled])');
        const n = await b.count();
        if (!n) break;
        await b.nth(k % n).click({ timeout: 5000 }).catch(() => undefined);
      }
      if (!(await next.isEnabled())) return;
      await next.click();
      await page.waitForTimeout(400);
      say(`${vp} 수업 ${lesson.id} 2`, await look(page));
    });
  });
}
