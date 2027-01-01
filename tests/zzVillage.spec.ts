import { test } from '@playwright/test';
import { makeSave, seed, goToRegion, startApp, listBackToMap } from './helpers';
import { GAMES, OPEN } from './bonusGames';
import { translate } from '../src/i18n/translate';
import { REGIONS } from '../src/data/regions/regions';

test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SIZES = [[320, 568], [320, 640], [320, 760], [344, 882], [360, 640], [360, 740], [360, 800], [375, 553], [375, 667], [375, 768], [390, 664], [390, 763], [390, 797], [390, 844], [412, 839], [430, 740], [430, 873], [430, 932], [480, 800], [568, 320], [640, 360], [667, 331], [667, 375], [750, 340], [800, 360], [844, 390], [932, 430], [768, 1024], [820, 1180], [1180, 820]] as const;
const SHOT = ['320x568', '320x640', '360x640', '360x740', '360x800', '390x664', '390x797', '390x844', '568x320', '667x331', '844x390'];

const measure = () => {
  const main = document.querySelector('main')!;
  main.style.display = 'none'; void main.offsetHeight; main.style.display = ''; // 사파리가 앞 크기의 줄바꿈을 기억하지 않게
  const n = (x: number) => Math.round(x * 10) / 10;
  const q = (s: string) => document.querySelector<HTMLElement>(s)!;
  const box = (e: Element) => e.getBoundingClientRect();
  const h = (s: string) => { const e = q(s); return e ? n(box(e).height) : 0; };
  const px = (s: string) => parseFloat(getComputedStyle(q(s)).fontSize);
  const hit = (a: DOMRect, b: DOMRect) => { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), v = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 1 && v > 1 ? [n(w), n(v)] : null; };
  const lines = (e: Element) => { const out: DOMRect[] = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) { if (w.currentNode.parentElement!.closest('.sr-only')) continue; const r = document.createRange(); r.selectNodeContents(w.currentNode); out.push(...([...r.getClientRects()] as DOMRect[])); } return out; };
  const cards = [...document.querySelectorAll<HTMLElement>('.game-card')];
  const r0 = box(cards[0]), name = box(cards[0].querySelector('.text-xl')!), art = box(cards[0].querySelector('.game-art')!);
  const bub = q('.village-bubble p'), spk = q('[data-read-aloud]'), sign = q('.village-sign'), pal = q('.village-bubble [role=img]');
  const over: unknown[] = [];
  const things: [string, DOMRect[]][] = [['글', lines(bub)], ['간판글', lines(sign)], ['제목', lines(q('main h1'))], ['길', [...document.querySelectorAll('[data-crumb]')].map(box).filter((r) => r.width > 0)], ['뒤로', [box(q('main header button'))]]];
  for (const [who, rs] of things) for (const [what, e] of [['스피커', spk], ['친구', pal]] as const) for (const r of rs) { const o = e && hit(r, box(e)); if (o) over.push([who, what, o]); }
  const c = box(bub.parentElement!);
  for (const r of lines(bub)) if (r.left < c.left + 4 || r.right > c.right - 4 || r.bottom > c.bottom - 2) over.push(['글이 말풍선 밖', n(r.left - c.left), n(c.right - r.right), n(c.bottom - r.bottom)]);
  for (const r of lines(sign)) if (r.right > box(sign).right - 4) over.push(['간판 밖', n(box(sign).right - r.right)]);
  const o = pal && hit(box(pal), box(sign)); if (o) over.push(['간판', '친구', o]);
  if (pal && (box(pal).right > innerWidth || box(pal).left < 0)) over.push('친구가 화면 밖');
  for (const k of cards) { const kb = box(k), a = box(k.querySelector('.game-art')!), nm = (k.querySelector('.text-xl')!.textContent ?? ''); for (const e of k.querySelectorAll('.game-words')) for (const r of lines(e)) { if (r.left < kb.left + 4 || r.right > kb.right - 4 || r.top < kb.top + 2 || r.bottom > kb.bottom - 2) over.push(['카드 밖', nm, n(kb.right - r.right), n(kb.bottom - r.bottom)]); const o2 = hit(r, a); if (o2) over.push(['카드글', '그림', nm, o2]); } }
  for (const b of document.querySelectorAll('[data-here-badge]')) { const x = box(b).right, y = box(b.closest('.game-card')!).right; if (x > y - 8) over.push(['띠 밖', n(y - x)]); }
  const sc = main.parentElement!;
  const cs = getComputedStyle(bub), lh = parseFloat(cs.lineHeight);
  return {
    위: n(r0.top), 밀기: n(Math.max(0, r0.bottom - innerHeight)), 이름밀기: n(Math.max(0, name.bottom - innerHeight)), 그림밀기: n(Math.max(0, art.bottom - innerHeight)), 카드: n(r0.height),
    머리: h('main > div:first-child'), 제목줄: lines(q('main h1')).length, 간판: n(box(sign).height), 말: h('.village-bubble'), 말줄: Math.round((bub.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / lh),
    글자: [px('main h1'), px('.village-bubble p'), px('.village-sign .text-lg'), px('.game-card .text-xl')], 여백: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(parseFloat), 스피커: n(Math.min(box(spk).width, box(spk).height)), 뒤로: n(box(q('main header button')).width),
    전체: sc.scrollHeight, 옆: sc.scrollWidth - sc.clientWidth, over,
  };
};

for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const)
    test(`마을 ${locale} ${text}`, async ({ page }) => {
      test.setTimeout(900_000);
      await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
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
          await page.waitForTimeout(SHOT.includes(`${width}x${height}`) ? 500 : 120);
          const size = `${width}x${height}`;
          console.log(`[마을] ${JSON.stringify({ v: V, way: `${locale}-${text}`, region: region.id, size, ...(await page.evaluate(measure)) })}`);
          if (SHOT.includes(size) && ['acornVillage', 'moonlightForest'].includes(region.id) && (locale === 'en' || text !== 'normal')) {
            const b = await page.screenshot({ type: 'jpeg', quality: 78, scale: 'device' });
            console.log(`[[SNAP ${V}__${region.id}__${locale}-${text}__${size} ${b.toString('base64')}]]`);
          }
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await listBackToMap(page);
      }
    });
