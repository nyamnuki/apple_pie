import { test, type Page } from '@playwright/test';
import { makeSave, seed, goToRegion, startApp, listBackToMap } from './helpers';
import { GAMES, OPEN } from './bonusGames';
import { translate } from '../src/i18n/translate';
import { REGIONS } from '../src/data/regions/regions';

test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SIZES = [[320, 568], [320, 640], [375, 553], [360, 640], [360, 740], [390, 664], [375, 667], [390, 797], [390, 844], [430, 932], [568, 320], [667, 331], [750, 340], [844, 390], [932, 430], [768, 1024], [820, 1180], [1180, 820]] as const;
const SHOT = ['320x568', '390x664', '390x844', '667x331', '844x390'];

const measure = (page: Page) =>
  page.evaluate(() => {
    const vis = [...document.querySelectorAll<HTMLElement>('main button')].filter((b) => !b.closest('header') && b.getBoundingClientRect().width > 0);
    const list = vis.filter((b) => b.closest('ul') || (b.parentElement && [...b.parentElement.attributes].some((a) => /^data-.*-open$/.test(a.name))));
    const label = (b: HTMLElement) => (b.getAttribute('aria-label') ?? (b.querySelector('.text-xl')?.textContent || b.innerText)).slice(0, 14);
    const isSpk = (b: HTMLElement) => !b.querySelector('.text-xl');
    const R = list.map((b) => ({ b, r: b.getBoundingClientRect(), s: isSpk(b), ring: b.className.includes('ring-4') ? 6 : 0 }));
    const cards = R.filter((x) => !x.s), spk = R.filter((x) => x.s);
    const min = (a: number[]) => (a.length ? Math.round(Math.min(...a) * 10) / 10 : -1);
    let cs = 999, cc = 999, sc = 999, ringGap = 999;
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i], b = R[j];
      const dx = Math.max(0, a.r.left - b.r.right, b.r.left - a.r.right), dy = Math.max(0, a.r.top - b.r.bottom, b.r.top - a.r.bottom);
      const d = Math.hypot(dx, dy);
      const same = a.b.parentElement === b.b.parentElement;
      if (same) { cs = Math.min(cs, d); ringGap = Math.min(ringGap, d - a.ring - b.ring); }
      else if (a.s || b.s) sc = Math.min(sc, d); else cc = Math.min(cc, d);
    }
    const lines = cards.map((c) => { const t = c.b.querySelector<HTMLElement>('.text-xl')!; const lh = parseFloat(getComputedStyle(t).lineHeight); return Math.round(t.getBoundingClientRect().height / lh); });
    const cut = cards.filter((c) => [...c.b.querySelectorAll<HTMLElement>('*')].some((e) => e.getBoundingClientRect().right > c.r.right + 0.5) || c.b.scrollWidth > c.b.clientWidth + 1).map((c) => label(c.b));
    const broken = cards.flatMap((c) => { const t = c.b.querySelector('.text-xl')!; const n = t.firstChild as Text; const s = n.data; const out: string[] = []; let from = 0; for (const w of s.split(' ')) { const g = document.createRange(); g.setStart(n, from); g.setEnd(n, from + w.length); if (new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size > 1) out.push(w); from += w.length + 1; } return out; });
    const seen = cards.filter((c) => c.r.bottom <= innerHeight).length, part = cards.filter((c) => c.r.top < innerHeight - 24).length;
    return { n: cards.length, 카드폭: min(cards.map((c) => c.r.width)), 카드높이: min(cards.map((c) => c.r.height)), 카드최고: Math.round(Math.max(...cards.map((c) => c.r.height))), 듣기: min(spk.map((c) => Math.min(c.r.width, c.r.height))), 카드듣기: Math.round(cs * 10) / 10, 테두리빼면: Math.round(ringGap * 10) / 10, 카드카드: Math.round(cc * 10) / 10, 듣기옆카드: Math.round(sc * 10) / 10, 줄: Math.max(...lines), 끊긴낱말: broken.join('/'), 잘림: cut.join('/'), 첫카드: Math.round(cards[0].r.top), 다보임: seen, 걸침: part, 가로: Math.max(document.documentElement.scrollWidth - innerWidth, document.querySelector("main")!.parentElement!.scrollWidth - innerWidth, Math.round(Math.max(...R.map((x) => x.r.right)) - innerWidth + 8)), 여기: R.filter((x) => x.ring).length };
  });

for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const)
    test(`목록 ${locale} ${text}`, async ({ page }) => {
      test.setTimeout(600_000);
      await seed(page.context(), { save: makeSave({ completedLessons: [...OPEN], lessonStats: { counting1: { plays: 2, firstTry: 1 } } }), locale });
      await page.context().addInitScript(([s, keys]) => {
        localStorage.setItem('mathTown.settings', JSON.stringify(s));
        for (const k of keys as string[]) localStorage.setItem(k, JSON.stringify({ stage: 0 }));
      }, [{ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: text }, GAMES.filter((_, i) => i % 2).map((g) => g.key)] as const);
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
      for (const region of REGIONS) {
        await page.setViewportSize({ width: 390, height: 844 });
        await goToRegion(page, new RegExp(`^${translate(locale, region.nameKey)}`));
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(150);
          console.log(`[목록] ${JSON.stringify({ v: V, way: `${locale}-${text}`, region: region.id, size: `${width}x${height}`, ...(await measure(page)) })}`);
          const id = `${width}x${height}`;
          if (SHOT.includes(id) && (region.id === 'acornVillage' || (region.id === 'rainbowLake' && locale === 'en')) && text !== 'large') {
            for (const at of ['top', 'list', 'end']) {
              await page.evaluate((w) => { const s = document.querySelector('main')!.parentElement!; s.scrollTop = w === 'top' ? 0 : w === 'end' ? 1e6 : s.scrollTop + document.querySelector('main ul')!.getBoundingClientRect().top - 12; }, at);
              const b = await page.screenshot({ type: 'jpeg', quality: 70, scale: 'device' });
              console.log(`[[SNAP ${V}__${region.id}__${locale}-${text}__${id}__${at} ${b.toString('base64')}]]`);
            }
            await page.evaluate(() => { document.querySelector('main')!.parentElement!.scrollTop = 0; });
          }
        }
        await listBackToMap(page);
      }
    });
