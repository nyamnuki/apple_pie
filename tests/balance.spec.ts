import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 저울 맞추기 (= 는 양쪽이 같다): 수정 동굴 놀이 목록 아래 보너스 놀이
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1'];

const settings = (context: import('@playwright/test').BrowserContext, over: object = {}, stage?: number) =>
  context.addInitScript(
    ([o, s]) => {
      if (!localStorage.getItem('mathTown.settings')) localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, ...(o as object) }));
      if (s !== null && !localStorage.getItem('mathTown.balance')) localStorage.setItem('mathTown.balance', JSON.stringify({ stage: s }));
    },
    [over, stage ?? null] as const,
  );

async function openBalance(page: Page, locale: 'en' | 'ko' = 'en') {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await goToRegion(page, /^(Crystal Cave|수정 동굴)/);
  await page.locator('[data-balance-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText((locale === 'en' ? en : ko).balance.title);
}

// 화면의 식 '3 + 4 = 5 + ?' 에서 정답 구하기
async function solve(page: Page) {
  const text = (await page.locator('[data-balance-equation]').textContent())!;
  const [l, r] = text.split('=');
  const total = l.split('+').reduce((n, x) => n + Number(x), 0);
  return { text, total, answer: total - Number(r.split('+')[0]) };
}
const choice = (page: Page, n: number) => page.locator(`[data-balance-choice="${n}"]`);
const state = (page: Page) => page.locator('[data-balance-state]');
const talk = (page: Page) => page.locator('[aria-live="polite"]').first();

test('다섯 저울을 모두 맞추면 끝나고, 단계만 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await settings(context);
  const problems = collectProblems(page);
  await openBalance(page);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers, g.dailyDone]);
  };
  const before = await progress();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>balance');
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-balance-progress="${i}"]`)).toBeVisible();
    await expect(state(page)).toHaveAttribute('data-balance-state', 'left'); // 빈 곳이 있어 왼쪽이 무겁다
    const { text, answer } = await solve(page);
    await choice(page, answer).click();
    await expect(state(page)).toHaveAttribute('data-balance-state', 'even');
    await expect(page.locator('[data-balance-equation]')).toHaveText(text.replace('?', String(answer)));
    await expect(talk(page)).toHaveText(`${en.math.rightPrefix} ${en.balance.same}${i === 1 ? ` ${en.balance.meaning}` : ''}`);
    await page.getByRole('button', { name: i === 5 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.getByText(en.balance.done)).toBeVisible();
  await expect(page.locator('[data-balance-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.balance')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="crystalCave"]')).toBeVisible();
  await expect(page.locator('[data-balance-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('틀린 수를 올리면 저울이 기울어 알려 주고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await settings(context, {}, 1);
  await openBalance(page);
  const { total, answer } = await solve(page);
  // 왼쪽의 합을 그대로 올린 실수: 오른쪽이 무겁다
  await choice(page, total).click();
  await expect(state(page)).toHaveAttribute('data-balance-state', 'right');
  await expect(talk(page)).toHaveText(en.balance.heavy);
  await expect(choice(page, total)).toBeDisabled();
  const ns = await page.locator('[data-balance-choice]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-balance-choice'))));
  await choice(page, ns.find((n) => n !== answer && n !== total)!).click();
  await expect(talk(page)).toHaveText(`${en.math.foundTogether} ${en.balance.same} ${en.balance.meaning}`);
  await expect(state(page)).toHaveAttribute('data-balance-state', 'even');
  await expect(state(page)).toHaveAttribute('data-balance-placed', String(answer));
});

test('휴대폰 뒤로 가기는 놀이 목록으로', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await settings(context);
  await openBalance(page, 'ko');
  await page.goBack();
  await expect(page.locator('[data-hall="crystalCave"]')).toBeVisible();
  await expect(page.locator('[data-balance-open] [data-bonus-new]')).toBeVisible();
});

// 화면 맞춤: 저울·식·보기가 모두 화면 안에. 접근성(axe)도 함께
for (const [width, height, stage, locale, big] of [
  [320, 640, 2, 'ko', false],
  [360, 640, 1, 'en', true],
  [412, 839, 2, 'ko', false],
  [740, 360, 2, 'ko', false],
  [320, 640, 3, 'ko', false], // 세 수의 더하기
  [360, 640, 3, 'en', true],
] as const)
  test(`화면 맞춤: 저울 맞추기 ${width}×${height} 단계 ${stage} ${locale}${big ? ' 큰 글씨' : ''}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
    await settings(context, { textSize: big ? 'large' : 'normal', reduceMotion: true }, stage);
    await openBalance(page, locale);
    const check = () =>
      page.evaluate(() => {
        const found: string[] = [];
        const field = document.querySelector('[data-balance-equation]')!.parentElement!.getBoundingClientRect();
        const svg = document.querySelector('[data-balance-state] svg')!.getBoundingClientRect();
        if (svg.height < 90) found.push(`작은 저울 ${Math.round(svg.height)}`);
        for (const el of document.querySelectorAll('[data-balance-block], [data-balance-equation]')) {
          const r = el.getBoundingClientRect();
          if (r.left < field.left - 1 || r.right > field.right + 1 || r.top < field.top - 1 || r.bottom > field.bottom + 1) found.push(`판 밖 ${el.getAttribute('data-balance-block') ?? '식'}`);
        }
        for (const el of document.querySelectorAll<HTMLElement>('[data-balance-choice]')) {
          const r = el.getBoundingClientRect();
          if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1) found.push('보기가 화면 밖');
          if (r.width < 47.5 || r.height < 47.5) found.push('작은 보기');
          if (el.scrollWidth > el.clientWidth + 1) found.push('보기 글자 잘림');
        }
        return found;
      });
    for (let i = 1; i <= 5; i++) {
      const { answer, total } = await solve(page);
      expect(await check(), `${i}판 처음`).toEqual([]);
      if (i === 1) {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((x) => x.target.join(' ')).join(' | ')}`)).toEqual([]);
        await choice(page, total).click(); // 가장 크게 기운 모습
        expect(await check(), '기운 저울').toEqual([]);
      }
      await choice(page, answer).click();
      expect(await check(), `${i}판 끝`).toEqual([]);
      await page.locator('main button').last().click();
    }
  });
