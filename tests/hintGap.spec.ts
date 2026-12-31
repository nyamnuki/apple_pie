import { test, expect, type Page } from '@playwright/test';
import { seed, makeSave, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';

// 힌트 단추와 소리 단추(머리말 오른쪽 끝)가 붙어 있지 않은지: 아이가 힌트를 누르려다 스피커를 누르지 않게 (2026-12-29)

const LEAST = 15.5;
// 오늘의 문제는 줄에 놀이 이름이 있어 힌트가 옆으로 비켜 서지 않는다: 위아래로만 떨어져 있다
const DAILY = 7.5;
const SCREENS = [
  [667, 331], // 옆으로 돌린 아이폰 SE
  [750, 340],
  [844, 390],
  [320, 640],
  [375, 553], // 주소창이 있는 아이폰 SE
  [390, 664],
  [390, 797], // 홈 화면에 추가한 아이폰
  [390, 844],
] as const;

// 기기 목소리가 있어야 모든 놀이에 스피커가 나온다 (글에 녹음이 없는 수가 섞인 놀이도)
const withVoice = (page: Page) =>
  page.context().addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } });
  });

// 힌트와 다른 단추 사이의 거리 (위아래나 옆으로 떨어진 만큼. 겹치면 음수)
const gaps = (page: Page) =>
  page.evaluate(() => {
    const hint = document.querySelector('[data-hint-button]')!.getBoundingClientRect();
    const far = (el: Element) => {
      const r = el.getBoundingClientRect();
      return Math.round(10 * Math.max(r.left - hint.right, hint.left - r.right, r.top - hint.bottom, hint.top - r.bottom)) / 10;
    };
    const speaker = document.querySelector('[data-read-aloud]');
    const others = [...document.querySelectorAll('main button')].filter((b) => b !== speaker && !b.matches('[data-hint-button]') && b.getBoundingClientRect().width);
    return { speaker: speaker ? far(speaker) : null, other: Math.min(...others.map(far)), size: Math.min(hint.width, hint.height), left: hint.left, right: innerWidth - hint.right };
  });

const check = async (page: Page, name: string, least = LEAST) => {
  const tight: string[] = [];
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150); // 놀이판이 자리를 잡을 때까지
    const g = await gaps(page);
    const line = `${width}x${height} 스피커 ${g.speaker} 다른 단추 ${g.other}`;
    if (g.speaker === null || g.speaker < least || g.other < 8 || g.size < 47.5 || g.left < 0 || g.right < 0) tight.push(line);
  }
  expect(tight, name).toEqual([]);
};

for (const textSize of ['normal', 'large', 'xlarge'] as const) {
  for (const game of GAMES)
    if (game.id !== 'quick') // 수 번쩍 보기에는 힌트가 없다
      test(`힌트와 스피커가 떨어져 있다: ${game.id} ${textSize}`, async ({ page, context }) => {
        await withVoice(page);
        await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
        await openBonus(page, game, { textSize });
        if (game.id === 'cover') await page.locator('[data-cover-now]').click(); // 바구니에 넣은 뒤에 힌트가 나온다
        await expect(page.locator('[data-hint-button]')).toBeVisible();
        await check(page, `${game.id} ${textSize}`);
      });

  test(`힌트와 스피커가 떨어져 있다: 오늘의 문제 ${textSize}`, async ({ page, context }) => {
    await withVoice(page);
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await context.addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size })), textSize);
    await page.goto('/');
    await startApp(page);
    await page.locator('[data-daily]').click();
    await expect(page.locator('[data-hint-button]')).toBeVisible();
    await check(page, `daily ${textSize}`, DAILY);
  });
}

test('왼손 모드와 영어에서도 힌트와 스피커가 떨어져 있다', async ({ page, context }) => {
  await withVoice(page);
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'en' });
  await openBonus(page, GAMES.find((g) => g.id === 'tenPairs')!, { leftHand: true }, 'en');
  await check(page, 'tenPairs 왼손 en');
  // 카드를 한 장 고르면 안내가 바뀌고 힌트를 다시 청할 수 있다
  await page.locator('[data-ten-card]').first().click();
  await check(page, 'tenPairs 한 장 고른 뒤');
});
