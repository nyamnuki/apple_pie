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
for (const [width, height] of [[750, 340], [390, 664]] as const) {
  const vp = `${width}x${height}`;
  test.describe(vp, () => {
    test.use({ viewport: { width, height } });
    test('play', async ({ page, context }) => {
      await seed(context, { save: makeSave({ completedLessons: LESSONS.map((l) => l.id) }), locale: 'ko' });
      await context.addInitScript((v) => localStorage.setItem('mathTown.settings', JSON.stringify(v)), S);
      for (const r of ['도토리 마을', '달빛 숲', '무지개 호수']) {
        await page.goto('/');
        await startApp(page);
        await page.getByRole('button', { name: '놀이하기', exact: true }).click();
        await goToRegion(page, new RegExp(`^${r}`));
        await page.waitForTimeout(400);
        say(`${vp} 마을 ${r}`, await look(page));
      }
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: '놀이하기', exact: true }).click();
      await goToRegion(page, /^도토리 마을/);
      await page.getByRole('button', { name: '사과 세기' }).first().click();
      const main = page.locator('main button:not([disabled])');
      for (let k = 0; k < 120; k++) {
        if (await page.locator('[data-stage-leaf]').count() === 0 && k > 3) break;
        const n = page.getByRole('button', { name: /^(다음|끝내기)$/ });
        if (await n.count() && await n.first().isEnabled()) { await n.first().click(); await page.waitForTimeout(150); continue; }
        const g = page.locator('main section button:not([disabled])');
        if (await g.count()) { await g.first().click(); continue; }
        const c = page.locator('[role=group] button:not([disabled])');
        const cc = await c.count();
        if (cc) { await c.nth(k % cc).click({ timeout: 3000 }).catch(() => undefined); await page.waitForTimeout(500); } else await page.waitForTimeout(500);
      }
      void main;
      await page.waitForTimeout(1500);
      say(`${vp} 보상`, await look(page));
    });
    test('rooms', async ({ page, context }) => {
      await seed(context, { save: { ...makeSave({ completedLessons: LESSONS.map((l) => l.id), resources: { apple: 9, acorn: 9 } }) }, locale: 'ko' });
      await context.addInitScript((v) => localStorage.setItem('mathTown.settings', JSON.stringify(v)), S);
      await page.goto('/');
      say(`${vp} 처음`, await look(page));
      await startApp(page);
      say(`${vp} 내 방`, await look(page));
      const names = await page.locator('main button').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || (e as HTMLElement).innerText).trim()));
      console.log('SURVEY names', JSON.stringify(names));
      for (const n of names) {
        await page.goto('/');
        await startApp(page);
        try {
          await page.getByRole('button', { name: n, exact: true }).first().click({ timeout: 4000 });
          await page.waitForTimeout(900);
          say(`${vp} 내 방 > ${n}`, await look(page));
        } catch (e) { say(`${vp} 내 방 > ${n}`, ['못 엶']); }
      }
    });
  });
}
void GAMES; void open; void getRegion; void translate; void lessonKey;
