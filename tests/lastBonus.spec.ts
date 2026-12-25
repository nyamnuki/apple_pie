import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 무지개 호수 '오리 연못 맞추기', 사과 과수원 '사과 똑같이 넣기'
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
type Game = 'evenPonds' | 'fillBaskets';
const AT = {
  evenPonds: { region: /^(Rainbow Lake|무지개 호수)/, mark: '[data-pond-open]', hall: 'rainbowLake' },
  fillBaskets: { region: /^(Apple Orchard|사과 과수원)/, mark: '[data-fill-open]', hall: 'appleOrchard' },
} as const;

async function open(page: Page, context: BrowserContext, game: Game, stage: number | null, locale: 'en' | 'ko', over: object = {}) {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
  await context.addInitScript(
    ([g, s, o]) => {
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, ...(o as object) }));
      if (s !== null && !localStorage.getItem(`mathTown.${g}`)) localStorage.setItem(`mathTown.${g}`, JSON.stringify({ stage: s }));
    },
    [game, stage, over] as const,
  );
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await goToRegion(page, AT[game].region);
  await page.locator(`${AT[game].mark} button`).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText((locale === 'en' ? en : ko)[game].title);
}
const talk = (page: Page) => page.locator('[aria-live="polite"]').first();
const stageOf = (page: Page, game: Game) => page.evaluate((g) => (JSON.parse(localStorage.getItem(`mathTown.${g}`)!) as { stage: number }).stage, game);
const pond = (page: Page, side: 'left' | 'right') => page.locator(`[data-pond="${side}"]`);
const ducks = async (page: Page) => [Number(await pond(page, 'left').getAttribute('data-pond-count')), Number(await pond(page, 'right').getAttribute('data-pond-count'))];

async function solvePonds(page: Page) {
  const [l, r] = await ducks(page);
  for (let i = 0; i < Math.abs(l - r) / 2; i++) await pond(page, l > r ? 'left' : 'right').click();
  await page.locator('[data-pond-check]').click();
}
async function target(page: Page) {
  const [g, s] = (await page.locator('[data-fill-clue]').getAttribute('data-fill-clue'))!.split('x').map(Number);
  return { g, s };
}
async function press(page: Page, part: 'groups' | 'size', times: number) {
  for (let i = 0; i < times; i++) await page.locator(`[data-fill-more="${part}"]`).click();
}
async function solveBaskets(page: Page) {
  const { g, s } = await target(page);
  if (await page.locator('[data-fill-more="groups"]').count()) await press(page, 'groups', g - 1);
  await press(page, 'size', s - 1);
  await page.locator('[data-fill-check]').click();
}
const next = (page: Page) => page.locator('main button').last().click();

test('오리 연못 맞추기: 다섯 판을 끝내면 단계가 오르고 목록에 해 본 놀이로 표시된다', async ({ page, context }) => {
  const problems = collectProblems(page);
  await open(page, context, 'evenPonds', null, 'en');
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>evenPonds');
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-pond-progress="${i}"]`)).toBeVisible();
    await expect(page.locator('[data-pond-check]')).toBeDisabled(); // 옮기기 전
    await solvePonds(page);
    const [l, r] = await ducks(page);
    expect(l).toBe(r);
    await expect(talk(page)).toHaveText(`${en.math.rightPrefix} ${en.evenPonds.same}${i === 1 ? ` ${en.evenPonds.halves}` : ''}`);
    await next(page);
  }
  await expect(page.getByText(en.evenPonds.done)).toBeVisible();
  await expect(page.locator('[data-pond-summary] li')).toHaveCount(5);
  expect(await stageOf(page, 'evenPonds')).toBe(1);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="rainbowLake"]')).toBeVisible();
  await expect(page.locator('[data-pond-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('오리 연못 맞추기: 틀리면 수와 짝이 없는 오리를 보여 주고, 두 번 틀리면 같이 찾는다. 힌트도 같다', async ({ page, context }) => {
  await open(page, context, 'evenPonds', 2, 'ko');
  await expect(page.locator('[data-pond-number]')).toHaveCount(0);
  const [l, r] = await ducks(page);
  await pond(page, l > r ? 'left' : 'right').click(); // 차이가 4 이상이라 하나로는 모자란다
  await page.locator('[data-pond-check]').dblclick(); // 연달아 눌러도 한 번 틀린 것
  await expect(talk(page)).toHaveText(ko.evenPonds.more);
  await expect(page.locator('[data-pond-check]')).toBeDisabled();
  await expect(page.locator('[data-pond-number]')).toHaveCount(2);
  await expect(page.locator('[data-duck="alone"]')).toHaveCount(Math.abs(l - r) - 2);
  await pond(page, l > r ? 'right' : 'left').click(); // 도로 옮겨서 또 틀린다
  await page.locator('[data-pond-check]').click();
  await expect(talk(page)).toHaveText(`${ko.math.foundTogether} ${ko.evenPonds.same} ${ko.evenPonds.halves}`);
  const after = await ducks(page);
  expect(after).toEqual([(l + r) / 2, (l + r) / 2]);
  await next(page);
  const now = await ducks(page);
  await page.getByRole('button', { name: ko.math.a11y.hint }).click();
  await expect(talk(page)).toHaveText(ko.evenPonds.hint);
  await expect(page.locator('[data-duck="alone"]')).toHaveCount(Math.abs(now[0] - now[1]));
});

test('사과 똑같이 넣기: 식대로 만들면 다섯 판 뒤 단계가 오르고 목록에 표시된다', async ({ page, context }) => {
  const problems = collectProblems(page);
  await open(page, context, 'fillBaskets', null, 'en');
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>fillBaskets');
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-fill-progress="${i}"]`)).toBeVisible();
    const { g, s } = await target(page);
    await expect(page.locator('[data-fill-clue]')).toHaveText(Array(g).fill(s).join(' + '));
    await solveBaskets(page);
    await expect(page.locator(`[data-basket="${s}"]`)).toHaveCount(g);
    await expect(page.locator('[data-fill-now]')).toHaveText(`${Array(g).fill(s).join(' + ')} = ${g * s}`);
    await expect(talk(page)).toHaveText(`${en.math.rightPrefix} ${i === 1 ? en.fillBaskets.meaning : en.fillBaskets.same}`);
    await next(page);
  }
  await expect(page.getByText(en.fillBaskets.done)).toBeVisible();
  await expect(page.locator('[data-fill-summary] li')).toHaveCount(5);
  expect(await stageOf(page, 'fillBaskets')).toBe(1);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="appleOrchard"]')).toBeVisible();
  await expect(page.locator('[data-fill-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('사과 똑같이 넣기: 바구니 수와 사과 수 가운데 다시 볼 쪽을 알려 주고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await open(page, context, 'fillBaskets', 1, 'ko');
  const { g, s } = await target(page);
  await page.locator('[data-fill-check]').dblclick(); // 연달아 눌러도 한 번 틀린 것
  await expect(talk(page)).toHaveText(ko.fillBaskets.groups);
  await expect(page.locator('[data-fill-now]')).toHaveText('1 = 1');
  await press(page, 'groups', g - 1);
  await expect(talk(page)).toHaveText(ko.fillBaskets.ask);
  await page.locator('[data-fill-check]').click();
  await expect(talk(page)).toHaveText(`${ko.math.foundTogether} ${ko.fillBaskets.meaning}`);
  await expect(page.locator(`[data-basket="${s}"]`)).toHaveCount(g);
});

test('사과 똑같이 넣기 마지막 단계: 바구니 수는 정해져 있고 한 바구니의 사과 수만 찾는다', async ({ page, context }) => {
  await open(page, context, 'fillBaskets', 2, 'ko');
  const { g, s } = await target(page);
  await expect(page.locator('[data-fill-clue]')).toHaveText(`사과 ${g * s}개를 바구니 ${g}개에`);
  await expect(page.locator('[data-fill-more="groups"]')).toHaveCount(0);
  await expect(page.locator('[data-basket="1"]')).toHaveCount(g);
  await page.locator('[data-fill-check]').click();
  await expect(talk(page)).toHaveText(ko.fillBaskets.size);
  await press(page, 'size', s - 1);
  await page.locator('[data-fill-check]').click();
  await expect(page.locator('[data-fill-board="found"]')).toBeVisible();
});

// 화면 맞춤: 단추와 그림이 모두 화면 안에. 접근성(axe)도 함께
for (const game of ['evenPonds', 'fillBaskets'] as const)
  for (const [width, height, stage, locale, big] of [
    [320, 640, 1, 'ko', false],
    [360, 640, 2, 'en', true],
    [412, 839, 1, 'ko', false],
    [740, 360, 1, 'ko', false],
  ] as const)
    test(`화면 맞춤: ${game} ${width}×${height} 단계 ${stage} ${locale}${big ? ' 큰 글씨' : ''}`, async ({ page, context }, info) => {
      await page.setViewportSize({ width, height });
      await open(page, context, game, stage, locale, { textSize: big ? 'large' : 'normal' });
      const board = game === 'evenPonds' ? '[data-pond-board]' : '[data-fill-board]';
      const check = () =>
        page.evaluate((sel) => {
          const found: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
          const box = document.querySelector(sel)!.getBoundingClientRect();
          if (box.height < 70) found.push(`놀이판이 너무 낮음 ${Math.round(box.height)}`);
          for (const el of document.querySelectorAll<HTMLElement>('main button, [data-fill-clue], [data-fill-now], [data-pond-number]')) {
            const r = el.getBoundingClientRect();
            const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 16);
            if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1 || r.left < -1) found.push(`화면 밖 ${name} ${Math.round(r.bottom)}/${innerHeight}`);
            if (el.tagName === 'BUTTON' && (r.width < 47.5 || r.height < 47.5)) found.push(`작은 단추 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
            if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
          }
          return found;
        }, board);
      for (let i = 1; i <= 5; i++) {
        expect(await check(), `${i}판 처음`).toEqual([]);
        if (i === 1) {
          const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((x) => x.target.join(' ')).join(' | ')}`)).toEqual([]);
        }
        if (i === 2) {
          await page.getByRole('button', { name: (locale === 'en' ? en : ko).math.a11y.hint }).click();
          expect(await check(), '힌트 뒤').toEqual([]);
        }
        await (game === 'evenPonds' ? solvePonds(page) : solveBaskets(page));
        expect(await check(), `${i}판 끝`).toEqual([]);
        if (i === 2) await page.screenshot({ path: info.outputPath(`${game}-${width}.png`) });
        await next(page);
      }
      await expect(page.locator(game === 'evenPonds' ? '[data-pond-summary]' : '[data-fill-summary]')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
