import { test, expect, type Page } from '@playwright/test';
import { seed, makeSave, startApp, goToRegion } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { lessonKey } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';

// 뒤로 단추와 소리 단추가 어느 놀이 화면에서나 같은 자리, 같은 크기인지 (src/components/soundSpot.ts)
// (2026-12-31: 소리 단추가 말풍선 안에 있어서 글 길이에 따라 놀이마다 다른 높이에 있었다. 390×844 에서 192~288px)

const SCREENS = [
  [320, 568],
  [320, 640],
  [375, 553], // 주소창이 있는 아이폰 SE
  [360, 740],
  [390, 664],
  [390, 844],
  [667, 331], // 옆으로 돌린 아이폰 SE
  [750, 340],
  [844, 390],
  [820, 1180],
] as const;

// 기기 목소리가 있어야 모든 놀이에 소리 단추가 나온다 (글에 녹음이 없는 수가 섞인 놀이도)
const withVoice = (page: Page) =>
  page.context().addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } });
  });

const look = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main')!;
    const pad = getComputedStyle(main);
    const m = main.getBoundingClientRect();
    const backs = document.querySelectorAll('header button:not([data-read-aloud])');
    const sounds = document.querySelectorAll('[data-read-aloud]');
    if (backs.length !== 1 || sounds.length !== 1) return [`뒤로 ${backs.length}개, 소리 ${sounds.length}개`];
    const b = backs[0].getBoundingClientRect();
    const s = sounds[0].getBoundingClientRect();
    // 화면 크기와 글씨 크기로만 정해지는 자리: 놀이 이름이나 안내 글에 따라 바뀌지 않는다
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const size = innerHeight <= 335 ? 3 * rem : Math.min(3.5 * rem, 64);
    const top = m.top + parseFloat(pad.paddingTop);
    const found: string[] = [];
    const near = (name: string, a: number, want: number) => Math.abs(a - want) > 0.6 && found.push(`${name} ${a.toFixed(1)} (${want.toFixed(1)}이어야)`);
    near('뒤로 왼쪽', b.left, m.left + parseFloat(pad.paddingLeft));
    near('소리 오른쪽', s.right, m.right - parseFloat(pad.paddingRight));
    for (const [name, r] of [['뒤로', b], ['소리', s]] as const) {
      near(`${name} 위`, r.top, top);
      near(`${name} 너비`, r.width, size);
      near(`${name} 높이`, r.height, size);
    }
    if (size < 47.5) found.push(`작은 단추 ${size}`);
    // 다른 단추, 길 표시, 놀이 이름을 가리거나 붙지 않는다
    const far = (r: DOMRect) => Math.max(r.left - s.right, s.left - r.right, r.top - s.bottom, s.top - r.bottom);
    for (const e of document.querySelectorAll('main button, main nav[data-trail]')) {
      const r = e.getBoundingClientRect();
      if (e === sounds[0] || !r.width) continue;
      if (far(r) < (e.tagName === 'NAV' ? 3.5 : 7.5)) found.push(`소리 단추에 붙음 ${far(r).toFixed(1)} ${e.getAttribute('aria-label') ?? e.textContent}`);
    }
    const h1 = document.querySelector('main h1')!;
    const words = document.createRange();
    words.selectNodeContents(h1);
    for (const r of words.getClientRects()) if (r.right > s.left - 3.5 || r.left < b.right + 3.5) found.push(`놀이 이름이 단추에 붙음 ${Math.round(r.left)}~${Math.round(r.right)}`);
    return found;
  });

const check = async (page: Page, name: string, screens: readonly (readonly [number, number])[] = SCREENS) => {
  const wrong: string[] = [];
  for (const [width, height] of screens) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    wrong.push(...(await look(page)).map((x) => `${width}x${height} ${x}`));
  }
  expect(wrong, name).toEqual([]);
};

const WAYS = [
  ['ko', 'normal'],
  ['ko', 'large'],
  ['ko', 'xlarge'],
  ['en', 'normal'],
  ['en', 'xlarge'],
] as const;

for (const [locale, text] of WAYS) {
  for (const game of GAMES)
    test(`뒤로와 소리 단추가 같은 자리: ${game.id} ${locale} ${text}`, async ({ page, context }) => {
      await withVoice(page);
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
      await openBonus(page, game, { textSize: text }, locale);
      await check(page, game.id);
      // 힌트를 눌러 안내 글이 길어져도 그대로
      const hint = page.locator('[data-hint-button]');
      if (!(await hint.count())) return;
      await hint.click();
      await page.waitForTimeout(300);
      await check(page, `${game.id} 힌트 뒤`, [[390, 664], [844, 390]]);
    });

  test(`뒤로와 소리 단추가 같은 자리: 수업 처음부터 끝까지, 오늘의 문제, 마음껏 풀기 ${locale} ${text}`, async ({ page, context }) => {
    test.setTimeout(240_000);
    await withVoice(page);
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
    await context.addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size })), text);
    const w = (key: Parameters<typeof translate>[1]) => translate(locale, key);
    const small = () => page.setViewportSize({ width: 390, height: 844 });
    const back = async () => {
      await small();
      await page.getByRole('button', { name: w('a11y.goBack') }).click();
    };
    await page.goto('/');
    await startApp(page);
    // 내 방의 작은 단추는 왼쪽 위(그림)를 누른다: 큰 글씨에서는 '이름 듣기'가 단추 가운데까지 온다
    const icon = { position: { x: 12, y: 12 } };
    await page.locator('[data-daily]').click(icon);
    await expect(page.locator('[data-play-board]')).toBeVisible();
    await check(page, '오늘의 문제');
    await back();
    await page.locator('[data-practice-open]').click(icon);
    await page.locator('[data-practice-kind]').first().click();
    await expect(page.locator('[data-play-board]')).toBeVisible();
    await check(page, '마음껏 풀기');
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: w('menu.play'), exact: true }).click();
    await goToRegion(page, new RegExp(`^${w('regions.acornVillage')}`));
    await page.getByRole('button', { name: w(lessonKey('counting1', 'title')) }).first().click();
    await expect(page.locator('[data-play-board]')).toBeVisible();
    // 보상 화면이 나올 때까지 누를 수 있는 것을 누르고, 안내 글이 바뀔 때마다 두 단추를 본다
    const next = page.getByRole('button', { name: w('math.next'), exact: true, disabled: false });
    const finish = page.getByRole('button', { name: w('math.finish'), exact: true, disabled: false });
    const choices = page.getByRole('group', { name: w('math.a11y.choicesLabel') }).locator('button:not([disabled])');
    const things = page.locator('main [data-play-board] button:not([disabled])');
    let said = '';
    for (let press = 0; press < 150 && !(await page.locator('.reward-got').count()); press++) {
      const text = (await page.locator('main [aria-live="polite"]').first().textContent()) ?? '';
      if (text !== said) {
        said = text;
        await check(page, `수업: ${text}`, [[320, 640], [390, 844], [667, 331]]);
        await small();
      }
      const first = [finish, next, choices, things];
      let done = false;
      for (const b of first) {
        const n = await b.count(); // 이미 센 것도 눌리므로 돌아가며 누른다
        if (!done && n > 0) done = await b.nth(press % n).click({ timeout: 1000 }).then(() => true, () => false);
      }
      await page.waitForTimeout(done ? 100 : 400);
    }
    await expect(page.locator('.reward-got')).toBeAttached();
    await check(page, '보상 화면');
  });
}
