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

const go = async (page: Page, l: L, id: (typeof ALL)[number]) => { const t = T(l); const lesson = LESSONS.find((x) => x.id === id)!; await startApp(page); await page.getByRole('button', { name: t('menu.play'), exact: true }).click(); await goToRegion(page, new RegExp(`^${t(getRegion(lesson.region).nameKey)}`)); await page.getByRole('button', { name: t(lessonKey(id, 'title')) }).first().click(); };
// 놀이판 안의 물건 가운데 놀이판 밖으로 잘려 안 보이는 것
const hidden = (page: Page) => page.evaluate(() => { const b = document.querySelector('[data-play-board]')!; const r = b.getBoundingClientRect(); const all = [...b.querySelectorAll('img, [data-token]')].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 4); const out = all.filter((x) => x.bottom > r.bottom + 2 || x.top < r.top - 2); return { scroll: b.scrollHeight - b.clientHeight, things: all.length, cutOff: out.length, rows: new Set(all.map((x) => Math.round(x.top))).size, layout: b.querySelector('[data-add-layout]')?.getAttribute('data-add-layout') }; });
for (const [width, height] of [[390, 844], [375, 667], [360, 740], [390, 664], [430, 932], [820, 1180]] as const)
  for (const id of ['addition1', 'comparing1'] as const)
    test(`다시 ${id} ${width}x${height}`, async ({ page }) => {
      test.setTimeout(200_000); await page.setViewportSize({ width, height });
      await open(page, 'ko', { reduceMotion: false }, makeSave({ completedLessons: ALL.filter((x) => x !== id) })); await go(page, 'ko', id);
      await playThrough(page, 'ko', id, 0, async (n) => { if (['observe', 'manipulated', 'verify', 'discover', 'apply'].includes(n)) { await page.waitForTimeout(1500); console.log(`[판] ${id} ${n} ${width}x${height} ${JSON.stringify(await hidden(page))}`); if (n === 'manipulated' && (width === 390 || width === 820)) await snap(page, `V-${id}-${n}`); } });
    });
for (const id of ['patterns1', 'makeTen1', 'share1', 'evenOdd1', 'clock1'] as const)
  test(`다시 맞힌 뒤 ${id}`, async ({ page }) => {
    test.setTimeout(200_000); await page.setViewportSize({ width: 390, height: 844 }); await open(page, 'ko', {}, makeSave({ completedLessons: ALL.filter((x) => x !== id) })); await go(page, 'ko', id);
    await playThrough(page, 'ko', id, 0, async (n) => { if (n === 'solved') { await page.waitForTimeout(1500); await snap(page, `V-${id}-solved`); } });
  });
for (const [l, width, height, textSize] of [['en', 568, 320, 'normal'], ['ko', 568, 320, 'normal'], ['en', 667, 331, 'normal'], ['en', 667, 375, 'normal'], ['ko', 667, 331, 'xlarge']] as const)
  test(`다시 시계 ${l} ${width}x${height} ${textSize}`, async ({ page, context }) => {
    test.setTimeout(100_000); await page.setViewportSize({ width, height }); await seed(context, { save: played(), locale: l }); await openBonus(page, GAMES.find((g) => g.id === 'setClock')!, { textSize }, l); await page.waitForTimeout(800);
    console.log(`[시계] ${l} ${width}x${height} ${textSize} ${JSON.stringify(await page.evaluate(() => { const r = document.querySelector('[data-clock-now]')!.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }))}`); await snap(page, `V-clock-${l}`);
  });
for (const [width, height] of [[390, 844], [430, 932]] as const)
  test(`다시 큰 글씨 ${width}`, async ({ page }) => {
    test.setTimeout(200_000); await page.setViewportSize({ width, height }); await open(page, 'ko', { textSize: 'xlarge' }, makeSave({ completedLessons: ALL.filter((x) => x !== 'numberLine1') })); await go(page, 'ko', 'numberLine1');
    await playThrough(page, 'ko', 'numberLine1', 0, async (n) => { if (['observe', 'predict', 'apply', 'discover'].includes(n)) await see(page, `V-numberLine1-${n}`, { pic: true }); });
  });

for (const [width, height] of [[390, 844], [430, 932], [375, 667], [390, 664]] as const)
  test(`다시 보상 ${width}x${height}`, async ({ page }) => {
    test.setTimeout(200_000); await page.setViewportSize({ width, height }); await open(page, 'ko', {}, { ...makeSave({ completedLessons: ['counting1', 'comparing1'] }) }); await go(page, 'ko', 'addition1');
    await playThrough(page, 'ko', 'addition1', 0, async () => {}); await expect(page.locator('.reward-got')).toBeVisible(); await page.waitForTimeout(2000);
    console.log(`[배운 것] ${width}x${height} ${JSON.stringify(await page.evaluate(() => { const e = document.querySelector('[data-reward-equation]')!.parentElement!; const r = e.getBoundingClientRect(); let p = e.parentElement; while (p && getComputedStyle(p).overflowY === 'visible') p = p.parentElement; const b = p!.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), boxBottom: Math.round(b.bottom) }; }))}`); await snap(page, 'V-reward');
  });
