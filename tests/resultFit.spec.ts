import { test, expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { mash } from './mash';
import { LESSONS, getLesson, lessonKey } from '../src/data/math/lessons';
import { translate } from '../src/i18n/translate';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';
import type { LessonId } from '../src/types/math';

// 놀이가 끝난 화면(수업 보상, 오늘의 모험 끝, 골고루 바구니, 짧은 확인, 보너스 놀이): 어느 폰에서도 단추가 밀지 않아도 다 보이고,
// 받은 것과 한 것은 가운데에서 따로 밀어 끝까지 볼 수 있다.
// (2026-12-31: 긴 폰에서는 보상 단추가, 모든 폰에서 '오늘은 여기까지'가 화면 아래로 밀려 있었고, 아주 큰 글씨에서는 보너스 그림이 하나도 안 보였다)
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const SIZES = [[320, 640], [375, 553], [360, 740], [390, 664], [390, 844], [667, 331], [750, 340], [844, 390], [820, 1180]] as const;
const WAYS = [
  { name: '', locale: 'ko', text: 'normal' },
  { name: ' (아주 큰 글씨)', locale: 'ko', text: 'xlarge' },
  { name: ' (영어 아주 큰 글씨)', locale: 'en', text: 'xlarge' },
] as const;
const LARGE = { name: ' (조금 큰 글씨)', locale: 'ko', text: 'large' } as const;
type Way = (typeof WAYS)[number] | typeof LARGE;
const words = (way: Way) => (way.locale === 'ko' ? ko : en);

const issues = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const main = document.querySelector('main')!;
    const wrap = main.parentElement!;
    const middle = main.querySelector<HTMLElement>('[data-end-scroll]')!;
    if (wrap.scrollWidth > wrap.clientWidth + 1 || middle.scrollWidth > middle.clientWidth + 1) found.push('가로 넘침');
    if (wrap.scrollHeight > wrap.clientHeight + 1) found.push(`화면 전체가 밀림 ${wrap.scrollHeight - wrap.clientHeight}`);
    for (const b of main.querySelectorAll<HTMLElement>('button')) {
      if (middle.contains(b)) continue;
      const r = b.getBoundingClientRect();
      if (!r.width) continue;
      const name = (b.getAttribute('aria-label') || b.innerText).trim().slice(0, 16);
      if (r.bottom > innerHeight + 1 || r.top < -1 || r.left < -1 || r.right > innerWidth + 1) found.push(`화면 밖 ${name} ${Math.round(r.bottom)}/${innerHeight}`);
      if (r.width < 47.5 || r.height < 47.5) found.push(`작은 단추 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (b.scrollWidth > b.clientWidth + 1) found.push(`글자 잘림 ${name}`);
    }
    // 끝까지 밀면 마지막 것이 다 보인다. 아래에 더 있을 때만 그림자 띠
    middle.scrollTop = 0;
    const more = middle.scrollHeight - middle.clientHeight;
    middle.scrollTop = more;
    const last = middle.lastElementChild!.getBoundingClientRect();
    if (last.bottom > middle.getBoundingClientRect().bottom + 1) found.push(`끝까지 밀어도 안 보임 ${Math.round(last.bottom)}`);
    middle.scrollTop = 0;
    return { found, seen: middle.clientHeight, all: middle.scrollHeight };
  });

// least: 가운데가 다 보이지 않을 때 적어도 보여야 하는 높이
async function fits(page: Page, least = 100) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect(async () => {
      const r = await issues(page);
      expect(r.found, `${width}x${height}`).toEqual([]);
      expect(r.seen, `${width}x${height} 가운데 높이`).toBeGreaterThanOrEqual(Math.min(least, r.all));
      expect(await page.locator('[data-end-more]').count(), `${width}x${height} 그림자 띠 ${r.seen}/${r.all}`).toBe(r.all - r.seen > 8 ? 1 : 0);
    }).toPass({ timeout: 5000 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

// 루루의 말풍선: 밀지 않고 보이는 자리 아래로 내려간 높이와, 스피커 단추에 가린 글 줄 수
// (2026-12-31: 첫 놀이 뒤 320x568 에서 말끝이 56px, 375x553 에서 11px 잘려 있었다. 아주 큰 글씨에서는 다 들어갈 자리가 없어 밀어서 본다)
const bubble = (page: Page) =>
  page.evaluate(() => {
    const middle = document.querySelector<HTMLElement>('[data-end-scroll]')!;
    const p = middle.querySelector<HTMLElement>('p[aria-live="polite"]')!;
    const speaker = document.querySelector('[data-read-aloud]')?.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(p.lastChild!);
    const under = speaker ? [...range.getClientRects()].filter((r) => r.right > speaker.left + 1 && r.left < speaker.right - 1 && r.bottom > speaker.top + 1 && r.top < speaker.bottom - 4).length : 0;
    return { under, hidden: Math.round(p.parentElement!.getBoundingClientRect().bottom - middle.getBoundingClientRect().bottom) };
  });

// 첫 놀이 뒤에는 단추가 가장 많다. 그래도 받은 재료는 밀지 않아도 다 보인다 (2026-12-31: 작은 폰에서는 칭찬 글만 보이고 재료는 하나도 안 보였다).
// 세로로 든 작은 폰의 영어 아주 큰 글씨는 단추 글이 길어 자리가 모자란다: 재료까지 보이고 보너스는 밀어서 본다
async function seesGot(page: Page, way: Way) {
  for (const [width, height] of [[320, 568], [375, 667], [430, 932], ...SIZES] as const) {
    await page.setViewportSize({ width, height });
    const tight = way.locale === 'en' && way.text === 'xlarge' && height > 500 && height < 750;
    await expect(async () => {
      const cut = await page.evaluate((onlyRewards) => {
        const middle = document.querySelector<HTMLElement>('[data-end-scroll]')!;
        middle.scrollTop = 0;
        const box = middle.getBoundingClientRect();
        const chips = [...document.querySelectorAll(`[aria-labelledby="reward-got"] ${onlyRewards ? '.reward-fly ' : ''}[role="img"]`)];
        if (chips.length < (onlyRewards ? 2 : 3)) return ['재료가 없음'];
        return chips.filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1 || c.getBoundingClientRect().top < box.top - 1).map((c) => `${c.getAttribute('aria-label')} ${Math.round(c.getBoundingClientRect().bottom - box.top)}/${Math.round(box.height)}`);
      }, tight);
      expect(cut, `${width}x${height} 안 보이는 재료`).toEqual([]);
      const said = await bubble(page);
      expect(said.under, `${width}x${height} 스피커에 가린 말`).toBe(0);
      // 조금 큰 글씨: 폭이 좁고 긴 폰(320x640, 360x640, 360x740)은 글자가 더 커져서 말끝만 조금 밀어서 본다
      if (way.text === 'normal' || (way.text === 'large' && !(width <= 360 && height >= 640))) expect(said.hidden, `${width}x${height} 잘린 말풍선`).toBeLessThanOrEqual(1);
    }).toPass({ timeout: 5000 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

async function open(page: Page, way: Way, completed: readonly string[], more: { stickers?: string[]; resources?: object; store?: Record<string, unknown> } = {}) {
  const save = makeSave({ completedLessons: [...completed], resources: more.resources });
  await seed(page.context(), { save: { ...save, game: { ...save.game, stickers: more.stickers ?? [] } }, locale: way.locale });
  await page.context().addInitScript(
    ([settings, store]) => {
      if (sessionStorage.getItem('__resultFit')) return;
      sessionStorage.setItem('__resultFit', '1');
      localStorage.setItem('mathTown.settings', JSON.stringify(settings));
      const d = new Date();
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      for (const [k, v] of Object.entries(store)) localStorage.setItem(k, JSON.stringify(v).replaceAll('TODAY', date));
    },
    [{ ...QUIET, textSize: way.text }, more.store ?? {}] as const,
  );
  await page.goto('/');
}
const leave = (way: Way) => [words(way).a11y.goBack, words(way).a11y.readAloud, words(way).math.watchAgain];
async function toReward(page: Page, way: Way) {
  await mash(page, { presses: 3000, ms: 100_000, leave: leave(way), stop: words(way).math.again });
  await expect(page.locator('#reward-got')).toBeAttached();
}
async function playAcorn(page: Page, way: Way, id: LessonId) {
  await startApp(page);
  await page.getByRole('button', { name: words(way).menu.play, exact: true }).click();
  await goToRegion(page, new RegExp(`^${words(way).regions.acornVillage}`));
  await page.getByRole('button', { name: translate(way.locale, lessonKey(id, 'title')) }).first().click();
  await toReward(page, way);
}

for (const way of [...WAYS, LARGE])
  test(`끝난 화면 맞춤: 첫 놀이 보상과 짧은 확인${way.name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, way, []);
    await page.getByRole('button', { name: words(way).menu.start, exact: true }).click();
    await toReward(page, way);
    await fits(page, way.text === 'normal' ? 100 : 60); // 단추가 가장 많은 화면
    await seesGot(page, way);
    await page.getByRole('button', { name: words(way).check.yes, exact: true }).click();
    await fits(page);
  });

for (const way of WAYS) {
  test(`끝난 화면 맞춤: 받은 것이 많은 보상${way.name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, way, ALL.filter((id) => getLesson(id).region === 'acornVillage' && id !== 'addition1'), { stickers: ['apple', 'acorn'], resources: { acorn: 9, apple: 9 } });
    await playAcorn(page, way, 'addition1');
    await fits(page);
  });

  test(`끝난 화면 맞춤: 다시 한 판 보상과 오늘의 모험 끝${way.name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, way, ALL, {
      stickers: ['apple', 'acorn', 'flower', 'ladybug', 'butterfly', 'frog'],
      store: { 'mathTown.dayLog': { date: 'TODAY', lessons: ['counting1', 'addition1', 'subtraction1'], stickers: ['acorn', 'flower'], bonus: ['pie', 'balance', 'quick', 'starLine'], shownAt: 0, restAt: null } },
    });
    await playAcorn(page, way, 'comparing1');
    await fits(page);
    await page.getByRole('button', { name: words(way).math.moreGames, exact: true }).click();
    await expect(page.locator('[data-wrap-stop]')).toBeAttached();
    await fits(page);
  });

  test(`끝난 화면 맞춤: 골고루 바구니${way.name}`, async ({ page }) => {
    test.setTimeout(240_000);
    const ids = ['counting1', 'addition1', 'subtraction1', 'patterns1', 'ordinal1'];
    await open(page, way, ids, { store: { 'mathTown.basket': { date: 'TODAY', ids, at: ids.length - 1 } } }); // 마지막 문제부터
    await startApp(page);
    await page.locator('[data-basket-open]').click();
    await expect(page.locator('[data-play-board]')).toBeVisible();
    await mash(page, { presses: 2000, ms: 90_000, leave: leave(way), stop: words(way).math.finish });
    await page.getByRole('button', { name: words(way).math.finish, exact: true }).click();
    await expect(page.locator('[data-play-board]')).toHaveCount(0);
    await fits(page);
  });

  // 가운데가 가장 긴 놀이들 (모두 같은 틀을 쓴다: src/features/bonus/BonusEnd.tsx)
  for (const game of GAMES.filter((g) => ['sizes', 'coins', 'fillBaskets', 'butterfly'].includes(g.id)))
    test(`끝난 화면 맞춤: 보너스 놀이 ${game.id}${way.name}`, async ({ page, context }) => {
      test.setTimeout(240_000);
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: way.locale });
      await openBonus(page, game, { textSize: way.text }, way.locale);
      const w = words(way);
      await mash(page, { presses: 3000, ms: 110_000, leave: [w.quick.back, w.a11y.goBack, w.a11y.hear, w.a11y.readAloud], stop: w.quick.again });
      await expect(page.locator('[data-bonus-end]')).toBeAttached();
      await fits(page);
    });
}

// 좁고 낮은 폰의 오늘의 문제: 다 푼 뒤 돌아가는 단추 (가운데 놀이판은 따로 민다)
// 문제의 수와 낱말은 날마다 바뀐다. 오늘 하루만 보면 짧은 낱말인 날에는 통과하고 긴 낱말인 날에 깨져서 (2026-12-31 달팽이), 글이 가장 긴 날도 늘 함께 본다
const LONGEST_DAY = '2027-01-24T12:00:00'; // 맞아요! 10마리와 3마리를 더하면 무당벌레 13마리예요.
for (const day of ['', LONGEST_DAY])
for (const text of ['normal', 'large', 'xlarge'] as const)
  test(`끝난 화면 맞춤: 오늘의 문제 (글씨 ${text}${day && ', 글이 가장 긴 날'})`, async ({ page }) => {
    test.setTimeout(240_000);
    if (day) await page.clock.setFixedTime(new Date(day));
    const way = { name: '', locale: 'ko', text } as unknown as Way;
    await open(page, way, ['counting1', 'addition1'], { store: { 'mathTown.dailyPick': { date: 'TODAY', lessonId: 'addition1' } } });
    await startApp(page);
    await page.locator('[data-daily]').click();
    await expect(page.locator('[data-play-board]')).toBeVisible();
    await mash(page, { presses: 2000, ms: 90_000, leave: leave(way), stop: ko.daily.back });
    if (day) await expect(page.getByText('무당벌레 13마리').first()).toBeAttached();
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await expect(async () => {
        const b = (await page.getByRole('button', { name: ko.daily.back }).boundingBox())!;
        expect(b.y + b.height, `${width}x${height}`).toBeLessThanOrEqual(height + 1);
      }).toPass({ timeout: 5000 });
    }
  });
