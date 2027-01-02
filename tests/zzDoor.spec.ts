import { test, type Page } from '@playwright/test';
import { makeSave, seed } from './helpers';
import { OPEN } from './bonusGames';
import { ko } from '../src/i18n/locales/ko';
const MODE = process.env.MODE ?? 'load';
const spy = () => {
  const w = window as unknown as { __t: Record<string, number>; __long: number[]; s?: string };
  w.__t = {}; w.__long = [];
  addEventListener('click', () => (w.__t.click = performance.now()), true);
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__long.push(Math.round(e.startTime), Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch { /* 사파리 엔진에는 없다 */ }
  new MutationObserver(() => {
    const s = document.querySelector('div[aria-busy=true]') ? 'blank' : document.querySelector('[data-room-menu]') ? 'room' : document.querySelector('h1') ? 'other' : 'none';
    if (w.s === s) return;
    w.s = s; w.__t[s] = performance.now();
    if (s === 'room') requestAnimationFrame(() => requestAnimationFrame(() => (w.__t.roomPaint = performance.now())));
    if (s === 'other') requestAnimationFrame(() => requestAnimationFrame(() => (w.__t.otherPaint = performance.now())));
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy'] });
};
const nav = (name: string) => (p: Page) => p.locator('[data-room-menu] nav button').filter({ hasText: name });
const DOORS: Record<string, (p: Page) => ReturnType<Page['locator']>> = {
  decorate: nav(ko.menu.decorate), workshop: nav(ko.menu.workshop), inventory: nav(ko.menu.inventory), stickers: nav(ko.menu.stickers),
  settings: (p) => p.getByRole('button', { name: ko.a11y.openSettings }),
  daily: (p) => p.locator('[data-daily]'), practice: (p) => p.locator('[data-practice-open]'), basket: (p) => p.locator('[data-basket-open]'), today: (p) => p.locator('[data-today] button').first(),
};
async function open(page: Page, extra: object = {}) {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript((extra) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: false, ...extra })), extra);
  await page.addInitScript(spy);
  await page.goto('/');
}
const start = (page: Page) => page.getByRole('button', { name: ko.menu.start, exact: true }).click();
const times = (page: Page) => page.evaluate(() => { const w = window as unknown as { __t: Record<string, number>; __long: number[] }; return { t: w.__t, long: w.__long }; });

if (MODE === 'load') {
  const NET = { fast: null, lte: [150, 1_600_000], slow: [400, 400_000] } as const;
  for (const [net, cpu] of [['fast', 1], ['fast', 6], ['lte', 4], ['slow', 1]] as const)
    for (const stay of [700, 3000]) for (const id of Object.keys(DOORS))
      test(`${id} ${net} ${cpu} ${stay}`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width: 390, height: 844 });
        await open(page);
        await page.getByRole('button', { name: ko.menu.start, exact: true }).waitFor();
        await page.waitForTimeout(2500); // 처음 화면을 잠깐 본 뒤 (놀이 화면 미리 받기가 끝날 만큼)
        const cdp = await page.context().newCDPSession(page);
        if (NET[net]) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET[net][0], downloadThroughput: NET[net][1] / 8, uploadThroughput: NET[net][1] / 8 }); }
        if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
        await start(page);
        await page.locator('[data-room-menu]').waitFor();
        await page.waitForTimeout(stay);
        const a = await times(page);
        await DOORS[id](page).click();
        await page.waitForFunction(() => { const t = (window as unknown as { __t: Record<string, number> }).__t; return t.otherPaint > t.click; }, null, { timeout: 60_000 });
        const { t } = await times(page);
        const long = a.long.filter((_, i) => i % 2 === 1 && a.long[i - 1] > a.t.room - 5);
        console.log(`[엶] ${JSON.stringify({ id, net, cpu, stay, blank: t.blank > t.click ? Math.round(t.other - t.blank) : 0, openAt: Math.round(t.otherPaint - t.click), room: Math.round(a.t.roomPaint - a.t.click), long: long.reduce((x, y) => x + y, 0), longest: Math.max(0, ...long) })}`);
      });
}
if (MODE === 'first')
  for (let n = 0; n < 12; n++)
    test(`처음 열기 ${n}`, async ({ page }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 200_000 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await open(page);
      await page.getByRole('button', { name: ko.menu.start, exact: true }).waitFor();
      const at = await page.evaluate(() => Math.round(performance.now()));
      const fcp = await page.evaluate(() => Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0));
      await start(page); // 바로 시작하기: 놀이 화면 미리 받기와 겹칠 때
      await page.waitForFunction(() => (window as unknown as { __t: Record<string, number> }).__t.roomPaint > 0);
      const { t } = await times(page);
      console.log(`[처음] ${JSON.stringify({ at, fcp, room: Math.round(t.roomPaint - t.click) })}`);
    });
if (MODE === 'pic') for (const [width, height, textSize] of [[390, 844, 'normal'], [320, 568, 'normal'], [844, 390, 'normal'], [360, 740, 'xlarge']] as const) for (const id of Object.keys(DOORS).filter((d) => d !== 'today' && d !== 'daily'))
  test(`그림 ${id} ${width}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await page.route(/assets\/(Decorate|Workshop|Inventory|StickerBook|Settings|Practice|Basket)Screen-.*js/, async (r) => { await new Promise((ok) => setTimeout(ok, 6000)); await r.continue(); });
    await open(page, { textSize });
    await start(page);
    const snap = async (k: string) => console.log(`[[SNAP ${process.env.VARIANT}__${id}-${textSize}-${k}__${width}x${height} ${(await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')}]]`);
    const b = DOORS[id](page);
    await b.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await snap('1');
    await b.click();
    await page.mouse.move(1, 1);
    await page.waitForTimeout(700);
    await snap('2');
    await page.locator('[data-room-menu]').waitFor({ state: 'detached' });
    await page.waitForFunction(() => !document.querySelector('[aria-busy=true]') && !!document.querySelector('h1'), null, { timeout: 20_000 });
    await page.waitForTimeout(600);
    await snap('3');
  });
