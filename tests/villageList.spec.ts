import { test, expect, type Page } from '@playwright/test';
import { seed, makeSave, startApp, goToRegion, listBackToMap } from './helpers';
import { GAMES, OPEN } from './bonusGames';
import { REGIONS } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

// 마을 안 놀이 목록: 7살 손가락으로 고르려던 놀이가 눌리는지. 일곱 마을 모두, 두 언어와 글씨 크기 셋 (2026-12-31)
// 고치기 전: 카드와 듣기 단추 사이가 8px('여기부터' 테두리가 있으면 2px), 아주 큰 글씨의 좁은 폰에서는 한 줄에 한 글자라 카드 높이가 1348px,
// 듣기 단추가 화면 오른쪽 밖으로 나가고, 옆으로 돌린 폰에서는 밀기 전에 놀이가 하나도 안 보였다
const PHONES = [[320, 568], [320, 640], [375, 553], [360, 640], [390, 664], [390, 844], [430, 932], [568, 320], [667, 331], [750, 340], [844, 390], [768, 1024], [820, 1180], [1180, 820]] as const;

const problems = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const cards = [...document.querySelectorAll<HTMLElement>('.game-card')];
    const hears = [...document.querySelectorAll<HTMLElement>('.game-speak')];
    if (cards.length < 6 || hears.length !== cards.length) return [`카드 ${cards.length}, 듣기 ${hears.length}`];
    const name = (el: HTMLElement) => (el.closest('li, [data-bonus-row]') ?? el).querySelector('.game-words .text-xl')?.textContent ?? '';
    const ring = (el: HTMLElement) => (el.classList.contains('ring-4') ? 4 : 0);
    const all = [...cards, ...hears].map((el) => ({ el, r: el.getBoundingClientRect(), hear: el.classList.contains('game-speak') }));
    for (const { el, r, hear } of all) {
      const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
      if (hear ? r.width < 55.5 || r.height < 55.5 : r.width < 179.5 || r.height < 79.5) found.push(`작음 ${name(el)} ${size}`);
      if (r.left < 12 || r.right > innerWidth - 12) found.push(`화면 가장자리 ${name(el)} ${Math.round(r.left)}~${Math.round(r.right)}/${innerWidth}`);
      if (!hear && r.height > 400) found.push(`너무 긺 ${name(el)} ${size}`);
    }
    all.forEach((a, i) =>
      all.slice(i + 1).forEach((b) => {
        const dx = Math.max(0, a.r.left - b.r.right, b.r.left - a.r.right);
        const dy = Math.max(0, a.r.top - b.r.bottom, b.r.top - a.r.bottom);
        const gap = Math.hypot(dx, dy);
        const row = a.el.parentElement === b.el.parentElement;
        // 보이는 틈: 카드 옆 듣기 단추는 12px(테두리가 있어도 8px), 다른 놀이와는 16px
        if (gap < (row ? 11.5 : 15.5) || (row && gap - ring(a.el) - ring(b.el) < 7.5)) found.push(`가까움 ${name(a.el)} / ${name(b.el)} ${Math.round(gap)}`);
      }),
    );
    // 놀이 이름의 낱말이 중간에서 끊기지 않는다
    for (const card of cards) {
      const text = card.querySelector('.game-words .text-xl')!.firstChild as Text;
      let at = 0;
      for (const word of text.data.split(' ')) {
        const range = document.createRange();
        range.setStart(text, at);
        range.setEnd(text, at + word.length);
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(`끊긴 낱말 ${word}`);
        at += word.length + 1;
      }
    }
    return found;
  });

for (const locale of ['ko', 'en'] as const)
  for (const textSize of ['normal', 'large', 'xlarge'] as const)
    test(`마을 안 놀이 목록 누르기 ${locale} ${textSize}`, async ({ page, context }) => {
      test.setTimeout(300_000);
      await seed(context, { save: makeSave({ completedLessons: OPEN, lessonStats: { counting1: { plays: 2, firstTry: 1 } } }), locale });
      // 덤 놀이는 해 본 것과 '새로'가 섞여 있게
      await context.addInitScript(
        ([settings, keys]) => {
          localStorage.setItem('mathTown.settings', JSON.stringify(settings));
          for (const key of keys) localStorage.setItem(key, JSON.stringify({ stage: 0 }));
        },
        [{ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize }, GAMES.filter((_, i) => i % 2).map((g) => g.key)] as const,
      );
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
      let marked = 0;
      for (const region of REGIONS) {
        await goToRegion(page, new RegExp(`^${translate(locale, region.nameKey)}`));
        marked += await page.locator('.game-card.ring-4').count();
        for (const [width, height] of PHONES) {
          await page.setViewportSize({ width, height });
          await expect.poll(() => problems(page), { message: `${region.id} ${width}x${height}` }).toEqual([]);
          // 옆으로 돌린 폰에서도 밀지 않고 첫 놀이가 다 보인다
          if (height < 500 && textSize !== 'xlarge') {
            const first = (await page.locator('.game-card').first().boundingBox())!;
            expect(first.y + first.height, `${region.id} ${width}x${height} 첫 놀이`).toBeLessThanOrEqual(height);
          }
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await listBackToMap(page);
      }
      expect(marked, "'여기부터' 테두리도 함께 쟀다").toBe(1);
    });
