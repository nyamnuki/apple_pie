import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN } from './bonusGames';
import { LESSONS } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';
const MODE = process.env.MODE ?? 'lost';
const ko = (k: string) => translate('ko', k);
const spy = () => {
  const w = window as unknown as { __log: string[]; __t: Record<string, number> };
  w.__log = []; w.__t = {};
  const name = (e: EventTarget | null) => e instanceof Element ? `${e.tagName}${e.closest('button') ? '<button' : ''}${e.closest('[data-bonus-row]') ? '<row' : ''}${e.closest('[data-world]') ? '<map' : ''}` : '?';
  for (const k of ['pointerdown', 'pointerup', 'click']) addEventListener(k, (e) => { w.__log.push(`${Math.round(performance.now())} ${k} ${name(e.target)}`); if (k === 'click') w.__t.click = performance.now(); }, true);
  new MutationObserver((l) => {
    for (const m of l) if (m.type === 'attributes') w.__log.push(`${Math.round(performance.now())} ${(m.target as Element).hasAttribute('data-tap-rest') ? '쉼 시작' : '쉼 끝'} ${name(m.target)}`);
    const s = document.querySelector('div[aria-busy=true]') ? 'blank' : document.querySelector('[data-hall]') ? 'list' : document.querySelector('[data-world]') ? 'map' : document.querySelector('.play-split') ? 'game' : 'other';
    if (w.__log.at(-1)?.split(' ')[1] !== s && (w as unknown as { s?: string }).s !== s) { (w as unknown as { s?: string }).s = s; w.__t[s] = performance.now(); w.__log.push(`${Math.round(performance.now())} 화면 ${s}`); }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tap-rest'] });
};
async function toVillage(page: Page, region: string, reduceMotion = true, extra: object = {}, before = async () => {}) {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript((reduceMotion) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion, mathLevel: 'hard' })), reduceMotion);
  await page.context().addInitScript(([keys, extra]) => { for (const k of keys as string[]) localStorage.setItem(k, JSON.stringify({ stage: 1 })); localStorage.setItem('mathTown.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('mathTown.settings')!), ...(extra as object) })); }, [GAMES.map((g) => g.key), extra] as const);
  await page.addInitScript(spy);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: ko('menu.play'), exact: true }).click();
  await before();
  await goToRegion(page, new RegExp(`^${ko(`regions.${region}`)}`));
}
const log = (page: Page) => page.evaluate(() => (window as unknown as { __log: string[] }).__log);

if (MODE === 'lost') {
  const N = Number(process.env.N ?? 30);
  test.use({ deviceScaleFactor: 2 });
  for (const [id, width, height] of (process.env.W === 'a' ? [['fillBaskets', 375, 553], ['setClock', 844, 390]] : [['setClock', 375, 553], ['fillBaskets', 320, 568], ['numberBoard', 375, 553]]) as [string, number, number][])
    for (const wait of [Number(process.env.WAIT ?? 0)])
      for (let n = 0; n < N; n++)
        test(`${id} ${width}x${height} 기다림${wait} ${n}`, async ({ page }) => {
          const g = GAMES.find((x) => x.id === id)!;
          await page.setViewportSize({ width, height });
          await toVillage(page, g.region);
          if (wait) await page.waitForTimeout(wait);
          await page.locator(`${g.open} button`).first().click();
          const ok = await page.locator(g.field).waitFor({ timeout: 4000 }).then(() => true, () => false);
          const l = (await log(page)).slice(-14);
          let again: boolean | null = null;
          if (!ok && (await page.locator(`${g.open} button`).count())) {
            await page.locator(`${g.open} button`).first().click();
            again = await page.locator(g.field).waitFor({ timeout: 4000 }).then(() => true, () => false);
          }
          const rested = (await log(page)).some((x) => x.includes('쉼 시작') && x.includes('<row'));
          const shown = ok ? undefined : await page.evaluate(() => document.querySelector('main')?.innerText.slice(0, 80) ?? document.body.innerHTML.slice(0, 200));
          console.log(`[잃음] ${JSON.stringify({ id, vp: `${width}x${height}`, wait, ok, rested, shown, again, l: ok ? undefined : l })}`);
        });
}
if (MODE === 'pic') for (const [width, height, textSize] of [[390, 844, 'normal'], [320, 568, 'normal'], [844, 390, 'normal'], [360, 740, 'xlarge']] as const) for (const id of ['fillBaskets', 'dots'] as const)
  test(`그림 ${id} ${width} ${textSize}`, async ({ page }) => {
    const g = GAMES.find((x) => x.id === id)!;
    await page.setViewportSize({ width, height });
    await page.route(/assets\/(FillBaskets|Dots)Screen-.*js/, async (r) => { await new Promise((ok) => setTimeout(ok, 6000)); await r.continue(); });
    await toVillage(page, g.region, false, { textSize });
    const snap = async (k: string) => console.log(`[[SNAP ${process.env.VARIANT}__${id}-${textSize}-${k}__${width}x${height} ${(await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')}]]`);
    await page.locator(`${g.open} button`).first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await snap('1');
    await page.locator(`${g.open} button`).first().click();
    await page.mouse.move(1, 1);
    await page.waitForTimeout(700);
    await snap('2');
    await page.locator(g.field).waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    await snap('3');
  });
if (MODE === 'load') {
  const NET = { fast: null, lte: [150, 1_600_000], slow: [400, 400_000] } as const;
  for (const [net, cpu] of [['fast', 1], ['fast', 6], ['lte', 4], ['slow', 1]] as const)
    for (const stay of [700, 3000]) for (const g of GAMES.filter((x) => ['quick', 'dots', 'setClock', 'fillBaskets', 'blocks', 'butterfly'].includes(x.id)))
      test(`${g.id} ${net} ${cpu} ${stay}`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width: 390, height: 844 });
        const cdp = await page.context().newCDPSession(page);
        const slow = async () => {
          if (NET[net]) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET[net][0], downloadThroughput: NET[net][1] / 8, uploadThroughput: NET[net][1] / 8 }); }
          if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
        };
        await toVillage(page, g.region, false, {}, slow);
        await page.waitForTimeout(stay);
        await page.locator(`${g.open} button`).first().click();
        await page.locator(g.field).waitFor({ timeout: 60_000 });
        const t = await page.evaluate(() => (window as unknown as { __t: Record<string, number> }).__t);
        console.log(`[엶] ${JSON.stringify({ id: g.id, net, cpu, stay, blankAt: t.blank > t.click ? Math.round(t.blank - t.click) : null, openAt: Math.round(t.game - t.click) })}`);
      });
}
test.describe('서비스 워커', () => {
  test.use({ serviceWorkers: 'allow' });
  if (MODE === 'load')
    test('다 받은 뒤 (배포 다음 두 번째부터)', async ({ page }) => {
      test.setTimeout(120_000);
      await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      await page.goto('/');
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise<void>((r) => (navigator.serviceWorker.controller ? r() : navigator.serviceWorker.addEventListener('controllerchange', () => r())))));
      for (const id of ['quick', 'dots', 'setClock', 'fillBaskets']) {
        const g = GAMES.find((x) => x.id === id)!;
        await toVillage(page, g.region, false);
        await page.waitForTimeout(700);
        await page.locator(`${g.open} button`).first().click();
        await page.locator(g.field).waitFor();
        const t = await page.evaluate(() => (window as unknown as { __t: Record<string, number> }).__t);
        console.log(`[엶] ${JSON.stringify({ id, net: 'sw', cpu: 1, blankAt: Math.round(t.blank - t.click), openAt: Math.round(t.game - t.click) })}`);
      }
    });
});
