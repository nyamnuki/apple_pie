import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { goToRegion, makeSave, seed, startApp, collectProblems, answersFor } from './helpers';
import { GAMES, openBonus } from './bonusGames';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { REGIONS, getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
const MODE = process.env.MODE ?? 'screens';
type L = 'ko' | 'en';
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const RICH = { acorn: 9, apple: 9, goldenAcorn: 3, glowBranch: 9, moonDew: 3, crystal: 9, sunflowerSeed: 9, honey: 3, feather: 9, cloudCotton: 3, lilyPad: 9, pearl: 3, mithril: 2, basket: 9, pie: 3 };
const ST = 'apple acorn flower ladybug butterfly frog moon star'.split(' ');
const played = (n = ALL.length, stats: object = {}) => {
  const s = makeSave({ resources: RICH, furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1 }, completedLessons: ALL.slice(0, n), lessonStats: { ...Object.fromEntries(ALL.slice(0, n).map((id, i) => [id, { plays: 1 + (i % 4), firstTry: i % 3, hints: (i % 5) * 2, lastPlayed: '2026-12-28T09:00:00Z' }])), ...stats } });
  return { ...s, game: { ...s.game, stickers: ST } };
};
const hosts = new Set<string>();
const watch = (page: Page) => page.on('request', (r) => { const u = new URL(r.url()); if (!['data:', 'blob:'].includes(u.protocol) && u.hostname !== 'localhost') hosts.add(u.host); });
test.afterEach(async ({}, info) => console.log(`[주소] ${info.title} ${JSON.stringify([...hosts])}`));
async function open(page: Page, locale: L, settings: object = {}, save: unknown = played()) {
  watch(page);
  await seed(page.context(), { save, locale });
  await page.context().addInitScript((s) => { if (sessionStorage.getItem('__c')) return; sessionStorage.setItem('__c', '1'); localStorage.setItem('mathTown.settings', JSON.stringify(s)); }, { ...QUIET, ...settings });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const snap = async (page: Page, name: string) => { const v = page.viewportSize()!; console.log(`[[SNAP ${name}__${v.width}x${v.height} ${(await page.screenshot({ type: 'jpeg', quality: 62, scale: 'css' })).toString('base64')}]]`); };
const measure = (page: Page) => page.evaluate(() => {
  const o: Record<string, unknown> = {};
  if (document.documentElement.scrollWidth > innerWidth + 1) o.wide = document.documentElement.scrollWidth;
  const root = [...document.querySelectorAll('[aria-modal="true"]')].at(-1) ?? document;
  const small: string[] = [], cut: string[] = [], noName: string[] = [];
  for (const b of root.querySelectorAll<HTMLElement>('button, a[href], [role=radio], [role=switch], summary, input')) {
    const r = b.getBoundingClientRect(); if (!r.width || !b.checkVisibility()) continue;
    const n = (b.getAttribute('aria-label') || b.textContent || b.getAttribute('aria-labelledby') || b.id || '').trim().slice(0, 18);
    if (!n) noName.push(b.outerHTML.slice(0, 80));
    if (r.width < 43.5 || r.height < 43.5) small.push(`${n} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const e of root.querySelectorAll<HTMLElement>('p,span,h1,h2,h3,button,li,div')) {
    const s = getComputedStyle(e); if (!e.checkVisibility() || e.closest('.sr-only')) continue;
    if (s.overflowX === 'hidden' && s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) cut.push(`${(e.textContent ?? '').trim().slice(0, 60)} ${e.clientWidth}/${e.scrollWidth}`);
  }
  const alt = [...document.querySelectorAll('img:not([alt])')].length;
  if (small.length) o.small = [small.length, ...small.slice(0, 5)]; if (cut.length) o.cut = cut.slice(0, 4); if (noName.length) o.noName = noName.slice(0, 3); if (alt) o.alt = alt;
  return o;
});
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze()).violations.map((v) => `${v.impact}:${v.id}x${v.nodes.length}:${String(v.nodes[0].target).slice(0, 60)}`);
const see = async (page: Page, name: string, o: { pic?: boolean; axe?: boolean } = {}) => {
  await page.waitForTimeout(350);
  const m = await measure(page);
  if (o.axe) { const a = await axe(page); if (a.length) (m as Record<string, unknown>).axe = a; }
  console.log(`[잼] ${name} ${page.viewportSize()!.width}x${page.viewportSize()!.height} ${JSON.stringify(m)}`);
  if (o.pic) await snap(page, name);
};
const T = (l: L) => (k: string) => translate(l, k);
const l2 = (t: (k: string) => string) => (t('math.next') === 'Next' ? 'Answer choices' : '답 고르기');
const back = (page: Page, l: L) => page.getByRole('button', { name: T(l)('a11y.goBack'), exact: true }).click();
const passGate = async (page: Page, l: L) => { for (let i = 0; i < 2; i++) { const [a, b] = ((await page.locator('[aria-live="polite"]').textContent()) ?? '').match(/\d+/g)!.map(Number); for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click(); await page.getByRole('button', { name: T(l)('parent.a11y.submit') }).click(); } };

const WAYS: [string, L, number, number, string][] = [['ko', 'ko', 390, 844, 'normal'], ['en', 'en', 390, 844, 'normal'], ['koX', 'ko', 320, 568, 'xlarge'], ['koL', 'ko', 667, 375, 'normal'], ['enS', 'en', 320, 568, 'normal']];
if (MODE === 'screens' || MODE === 'iphone')
  for (const [w, l, width, height, textSize] of MODE === 'iphone' ? WAYS.slice(0, 1) : WAYS) {
    const o = { pic: true, axe: MODE !== 'iphone' && (w === 'ko' || w === 'en') };
    const t = T(l);
    const nav = (page: Page, k: string) => page.locator('main nav button').filter({ hasText: t(k) });
    test(`화면 가 ${w}`, async ({ page }) => {
      test.setTimeout(400_000); await page.setViewportSize({ width, height }); const bad = collectProblems(page);
      await open(page, l, { textSize });
      const s = (n: string) => see(page, `${w}-${n}`, o);
      await s('title'); await page.getByRole('button', { name: t('a11y.openSettings') }).click(); await s('settings');
      await page.getByRole('button', { name: t('parent.entry') }).click(); await s('gate'); await passGate(page, l);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('parent.title'));
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      const was = page.viewportSize()!; await s('parent');
      if (width === 390 && MODE === 'screens') { await page.setViewportSize({ width, height: 4200 }); await page.waitForTimeout(300); await snap(page, `${w}-parentLong`); await page.setViewportSize(was); }
      await back(page, l); await back(page, l);
      await startApp(page); await s('room');
      await page.locator('button:has(svg[data-icon="question"])').first().click(); await s('roomQuiz'); await page.locator('main button:has(svg[data-icon="check"])').last().click();
      for (const k of ['menu.decorate', 'menu.workshop', 'menu.inventory', 'stickers.title']) { await nav(page, k).click(); await s(k.split('.').reverse().join('')); await back(page, l); }
      for (const [n, q] of [['daily', '[data-daily]'], ['practice', '[data-practice-open]'], ['basket', '[data-basket-open]']]) { if (!(await page.locator(q).count())) { console.log('[없음]', w, n); continue; } await page.locator(q).click(); await s(n); await back(page, l); const d = page.locator('[role="alertdialog"] button'); if (await d.count()) { await s(`${n}Quit`); await d.last().click(); } }
      await expect(page.locator('[data-room-menu]')).toBeVisible();
      console.log(`[문제] 가 ${w} ${JSON.stringify(bad)}`);
    });
    test(`화면 나 ${w}`, async ({ page }) => {
      test.setTimeout(400_000); await page.setViewportSize({ width, height }); const bad = collectProblems(page);
      await open(page, l, { textSize }); const s = (n: string) => see(page, `${w}-${n}`, o);
      await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await expect(page.locator('[data-world]')).toBeVisible(); await s('map');
      await page.locator('[data-shop]').first().click(); await expect(page.locator('[data-plate]')).toBeVisible({ timeout: 20_000 }); await page.locator('[data-snack]').nth(0).click(); await s('snack'); await back(page, l);
      await page.locator('[data-festival]').click(); await expect(page.locator('[data-village="festival"]')).toBeVisible({ timeout: 20_000 }); await s('festival'); await back(page, l);
      for (const r of REGIONS) { await goToRegion(page, new RegExp(`^${t(r.nameKey)}`)); await s(`village-${r.id}`); await back(page, l); await expect(page.locator('[data-world]')).toBeVisible(); }
      console.log(`[문제] 나 ${w} ${JSON.stringify(bad)}`);
    });
    test(`화면 다 ${w}`, async ({ page }) => { // 처음 온 아이: 첫 놀이 끝까지, 보상, 짧은 확인
      test.setTimeout(300_000); await page.setViewportSize({ width, height }); const bad = collectProblems(page);
      await open(page, l, { textSize }, makeSave()); const s = (n: string) => see(page, `${w}-${n}`, o);
      await s('titleNew'); await page.getByRole('button', { name: t('menu.start'), exact: true }).click(); await s('first');
      await playThrough(page, l, 'counting1', 0, async (n) => { if (n === 'apply') await s('firstApply'); });
      await expect(page.locator('.reward-got')).toBeVisible(); await s('firstReward');
      await page.getByRole('button', { name: t('check.yes') }).click(); await s('check');
      console.log(`[문제] 다 ${w} ${JSON.stringify(bad)}`);
    });
  }

async function playThrough(page: Page, l: L, id: (typeof ALL)[number], play: number, at: (n: string) => Promise<void>, wrongFirst = false) {
  const t = T(l); const next = page.getByRole('button', { name: t('math.next'), exact: true });
  const { firstPredict, apply } = answersFor(id, play); const group = page.getByRole('group', { name: l2(t) });
  await at('observe'); await next.click(); await at('manipulate');
  for (let k = 0; k < 200 && !(await next.isEnabled()); k++) { const b = page.locator('main section button:not([disabled])'); const n = await b.count(); if (!n) { await page.waitForTimeout(150); continue; } await b.nth(k % n).click({ timeout: 3000 }).catch(() => {}); }
  await expect(next).toBeEnabled({ timeout: 20_000 }); await at('manipulated'); await next.click(); await at('predict');
  await group.getByRole('button').first().click(); await expect(next).toBeEnabled({ timeout: 40_000 }); await at('verify'); await next.click(); await at('discover'); await next.click(); await expect(group).toBeVisible(); await at('apply');
  const lesson = answersFor(id, play).lesson; const right = lesson.applyChoices.findIndex((c) => String(c) === apply);
  if (wrongFirst) { await group.getByRole('button').nth(right === 0 ? 1 : 0).click(); await at('wrong'); }
  await group.getByRole('button').nth(right).click(); await at('solved');
  await page.getByRole('button', { name: t('math.finish'), exact: true }).click();
  void firstPredict;
}
if (MODE === 'lessons')
  for (const lesson of LESSONS)
    test(`수업 ${lesson.id}`, async ({ page }) => {
      test.setTimeout(240_000); await page.setViewportSize({ width: 390, height: 844 }); const bad = collectProblems(page); const t = T('ko');
      await open(page, 'ko', {}, makeSave({ completedLessons: ALL.filter((id) => id !== lesson.id) }));
      await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await goToRegion(page, new RegExp(`^${t(getRegion(lesson.region).nameKey)}`));
      await page.getByRole('button', { name: t(lessonKey(lesson.id, 'title')) }).first().click();
      await playThrough(page, 'ko', lesson.id, 0, async (n) => {
        if (['manipulated', 'verify', 'wrong', 'solved', 'discover'].includes(n)) await see(page, `L-${lesson.id}-${n}`, { pic: true });
        if (n === 'apply') { await see(page, `L-${lesson.id}-${n}`, { axe: true }); for (const [width, height, x] of [[320, 568, 'xlarge'], [320, 568, 'normal'], [568, 320, 'normal']] as const) { await page.setViewportSize({ width, height }); await page.evaluate((x) => (document.documentElement.dataset.text = x), x); await see(page, `L-${lesson.id}-${n}-${x}`, {}); } await page.evaluate(() => (document.documentElement.dataset.text = 'normal')); await page.setViewportSize({ width: 390, height: 844 }); }
      }, true);
      await expect(page.locator('.reward-got')).toBeVisible(); await see(page, `L-${lesson.id}-reward`, { pic: true });
      console.log(`[문제] ${lesson.id} ${JSON.stringify(bad)}`);
    });
if (MODE === 'bonus')
  for (const game of GAMES) {
    for (const [w, l, width, height, textSize, pic] of [['ko', 'ko', 390, 844, 'normal', true], ['koX', 'ko', 320, 568, 'xlarge', true], ['enL', 'en', 568, 320, 'normal', true], ['koS', 'ko', 320, 568, 'normal', false]] as [string, L, number, number, string, boolean][])
      test(`보너스 ${game.id} ${w}`, async ({ page, context }) => {
        test.setTimeout(150_000); await page.setViewportSize({ width, height }); const bad = collectProblems(page); watch(page);
        await seed(context, { save: played(), locale: l }); await openBonus(page, game, { textSize }, l);
        await see(page, `B-${game.id}-${w}`, { pic, axe: w === 'ko' });
        const hit = await page.evaluate(() => { const h = document.querySelector('[data-hint-button]')?.getBoundingClientRect(); const e = document.querySelector('h1'); if (!h || !e) return null; const g = document.createRange(); g.selectNodeContents(e); let m = 0; for (const r of g.getClientRects()) { const x = Math.min(r.right, h.right) - Math.max(r.left, h.left), y = Math.min(r.bottom, h.bottom) - Math.max(r.top, h.top); if (x > 0 && y > 0) m = Math.max(m, Math.round(x)); } return m; });
        console.log(`[겹침] ${game.id} ${w} ${hit}`);
        if (w === 'ko') { const h = page.locator('[data-hint-button]'); if (await h.count()) { await h.click(); await see(page, `B-${game.id}-${w}-hint`, { pic: true }); } }
        console.log(`[문제] ${game.id} ${w} ${JSON.stringify(bad)}`);
      });
  }
if (MODE === 'misc') {
  for (const id of ['counting1', 'comparing1', 'evenOdd1', 'share1', 'subtraction1', 'skipCount1', 'shapes1', 'difference1', 'addition1', 'double1'] as const)
    test(`칸 크기 ${id}`, async ({ page }) => {
      test.setTimeout(150_000); const t = T('ko'); const lesson = LESSONS.find((x) => x.id === id)!;
      await open(page, 'ko', { mathLevel: 'hard' }, played(ALL.length, { [id]: { plays: 9, firstTry: 6, hints: 0, lastPlayed: '2026-12-28T09:00:00Z', boost: 3 } }));
      await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await goToRegion(page, new RegExp(`^${t(getRegion(lesson.region).nameKey)}`));
      await page.getByRole('button', { name: t(lessonKey(id, 'title')) }).first().click();
      const g = page.getByRole('group', { name: l2(t) }); await g.getByRole('button').first().click();
      const next = page.getByRole('button', { name: t('math.next'), exact: true }); await expect(next).toBeEnabled({ timeout: 45_000 }); await next.click(); await next.click(); await expect(g).toBeVisible();
      for (const [width, height] of [[320, 568], [375, 553], [375, 667], [390, 844], [844, 390]]) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(300);
        const m = await page.evaluate(() => { const b = [...document.querySelectorAll('main section button, main section [data-token]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width); const q = b.map((r) => Math.round(Math.min(r.width, r.height))); return { n: q.length, min: Math.min(...q), max: Math.max(...q) }; });
        console.log(`[칸] ${id} ${width}x${height} ${JSON.stringify(m)}`);
        if (width === 320) await snap(page, `token-${id}`);
      }
    });
  test('빈 화면', async ({ page }) => {
    test.setTimeout(200_000); const t = T('ko');
    await page.addInitScript(() => { const w = window as unknown as { __b: [number, number][]; s?: number }; w.__b = []; new MutationObserver(() => { const on = !!document.querySelector('div[aria-busy=true]'); if (on && w.s === undefined) w.s = performance.now(); if (!on && w.s !== undefined) { w.__b.push([Math.round(w.s), Math.round(performance.now() - w.s)]); w.s = undefined; } }).observe(document, { subtree: true, childList: true }); });
    for (const [net, lat, bps] of [['빠름', 0, 0], ['LTE', 150, 1_600_000], ['느림', 400, 400_000]] as const) {
      await page.goto('about:blank'); await page.context().clearCookies();
      await open(page, 'ko', { reduceMotion: false }); await page.waitForTimeout(3000);
      const c = await page.context().newCDPSession(page); await c.send('Network.enable'); await c.send('Network.setCacheDisabled', { cacheDisabled: true }); if (bps) await c.send('Network.emulateNetworkConditions', { offline: false, latency: lat, downloadThroughput: bps / 8, uploadThroughput: bps / 8 });
      const say = async (n: string) => { await page.waitForFunction(() => !document.querySelector('div[aria-busy=true]')); console.log(`[빈] ${net} ${n} ${JSON.stringify(await page.evaluate(() => { const w = window as unknown as { __b: unknown[] }; const b = w.__b; w.__b = []; return b; }))}`); };
      await page.getByRole('button', { name: t('a11y.openSettings') }).click(); await page.getByRole('button', { name: t('parent.entry') }).waitFor({ timeout: 60_000 }); await say('처음 화면에서 설정');
      await page.getByRole('button', { name: t('parent.entry') }).click(); await page.locator('.grid-cols-3').first().waitFor({ timeout: 60_000 }); await say('어른 확인'); await passGate(page, 'ko'); await page.locator('#reset-h').waitFor({ timeout: 60_000 }); await say('어른 설정');
      await back(page, 'ko'); await back(page, 'ko'); await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await expect(page.locator('[data-world]')).toBeVisible();
      await page.locator('[data-shop]').first().click(); await page.locator('[data-plate]').waitFor({ timeout: 60_000 }); await say('간식가게'); await back(page, 'ko');
      await page.locator('[data-festival]').click(); await page.locator('[data-village="festival"]').waitFor({ timeout: 60_000 }); await say('수학대회');
      await c.detach();
    }
  });
  for (const [net, lat, bps, cpu] of [['빠름', 20, 30_000_000, 1], ['LTE', 150, 1_600_000, 4], ['느림', 400, 400_000, 4]] as const)
    test(`처음 열기 ${net}`, async ({ browser }) => {
      test.setTimeout(200_000); const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' }); const page = await ctx.newPage(); const c = await ctx.newCDPSession(page); let bytes = 0, done = false; c.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
      await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: lat, downloadThroughput: bps / 8, uploadThroughput: bps / 8 }); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      const s = Date.now(); await page.goto('/', { waitUntil: 'commit' }); await page.getByRole('button', { name: /^(Start|시작하기)$/ }).waitFor({ timeout: 120_000 }); const at = Date.now() - s; const before = bytes;
      const fcp = await page.evaluate(() => Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0)); done = true;
      console.log(`[처음] ${net} 시작 단추 ${at}ms 첫 그림 ${fcp}ms 받은 양 ${Math.round(before / 1024)}KB ${done}`);
      await snap(page, `load-${net}`); await ctx.close();
    });
  test('모두 지우기 뒤 남는 칸', async ({ page }) => {
    test.setTimeout(120_000); const t = T('ko'); await open(page, 'ko', {});
    await page.evaluate(() => { for (const k of ['stickersSeen', 'outfitsSeen', 'firstVisit', 'todayPick', 'dailyPick', 'heard', 'bonusMissed', 'bonusScore', 'basketDone', 'bonusGift', 'playTime', 'coins', 'quickLook', 'mistakes']) if (!localStorage.getItem('mathTown.' + k)) localStorage.setItem('mathTown.' + k, k === 'coins' || k === 'quickLook' ? '{"stage":2}' : '{"x":1}'); });
    await page.getByRole('button', { name: t('a11y.openSettings') }).click(); await page.getByRole('button', { name: t('parent.entry') }).click(); await passGate(page, 'ko');
    await page.getByRole('button', { name: t('parent.resetButton') }).click(); await see(page, 'reset', {}); await page.getByRole('button', { name: t('parent.resetConfirm') }).scrollIntoViewIfNeeded(); await snap(page, 'reset'); await page.getByRole('button', { name: t('parent.resetConfirm') }).click(); await page.waitForTimeout(1000);
    console.log(`[지움] ${JSON.stringify(await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, (localStorage.getItem(k) ?? '').slice(0, 160)]))))}`);
  });
  for (const [id, level] of [['clock1', 'normal'], ['makeTen1', 'normal'], ['counting1', 'normal']] as const)
    test(`단계 오름 ${id}`, async ({ page }) => {
      test.setTimeout(150_000); const t = T('ko'); const lesson = LESSONS.find((x) => x.id === id)!;
      await open(page, 'ko', { mathLevel: level }, played(ALL.length, { [id]: { plays: 3, firstTry: 1, hints: 0, lastPlayed: '2026-12-28T09:00:00Z', boost: 0, streak: 1 } }));
      await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await goToRegion(page, new RegExp(`^${t(getRegion(lesson.region).nameKey)}`)); await page.getByRole('button', { name: t(lessonKey(id, 'title')) }).first().click();
      await playThrough(page, 'ko', id, 3, async () => {}); await expect(page.locator('.reward-got')).toBeVisible(); await page.locator('[data-level-up]').scrollIntoViewIfNeeded(); console.log(`[단계] ${id} ${await page.locator('[data-level-up]').textContent()}`); await snap(page, `level-${id}`);
    });
}
