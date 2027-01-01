import { test } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SETS = { 하나: ['counting1'], 둘: ['counting1', 'comparing1'], 셋: ['counting1', 'addition1', 'subtraction1', 'difference1'], 다: LESSONS.map((l) => l.id) };
const SIZES = [[320, 568], [320, 760], [344, 882], [360, 800], [360, 640], [360, 740], [375, 553], [375, 667], [375, 768], [390, 664], [390, 763], [390, 797], [390, 844], [412, 839], [430, 873], [430, 932], [667, 331], [750, 340], [844, 390], [768, 1024], [1180, 820]] as const;
const SNAP = ['344x882', '360x740', '360x800', '360x640', '320x568', '390x664', '375x667', '390x797', '390x844', '320x760', '430x932', '667x331', '768x1024'];
for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const)
    for (const [set, done] of Object.entries(SETS))
      test(`방 ${set} ${locale} ${text}`, async ({ page, context }, info) => {
        test.setTimeout(200_000);
        await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
        await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: done }), locale });
        await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize })), text);
        await page.goto('/');
        await startApp(page);
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(250);
          const measure = () => page.evaluate(() => {
            const all0 = document.querySelector('main')!; all0.style.display = 'none'; void all0.offsetHeight; all0.style.display = ''; // 사파리가 앞 크기의 줄바꿈을 기억하지 않게
            const n = (x: number) => Math.round(x * 10) / 10;
            const box = (e: Element) => e.getBoundingClientRect();
            const nav = [...document.querySelectorAll('nav.grid button')];
            const vis = (e: Element) => box(e).width > 0 && box(e).height > 0;
            const name = (e: Element) => ((e as HTMLElement).innerText?.trim() || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 24);
            const range = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
            const hits = (a: DOMRect, b: DOMRect) => { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 1 && h > 1 ? [n(w), n(h)] : null; };
            const btns = [...document.querySelectorAll('main button')].filter(vis);
            const over: unknown[] = [];
            btns.forEach((a, i) => btns.slice(i + 1).forEach((b) => { const h = hits(box(a), box(b)); if (h && !(a.matches('[data-small]') && a.parentElement === b.parentElement)) over.push([name(a), name(b), h]); }));
            const cut = btns.filter((b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2 || [...b.querySelectorAll('span')].some((s) => s.scrollWidth > s.clientWidth + 1 && s.clientWidth > 0 && getComputedStyle(s).display !== 'inline')).map((b) => `${name(b)} ${b.scrollWidth}/${b.clientWidth} ${b.scrollHeight}/${b.clientHeight}`);
            for (const e of nav) { const g = document.createRange(); g.selectNodeContents([...e.childNodes].find((c) => c.nodeType === 3)!); const [t, b] = [g.getBoundingClientRect(), box(e)]; if (t.right > b.right - 4 || t.left < b.left + 4) cut.push(`끝에 닿음 ${name(e)} ${n(t.left - b.left)} ${n(b.right - t.right)}`); }
            for (const e of document.querySelectorAll('[data-room-extras] .line-clamp-2')) if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) cut.push(`이름 잘림 ${name(e)} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}`);
            const small = btns.filter((b) => Math.min(box(b).width, box(b).height) < 47.5).map((b) => [name(b), n(box(b).width), n(box(b).height)]);
            const center = btns.filter((b) => b.matches('[data-small]')).filter((b) => { const r = box(b); const h = b.parentElement!.querySelector('button:not([data-small])'); if (!h || !vis(h)) return false; const s = box(h); const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; return Math.max(s.left - x, y - s.bottom, s.top - y) < 3; }).map(name);
            const covered = btns.filter((b) => b.matches('[data-small]')).map((b) => { const h = b.parentElement!.querySelector('button:not([data-small])'); if (!h || !vis(h)) return null; const o = [b.children[0], b.children[1]].map((c, i) => hits(i ? range(c) : box(c), box(h))).filter(Boolean); return o.length ? [name(b), o] : null; }).filter(Boolean);
            const badge = nav.map((b) => { const d = b.querySelector('[data-new-badge]'); const t = [...b.childNodes].find((c) => c.nodeType === 3)!; const r = document.createRange(); r.selectNodeContents(t); const lines = [...r.getClientRects()]; const o = d && lines.map((l) => hits(l as DOMRect, box(d))).find(Boolean); return o ? [name(b), o] : null; }).filter(Boolean);
            const lines = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()] as DOMRect[]; };
            const talk: unknown[] = [];
            const pairs: [string, string][] = [['[data-room-tip] p', '[data-room-tip] [data-read-aloud]'], ['[data-today] > button:first-child > span:nth-child(2)', '[data-today] > button:last-child:not(:first-child)'], ['[data-today] > button:first-child > span:nth-child(2)', '[data-today-goal]']];
            for (const [a, b] of pairs) { const [x, y] = [document.querySelector(a), document.querySelector(b)]; if (x && y && vis(y)) { const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { const r = document.createRange(); r.selectNodeContents(t); for (const l of r.getClientRects()) { const o = hits(l as DOMRect, box(y)); if (o) talk.push([b, t.textContent, o]); } } } }
            const lulu = document.querySelector('[data-room-tip] [role=img]'); const gear = document.querySelector('main header button:last-of-type');
            if (lulu && gear) { const o = hits(box(lulu), box(gear)); if (o) talk.push(['루루-설정', o]); const c = document.querySelector('[data-trail]:not([class*=hidden ])'); }
            const tb = document.querySelector('[data-today] > button:first-child'), ts = document.querySelector('[data-today] > button:last-child:not(:first-child)');
            if (tb && ts) { const [r, s] = [box(tb), box(ts)]; const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; if (Math.max(s.left - x, y - s.bottom, s.top - y) < 3) talk.push('오늘 가운데 가림'); }
            void lines;
            const h = (s: string) => { const e = document.querySelector(s); return e && vis(e) ? n(box(e).height) : 0; };
            const sc = document.querySelector('main')!.parentElement!;
            const menu = nav[0].closest('nav')!.parentElement!;
            return {
              밀기: n(sc.scrollHeight - sc.clientHeight), 칸밀기: n(menu.scrollHeight - menu.clientHeight), 메뉴아래: n(box(nav.at(-1)!).bottom - innerHeight), 메뉴위: n(box(nav[0]).top - innerHeight),
              옆: sc.scrollWidth - sc.clientWidth,
              높이: { 머리: h('main > div:first-child'), 말: h('[data-room-tip]'), 방: h('main section'), 오늘: h('[data-today]'), 작은: h('[data-room-extras]'), 메뉴: h('nav.grid') },
              nav: nav.map((b) => `${name(b)} ${n(box(b).width)}x${n(box(b).height)}`), 작은: btns.filter((b) => b.matches('[data-small]')).map((b) => `${name(b)} ${n(box(b).width)}x${n(box(b).height)}`),
              over, cut, small, center, covered, badge, talk,
            };
          });
          const m = await measure();
          const size = `${width}x${height}`;
          console.log(`[방] ${JSON.stringify({ v: V, set, way: `${locale}-${text}`, size, ...m })}`);
          if (SNAP.includes(size) && locale === 'en' && (text === 'xlarge' ? set !== '둘' : set !== '둘' && ['320x760', '344x882', '360x740', '390x664'].includes(size))) {
            for (const full of [false, true]) {
              if (full && (m.밀기 <= 0 || width > 430)) continue;
              if (full) await page.setViewportSize({ width, height: height + Math.ceil(Math.max(0, m.밀기)) });
              if (full && m.밀기 > 0) { await page.setViewportSize({ width, height }); await page.evaluate(() => { const s = document.querySelector('main')!.parentElement!; s.scrollTop = s.scrollHeight; }); }
              await page.waitForTimeout(150);
              const b = await page.screenshot({ type: 'jpeg', quality: 80, scale: 'device' });
              console.log(`[[SNAP ${V}__${set}__${locale}-${text}__${size}${full ? '-end' : ''} ${b.toString('base64')}]]`);
              await page.evaluate(() => { document.querySelector('main')!.parentElement!.scrollTop = 0; });
            }
          }
        }
        if (set === '하나' || set === '다')
          for (const [width, height] of [[320, 760], [360, 640], [390, 797], [430, 932]] as const) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(150);
            const b = page.locator('[data-room-pic] > button').last();
            await b.click();
            await page.waitForTimeout(300);
            await page.evaluate(() => { const m = document.querySelector('main')!; m.style.display = 'none'; void m.offsetHeight; m.style.display = ''; });
            const q = await page.evaluate(() => {
              const p = document.querySelector('[data-room-tip] p')!, sp = document.querySelector('[data-room-tip] [data-read-aloud]')!.getBoundingClientRect(); const out: number[][] = [];
              const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { const r = document.createRange(); r.selectNodeContents(t); for (const l of r.getClientRects()) { const a = Math.min(l.right, sp.right) - Math.max(l.left, sp.left), c = Math.min(l.bottom, sp.bottom) - Math.max(l.top, sp.top); if (a > 1 && c > 1) out.push([Math.round(a), Math.round(c)]); } }
              const sc = document.querySelector('main')!.parentElement!; return { 겹침: out, 밀기: sc.scrollHeight - sc.clientHeight };
            });
            console.log(`[질문] ${JSON.stringify({ v: V, set, way: `${locale}-${text}`, size: `${width}x${height}`, ...q })}`);
            if (width === 320 || width === 390) console.log(`[[SNAP ${V}__q${set}__${locale}-${text}__${width}x${height} ${(await page.screenshot({ type: 'jpeg', quality: 70, scale: 'css' })).toString('base64')}]]`);
            await page.locator('main button').last().click();
            await page.waitForTimeout(200);
          }
      });
