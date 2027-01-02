import { test, expect, type Page } from '@playwright/test';
import { answersFor, goToRegion, makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';
import { lessonForPlay } from '../src/features/math/variation';
import type { LessonId } from '../src/types/math';

// 작은 폰과 아주 큰 글씨: 가려지거나 잘려서 읽거나 누를 수 없던 곳 (자체 점검, 2027-01-02)
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const t = (key: string) => translate('ko', key);
const game = (id: string) => GAMES.find((g) => g.id === id)!;

async function open(page: Page, id: LessonId, settings: object = {}) {
  await seed(page.context(), { save: makeSave({ completedLessons: ALL.filter((x) => x !== id) }), locale: 'ko' });
  await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { ...QUIET, ...settings });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: t('menu.play'), exact: true }).click();
  await goToRegion(page, new RegExp(`^${t(getRegion(LESSONS.find((l) => l.id === id)!.region).nameKey)}`));
  await page.getByRole('button', { name: t(lessonKey(id, 'title')) }).first().click();
}
const next = (page: Page) => page.getByRole('button', { name: t('math.next'), exact: true });
async function solve(page: Page, id: LessonId) {
  await next(page).click();
  const items = page.locator('[data-play-board] button:not([disabled])');
  for (let i = 0; i < 60 && !(await next(page).isEnabled()); i++) {
    const n = await items.count();
    if (n) await items.nth(i % n).click({ timeout: 3000 }).catch(() => {});
    else await page.waitForTimeout(150);
  }
  await next(page).click();
  const choices = page.getByRole('group', { name: '답 고르기' }).getByRole('button');
  await choices.first().click();
  await expect(next(page)).toBeEnabled({ timeout: 40_000 });
  await next(page).click();
  await next(page).click();
  const { lesson, apply } = answersFor(id);
  await choices.nth(lesson.applyChoices.findIndex((c) => String(c) === apply)).click();
}

for (const locale of ['ko', 'en'] as const)
  for (const stage of [0, 3])
    test(`옆으로 돌린 작은 폰: 시계 맞추기의 시계가 크게 보인다 (${locale}, 단계 ${stage})`, async ({ page }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale });
      await openBonus(page, { ...game('setClock'), stage }, {}, locale);
      for (let i = 0; i < 3; i++) {
        const box = (await page.locator('[data-clock-now]').boundingBox())!;
        expect(Math.min(box.width, box.height), `${i + 1}번째 문제`).toBeGreaterThan(120);
        // 두 번 틀리면 같이 찾고 다음 문제로
        for (let k = 0; k < 2; k++) {
          await page.locator('[data-clock-turn="hour+"]').click();
          const check = page.locator('[data-clock-check]');
          if (await check.count()) await check.click();
          if ((await page.locator('[data-clock-state]').getAttribute('data-clock-state')) !== 'open') break;
        }
        await page.getByRole('button', { name: translate(locale, 'math.next'), exact: true }).click();
      }
    });

for (const [width, height] of [[390, 844], [375, 667]] as const)
  for (const id of ['numberLine1', 'evenOdd1', 'counting1'] as const)
    test(`아주 큰 글씨: 안내가 중간에서 잘리지 않는다 ${id} ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, id, { textSize: 'xlarge' });
      const cut = () =>
        page.locator('main p[aria-live="polite"]').first().evaluate((p) => {
          const range = document.createRange();
          range.selectNodeContents(p);
          return Math.round(range.getBoundingClientRect().bottom - p.getBoundingClientRect().bottom);
        });
      await expect.poll(cut).toBeLessThanOrEqual(1);
      await next(page).click();
      await expect.poll(cut).toBeLessThanOrEqual(1);
    });

for (const locale of ['ko', 'en'] as const)
  test(`가장 작은 폰의 내 방: 말풍선이 '루루의 질문'과 사진 단추를 가리지 않는다 (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await seed(page.context(), { save: makeSave({ completedLessons: ALL, furniture: { leafBed: 1, petalRug: 1, flowerPot: 1 }, placed: [] }), locale });
    await page.goto('/');
    await startApp(page);
    await expect(page.locator('[data-room-tip]')).toBeVisible();
    for (const name of ['room.quiz.button', 'room.photo']) {
      const button = page.getByRole('button', { name: translate(locale, name), exact: true });
      if (!(await button.count())) continue;
      const reach = await button.evaluate((b) => {
        const r = b.getBoundingClientRect();
        const spots = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.8], [0.2, 0.8], [0.8, 0.2]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y));
        return spots.every((e) => e && b.contains(e));
      });
      expect(reach, name).toBe(true);
    }
  });

for (const [width, height] of [[375, 812], [390, 844], [430, 932]] as const)
  test(`보상 화면: 오늘 배운 것이 밀지 않아도 보인다 ${width}×${height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    await open(page, 'addition1');
    await solve(page, 'addition1');
    await page.getByRole('button', { name: t('math.finish'), exact: true }).click();
    const learned = page.locator('[data-reward-learned]');
    await expect(learned).toBeVisible();
    const over = await learned.evaluate((el) => {
      const buttons = document.querySelector('.end-buttons')!.getBoundingClientRect();
      return Math.round(el.getBoundingClientRect().bottom - buttons.top);
    });
    expect(over).toBeLessThanOrEqual(0);
  });

for (const [width, height] of [[360, 740], [375, 667], [390, 844], [667, 375]] as const)
  test(`구슬 목걸이: 맞힌 뒤의 '되돌리기'가 손가락 크기다 ${width}×${height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    await open(page, 'chain1');
    await solve(page, 'chain1');
    const undo = page.locator('[data-demo-undo]');
    await expect.poll(async () => Math.round((await undo.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
  });

for (const id of ['coins', 'fillBaskets', 'evenPonds', 'starLine', 'setClock'])
  test(`가장 작은 영어 가로 화면: 제목과 힌트가 겹치지 않고 아래 단추가 다 보인다 ${id}`, async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'en' });
    await openBonus(page, { ...game(id), stage: id === 'fillBaskets' ? 1 : 0 }, {}, 'en');
    await expect(page.locator('[data-hint-button]')).toBeVisible();
    const seen = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('h1')!);
      const title = range.getBoundingClientRect();
      const hint = document.querySelector('[data-hint-button]')!.getBoundingClientRect();
      const low = [...document.querySelectorAll('main button')].filter((b) => b.getBoundingClientRect().width).map((b) => Math.round(b.getBoundingClientRect().bottom));
      return { over: hint.left < title.right && hint.right > title.left ? Math.round(title.bottom - hint.top) : 0, low: Math.max(...low), right: Math.max(...[...document.querySelectorAll('main button')].map((b) => Math.round(b.getBoundingClientRect().right))) };
    });
    expect(seen.over).toBeLessThanOrEqual(3); // 글자 둘레의 빈칸만큼
    expect(seen.low).toBeLessThanOrEqual(322);
    expect(seen.right).toBeLessThanOrEqual(568);
  });

test('설정: 언어 이름이 낱말 가운데에서 끊기지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.context().addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ textSize: 'xlarge', voice: false, music: false, sound: false })));
  await seed(page.context(), { locale: 'en' });
  await page.goto('/');
  await page.getByRole('button', { name: translate('en', 'a11y.openSettings'), exact: true }).click();
  const name = page.getByRole('radio', { name: /English/ }).getByText('English', { exact: true });
  const lines = await name.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  });
  expect(lines).toBe(1);
});
test.afterEach(async ({ page }, info) => { const v = page.viewportSize()!; const n = info.title.replace(/[^가-힣a-zA-Z0-9]+/g, '').slice(0, 60); console.log(`[[SNAP ${n}__${v.width}x${v.height} ${(await page.screenshot({ type: 'jpeg', quality: 62, scale: 'css' })).toString('base64')}]]`); });
const big = (id: string) => { const l = LESSONS.find((x) => x.id === id)!; let best = 1, top = -1; for (let p = 1; p <= 40; p++) { const a = lessonForPlay(l, p, 'hard', 3).predict as unknown as Record<string, number>; const n = (a.total ?? 0) + (a.start ?? 0) + (a.add ?? 0); if (n > top) [best, top] = [p, n]; } return best; };
for (const id of ['counting1', 'subtraction1', 'addition1'] as const)
  for (const [width, height] of [[390, 844], [375, 667], [320, 568]] as const)
    test(`큰판 ${id} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => { Math.random = () => 0.97; });
      const s = makeSave({ completedLessons: ALL, lessonStats: { [id]: { plays: big(id), firstTry: 6, hints: 0, lastPlayed: '2026-12-28T09:00:00Z', boost: 3 } } } as never);
      await seed(page.context(), { save: s, locale: 'ko' });
      await page.context().addInitScript((q) => localStorage.setItem('mathTown.settings', JSON.stringify(q)), { ...QUIET, mathLevel: 'hard' });
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: t('menu.play'), exact: true }).click();
      await goToRegion(page, new RegExp(`^${t(getRegion(LESSONS.find((l) => l.id === id)!.region).nameKey)}`));
      await page.getByRole('button', { name: t(lessonKey(id, 'title')) }).first().click();
      await page.waitForTimeout(900);
      const w = await page.locator('[data-play-board] img').evaluateAll((l) => { const b = l.map((x) => x.getBoundingClientRect()).filter((r) => r.width > 8); const o: number[] = []; for (let k = 1; k < b.length; k++) if (Math.abs(b[k].top - b[k - 1].top) < 2) o.push(Math.round(b[k].left - b[k - 1].left)); return o; });
      console.log(`[큰판] ${id} ${width}x${height} n=${w.length} min=${Math.min(...w)}`);
    });
