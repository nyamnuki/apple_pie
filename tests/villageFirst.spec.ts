import { test, expect, type Page } from '@playwright/test';
import { seed, makeSave, startApp, goToRegion, listBackToMap } from './helpers';
import { OPEN } from './bonusGames';
import { REGIONS } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

// 작은 폰에서 글씨를 크게 하거나 영어로 해도, 마을에 들어가면 첫 놀이가 바로 보인다.
// (2027-01-01 에 잰 것: 아주 크게 영어 470px, 한국어 290px 을 밀어야 첫 놀이가 다 보였다. 글자 크기는 줄이지 않고 놓는 자리만 바꿨다)
// 수: 첫 놀이 카드의 아래끝이 화면 밖으로 나가도 되는 px (일곱 마을 모두). 0 이면 밀지 않아도 다 보인다
type Sizes = readonly (readonly [number, number, number])[];
const CASES: { locale: 'ko' | 'en'; textSize: 'normal' | 'large' | 'xlarge'; sizes: Sizes }[] = [
  { locale: 'ko', textSize: 'xlarge', sizes: [[320, 568, 0], [320, 640, 50], [320, 760, 0], [360, 640, 15], [360, 740, 0], [360, 800, 0], [375, 667, 0], [390, 664, 0], [390, 844, 0], [430, 932, 0], [667, 331, 0], [390, 664, 0]] }, // 끝의 둘: 옆으로 돌렸다가 다시 세움
  { locale: 'en', textSize: 'xlarge', sizes: [[320, 640, 150], [320, 760, 50], [360, 640, 85], [360, 740, 0], [360, 800, 0], [375, 667, 55], [375, 768, 0], [390, 664, 12], [390, 763, 0], [390, 844, 0], [430, 932, 0], [568, 320, 0], [640, 360, 5], [667, 375, 0], [844, 390, 0], [932, 430, 0]] },
  { locale: 'en', textSize: 'large', sizes: [[320, 568, 0], [320, 640, 0], [320, 760, 0], [360, 640, 0], [390, 664, 0], [640, 360, 0]] },
  { locale: 'en', textSize: 'normal', sizes: [[320, 568, 0], [360, 640, 0], [390, 664, 0], [640, 360, 0], [667, 331, 0]] },
];
const FONT = { normal: [16, 18, 20], large: [16, 18, 20], xlarge: [16, 19, 21.5] }; // 말풍선, 마을 이름, 놀이 이름 글자의 가장 작은 크기 (옆으로 돌린 폰)
const TALL = [25.2, 25.2, 28]; // 세운 폰의 아주 큰 글씨 (높이 601부터)

const look = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main')!;
    main.style.display = 'none'; // 화면 크기를 바꾼 뒤 사파리가 앞 크기의 줄바꿈을 기억하지 않게
    void main.offsetHeight;
    main.style.display = '';
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const font = (s: string) => parseFloat(getComputedStyle(document.querySelector(s)!).fontSize);
    // 글이 스피커 밑에 깔리거나 간판·카드 밖으로 나간 곳 (글자 줄마다 본다)
    const wrong: string[] = [];
    const words = (el: Element, check: (r: DOMRect) => boolean, what: string) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        if (walk.currentNode.parentElement!.closest('.sr-only')) continue;
        const range = document.createRange();
        range.selectNodeContents(walk.currentNode);
        for (const r of range.getClientRects()) if (check(r as DOMRect)) wrong.push(`${what}: ${walk.currentNode.textContent}`);
      }
    };
    const hear = box('.village-bubble [data-read-aloud]');
    words(document.querySelector('.village-bubble p')!, (r) => r.left < hear.right - 2 && hear.left < r.right - 2 && r.top < hear.bottom - 2 && hear.top < r.bottom - 2, '스피커에 가림');
    const sign = box('.village-sign');
    words(document.querySelector('.village-sign')!, (r) => r.right > sign.right - 6, '간판 밖');
    for (const card of document.querySelectorAll('.game-card')) {
      const c = card.getBoundingClientRect();
      const inner = [card.querySelector('.game-words')!, ...card.querySelectorAll('[data-here-badge]')];
      words(inner[0], (r) => r.right > c.right - 6 || r.bottom > c.bottom - 4, '카드 밖');
      if (inner[1] && inner[1].getBoundingClientRect().right > c.right - 6) wrong.push('여기부터 띠가 카드 밖');
    }
    const sc = main.parentElement!;
    return {
      over: Math.round(box('.game-card').bottom - innerHeight),
      side: sc.scrollWidth - sc.clientWidth,
      hear: Math.min(hear.width, hear.height),
      back: box('main header button').width,
      fonts: [font('.village-bubble p'), font('.village-sign .text-lg'), font('.game-card .text-xl')],
      wrong,
    };
  });

for (const { locale, textSize, sizes } of CASES)
  test(`마을에 들어가면 첫 놀이가 보인다 ${locale} ${textSize}`, async ({ page, context }) => {
    test.setTimeout(240_000);
    await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
    await seed(context, { save: makeSave({ completedLessons: OPEN, lessonStats: { counting1: { plays: 2, firstTry: 1 } } }), locale });
    await context.addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size })), textSize);
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
    for (const region of REGIONS) {
      await goToRegion(page, new RegExp(`^${translate(locale, region.nameKey)}`));
      for (const [width, height, limit] of sizes) {
        await page.setViewportSize({ width, height });
        const where = `${region.id} ${width}×${height}`;
        await expect(async () => {
          const r = await look(page);
          expect(r.wrong, `${where} 글`).toEqual([]);
          expect(r.over, `${where} 첫 놀이`).toBeLessThanOrEqual(limit);
          expect(r.side, `${where} 옆으로 넘침`).toBeLessThanOrEqual(0);
          expect(r.hear, `${where} 스피커 크기`).toBeGreaterThanOrEqual(47.5);
          expect(r.back, `${where} 뒤로 단추 크기`).toBeGreaterThanOrEqual(47.5);
          const least = textSize === 'xlarge' && height > 600 ? TALL : FONT[textSize];
          r.fonts.forEach((f, i) => expect(f, `${where} 글자 크기 ${i}`).toBeGreaterThanOrEqual(least[i] - 0.1));
        }).toPass({ timeout: 5000 });
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await listBackToMap(page);
    }
  });
