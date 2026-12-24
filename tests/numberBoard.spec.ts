import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 숫자판 빈칸 (수 배열표): 바람 언덕 놀이 목록 아래 보너스 놀이
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1'];

const settings = (context: import('@playwright/test').BrowserContext, over: object = {}, stage?: number) =>
  context.addInitScript(
    ([o, s]) => {
      if (!localStorage.getItem('mathTown.settings')) localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, ...(o as object) }));
      if (s !== null && !localStorage.getItem('mathTown.numberBoard')) localStorage.setItem('mathTown.numberBoard', JSON.stringify({ stage: s }));
    },
    [over, stage ?? null] as const,
  );

async function openBoard(page: Page, locale: 'en' | 'ko' = 'en') {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await goToRegion(page, /^(Windy Hill|바람 언덕)/);
  await page.locator('[data-board-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText((locale === 'en' ? en : ko).numberBoard.title);
}

// 보이는 칸 하나에서 빈칸의 수를 셈한다 (옆은 하나, 아래는 열)
const solve = (page: Page) =>
  page.locator('[data-board-cell]').evaluateAll((els) => {
    const blank = els.findIndex((e) => e.hasAttribute('data-board-blank'));
    const i = els.findIndex((e) => e.getAttribute('data-board-cell'));
    return Number(els[i].getAttribute('data-board-cell')) + (Math.floor(blank / 5) - Math.floor(i / 5)) * 10 + (blank % 5) - (i % 5);
  });
const choice = (page: Page, n: number) => page.locator(`[data-board-choice="${n}"]`);
const talk = (page: Page) => page.locator('[aria-live="polite"]').first();

test('다섯 빈칸을 모두 채우면 끝나고, 단계만 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await settings(context);
  const problems = collectProblems(page);
  await openBoard(page);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers, g.dailyDone]);
  };
  const before = await progress();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>numberBoard');
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-board-progress="${i}"]`)).toBeVisible();
    const n = await solve(page);
    await choice(page, n).click();
    await expect(page.locator('[data-board-blank]')).toHaveText(String(n));
    await expect(talk(page)).toHaveText(`${en.math.rightPrefix} ${i === 1 ? en.numberBoard.rule : en.numberBoard.filled}`);
    await page.getByRole('button', { name: i === 5 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.getByText(en.numberBoard.done)).toBeVisible();
  await expect(page.locator('[data-board-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.numberBoard')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="windyHill"]')).toBeVisible();
  await expect(page.locator('[data-board-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('틀리면 옆과 위아래 수를 짚어 주고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await settings(context, {}, 2); // 둘레 몇 칸만 보이는 단계
  await openBoard(page);
  await expect(page.locator('[data-board-cell]:not([data-board-cell=""])')).toHaveCount(5);
  const n = await solve(page);
  const wrong = (await page.locator('[data-board-choice]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-board-choice'))))).filter((x) => x !== n);
  await choice(page, wrong[0]).click();
  await expect(talk(page)).toHaveText(en.numberBoard.hint);
  expect(await page.locator('[data-board-lit]').count()).toBeGreaterThanOrEqual(2);
  await expect(choice(page, wrong[0])).toBeDisabled();
  await choice(page, wrong[1]).click();
  await expect(talk(page)).toHaveText(`${en.math.foundTogether} ${en.numberBoard.rule}`);
  await expect(page.locator('[data-board-blank]')).toHaveText(String(n));
});

test('휴대폰 뒤로 가기는 놀이 목록으로', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await settings(context);
  await openBoard(page, 'ko');
  await page.goBack();
  await expect(page.locator('[data-hall="windyHill"]')).toBeVisible();
  await expect(page.locator('[data-board-open] [data-bonus-new]')).toBeVisible();
});

// 화면 맞춤: 칸·보기가 모두 화면 안에. 접근성(axe)도 함께
for (const [width, height, stage, locale, big] of [
  [320, 640, 3, 'ko', false],
  [360, 640, 1, 'en', true],
  [412, 839, 3, 'ko', false],
  [740, 360, 3, 'ko', false],
] as const)
  test(`화면 맞춤: 숫자판 빈칸 ${width}×${height} 단계 ${stage} ${locale}${big ? ' 큰 글씨' : ''}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
    await settings(context, { textSize: big ? 'large' : 'normal', mathLevel: 'hard' }, stage);
    await openBoard(page, locale);
    const check = () =>
      page.evaluate(() => {
        const found: string[] = [];
        const field = document.querySelector('[data-board-grid]')!.parentElement!.getBoundingClientRect();
        for (const el of document.querySelectorAll<HTMLElement>('[data-board-grid] > span')) {
          const r = el.getBoundingClientRect();
          if (r.left < field.left || r.right > field.right || r.top < field.top - 1 || r.bottom > field.bottom + 1) found.push(`칸이 판 밖 ${el.innerText}`);
          if (el.offsetHeight < 30) found.push(`낮은 칸 ${el.offsetHeight}`); // 톡 커지는 효과 도중에도 원래 높이로
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) found.push(`칸 글자 잘림 ${el.innerText}`);
        }
        for (const el of document.querySelectorAll<HTMLElement>('[data-board-choice]')) {
          const r = el.getBoundingClientRect();
          if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1) found.push('보기가 화면 밖');
          if (r.width < 47.5 || r.height < 47.5) found.push('작은 보기');
          if (el.scrollWidth > el.clientWidth + 1) found.push('보기 글자 잘림');
        }
        return found;
      });
    for (let i = 1; i <= 5; i++) {
      const n = await solve(page);
      expect(await check(), `${i}판 처음`).toEqual([]);
      if (i === 1) {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((x) => x.target.join(' ')).join(' | ')}`)).toEqual([]);
      }
      await choice(page, n).click();
      expect(await check(), `${i}판 끝`).toEqual([]);
      await page.locator('main button').last().click();
    }
  });
