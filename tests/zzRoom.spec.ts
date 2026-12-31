import { test } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SETS = { 둘: ['counting1', 'comparing1'], 셋: ['counting1', 'addition1', 'subtraction1', 'difference1'], 다: LESSONS.map((l) => l.id) };
const SIZES = [[320, 568], [320, 760], [360, 740], [360, 760], [375, 553], [375, 667], [375, 768], [390, 664], [390, 763], [390, 797], [390, 844], [412, 839], [430, 932], [667, 331], [844, 390], [768, 1024], [1180, 820]] as const;
for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const)
    for (const [set, done] of Object.entries(SETS))
      test(`방 ${set} ${locale} ${text}`, async ({ page, context }, info) => {
        test.setTimeout(150_000);
        await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
        await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: done }), locale });
        await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize })), text);
        await page.goto('/');
        await startApp(page);
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(250);
          const m = await page.evaluate(() => {
            const n = (x: number) => Math.round(x * 10) / 10;
            const items = [...document.querySelectorAll('[data-room-extras] > div')].map((d) => {
              const b = d.querySelector('[data-small]')!, h = d.querySelector('button:not([data-small])');
              const r = b.getBoundingClientRect(), s = h?.getBoundingClientRect();
              const hit = (fx: number, fy: number) => b.contains(document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy));
              let free = 0;
              for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) if (hit(i / 20, j / 20)) free++;
              const l = b.lastElementChild!;
              return { 이름: (b as HTMLElement).innerText.trim(), 폭: n(r.width), 높이: n(r.height), 가운데: hit(0.5, 0.5), 비율: Math.round((free / 361) * 100), 들: s?.width ? [n(s.left - r.left), n(s.top - r.top), n(s.width)] : null, 잘림: l.scrollWidth > l.clientWidth + 1 || l.scrollHeight > l.clientHeight + 2 };
            });
            const nav = [...document.querySelectorAll('nav.grid button')].at(-1)!.getBoundingClientRect();
            const room = document.querySelector('section')!.getBoundingClientRect();
            return { items, 메뉴아래: n(nav.bottom - innerHeight), 방: n(room.height) };
          });
          console.log(`[방] ${JSON.stringify({ v: V, set, way: `${locale}-${text}`, size: `${width}x${height}`, ...m })}`);
          if (set === '셋' && ['390x844', '360x740', '390x797'].includes(`${width}x${height}`) && text !== 'xlarge') {
            const b = await page.screenshot({ type: 'jpeg', quality: 80, scale: 'device' });
            console.log(`[[SNAP ${V}__room-${info.project.name}__${locale}-${text}__${width}x${height} ${b.toString('base64')}]]`);
          }
        }
      });
