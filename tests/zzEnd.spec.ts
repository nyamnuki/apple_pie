import { test, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
import { mash } from './mash';

test.use({ deviceScaleFactor: 2 });
const ALL = LESSONS.map((l) => l.id);
const V = process.env.VARIANT ?? 'after';
const SIZES = [[320, 568], [375, 553], [375, 667], [360, 640], [390, 664], [390, 844], [667, 331], [750, 340], [844, 390]] as const;
const look = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const b of document.querySelectorAll<HTMLElement>('main button')) {
      const r = b.getBoundingClientRect();
      if (!r.width || b.closest('[data-play-board]')) continue;
      if (r.bottom > innerHeight || r.right > innerWidth || r.height < 47.5) out.push(`${(b.getAttribute('aria-label') || b.innerText).slice(0, 12)} ${Math.round((r.bottom - innerHeight) * 10) / 10} h${Math.round(r.height)}`);
    }
    const h = (s: string) => Math.round(document.querySelector(s)?.getBoundingClientRect().height ?? 0);
    return { out, 판: h('[data-play-board]'), 말: h('.storybook-card'), 글: document.querySelector('main p[aria-live]')?.textContent?.slice(0, 50) };
  });
for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const)
    for (const lesson of LESSONS)
      test(`끝 ${lesson.id} ${locale} ${text}`, async ({ page, context }) => {
        test.setTimeout(120_000);
        await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
        await seed(context, { save: makeSave({ completedLessons: ALL.filter((id) => id !== lesson.id) }), locale });
        await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize })), text);
        await page.setViewportSize({ width: 375, height: 553 });
        const w = (k: Parameters<typeof translate>[1]) => translate(locale, k);
        await page.goto('/');
        await startApp(page);
        await page.getByRole('button', { name: w('menu.play'), exact: true }).click();
        await goToRegion(page, new RegExp(`^${translate(locale, getRegion(lesson.region).nameKey)}`));
        await page.getByRole('button', { name: translate(locale, lessonKey(lesson.id, 'title')) }).first().click();
        await mash(page, { presses: 900, ms: 60_000, leave: [w('a11y.goBack'), w('a11y.readAloud'), w('math.watchAgain')], stop: w('math.finish') });
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(350);
          const m = await look(page);
          console.log(`[끝] ${JSON.stringify({ v: V, id: lesson.id, way: `${locale}-${text}`, size: `${width}x${height}`, ...m })}`);
          if (lesson.id.startsWith('clock') && width === 375 && height === 553) {
            const b = await page.screenshot({ type: 'jpeg', quality: 80, scale: 'device' });
            console.log(`[[SNAP ${V}__${lesson.id}__${locale}-${text}__${width}x${height} ${b.toString('base64')}]]`);
          }
        }
      });
