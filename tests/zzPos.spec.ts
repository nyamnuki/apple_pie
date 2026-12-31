import { test, expect, type Page } from '@playwright/test';
import { makeSave, seed, startApp, goToRegion } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';

test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
const SIZES = [[320, 568], [320, 640], [375, 553], [360, 740], [390, 664], [390, 844], [430, 932], [667, 331], [750, 340], [844, 390], [768, 1024], [1180, 820]] as const;
const SHOT = ['320x640', '390x664', '390x844', '667x331', '844x390'];
const SHOTGAMES = ['starLine', 'cards', 'graph', 'ruler', 'quick'];

const voice = (page: Page) =>
  page.context().addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } });
  });

const measure = (page: Page) =>
  page.evaluate(() => {
    const box = (e: Element | null | undefined) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return r.width ? [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10) : null;
    };
    const h1 = document.querySelector('main h1')!;
    const by = (d: string) => [...document.querySelectorAll('main button')].filter((b) => b.querySelector(`svg[data-icon="${d}"]`));
    const lines = (e: Element) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
    const field = document.querySelector('main section, [data-play-board]');
    const bubble = document.querySelector('.storybook-card');
    const p = bubble?.querySelector('p');
    const low = Math.round(Math.max(...[...document.querySelectorAll('main button')].map((b) => b.getBoundingClientRect().bottom)));
    return {
      뒤로: box(document.querySelector('header button')),
      소리: box(document.querySelector('[data-read-aloud]') ?? by('volume').find((b) => b.closest('.storybook-card'))),
      머리: box(document.querySelector('header')), 제목: box(h1), 제목줄: lines(h1),
      말: box(bubble), 말줄: p ? lines(p) : 0, 놀이판: box(field), 힌트: box(document.querySelector('[data-hint-button]')), 아래: low - innerHeight,
      가로: document.documentElement.scrollWidth - innerWidth,
    };
  });

const all = async (page: Page, id: string, way: string) => {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(180);
    const size = `${width}x${height}`;
    console.log(`[자리] ${JSON.stringify({ v: V, id, way, size, ...(await measure(page)) })}`);
    if (SHOT.includes(size) && (SHOTGAMES.includes(id.split(':')[0]) || !GAMES.some((g) => g.id === id.split(':')[0])) && !way.endsWith('large')) {
      const b = await page.screenshot({ type: 'jpeg', quality: 70, scale: 'device' });
      console.log(`[[SNAP ${V}__${id.replace(':', '-')}__${way}__${size} ${b.toString('base64')}]]`);
    }
  }
};

for (const locale of ['ko', 'en'] as const)
  for (const text of ['normal', 'large', 'xlarge'] as const) {
    const way = `${locale}-${text}`;
    for (const game of GAMES)
      test(`자리 ${way} ${game.id}`, async ({ page, context }) => {
        test.setTimeout(240_000);
        await voice(page);
        await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
        await openBonus(page, game, { textSize: text }, locale);
        await all(page, game.id, way);
      });

    test(`자리 ${way} 수업과 문제`, async ({ page, context }) => {
      test.setTimeout(400_000);
      await voice(page);
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
      await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: text });
      const back = () => page.getByRole('button', { name: translate(locale, 'a11y.goBack') }).click();
      await page.goto('/');
      await startApp(page);
      await page.locator('[data-daily]').click();
      await expect(page.locator('[data-play-board]')).toBeVisible();
      await all(page, 'daily', way);
      await page.setViewportSize({ width: 390, height: 844 });
      await back();
      await page.locator('[data-practice-open]').click();
      await all(page, 'practice:pick', way);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator('[data-practice-kind]').first().click();
      await expect(page.locator('[data-play-board]')).toBeVisible();
      await all(page, 'practice:ask', way);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
      await goToRegion(page, new RegExp(`^${translate(locale, 'regions.acornVillage')}`));
      await page.getByRole('button', { name: translate(locale, lessonKey('counting1', 'title')) }).first().click();
      await expect(page.locator('[data-play-board]')).toBeVisible();
      await all(page, 'lesson:watch', way);
      // 모든 놀이 제목: 지금 자리와, 오른쪽에 뒤로 단추만 한 자리(68px)를 비워 둘 때의 줄 수
      const titles = [...LESSONS.map((l) => translate(locale, lessonKey(l.id, 'title'))), ...GAMES.map((g) => translate(locale, `${g.id}.title` as never)), ...(['daily.title', 'practice.title', 'basket.title', 'check.title'] as const).map((k) => translate(locale, k))];
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(150);
        const out = await page.evaluate((list) => {
          const h = document.querySelector<HTMLElement>('main h1')!;
          const was = h.textContent;
          const at = (m: string) => list.map((s) => { h.textContent = s; h.style.marginRight = m; return [s, Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)), Math.round(document.querySelector('header')!.getBoundingClientRect().height)] as const; });
          const a = at(''), b = at('68px');
          h.textContent = was; h.style.marginRight = '';
          return { 글자: getComputedStyle(h).fontSize, 지금: a.filter((x) => x[1] > 1), 비우면: b.filter((x) => x[1] > 1), 머리: [Math.max(...a.map((x) => x[2])), Math.max(...b.map((x) => x[2]))] };
        }, titles);
        console.log(`[제목] ${JSON.stringify({ way, size: `${width}x${height}`, ...out })}`);
      }
    });
  }
