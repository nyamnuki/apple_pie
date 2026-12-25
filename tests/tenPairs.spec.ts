import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 짝 찾아 10 만들기: 햇살 들판 놀이 목록 아래 보너스 놀이
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1'];

const quiet = (context: import('@playwright/test').BrowserContext, stage?: number) =>
  context.addInitScript((s) => {
    if (!localStorage.getItem('mathTown.settings')) localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0 }));
    if (s !== undefined && !localStorage.getItem('mathTown.tenPairs')) localStorage.setItem('mathTown.tenPairs', JSON.stringify({ stage: s }));
  }, stage);

async function openPairs(page: Page, locale: 'en' | 'ko' = 'en') {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await goToRegion(page, /^(Sunny Meadow|햇살 들판)/);
  await page.locator('[data-ten-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText((locale === 'en' ? en : ko).tenPairs.title);
}

const cards = (page: Page) => page.locator('[data-ten-card]:enabled');
const numbers = (page: Page) => cards(page).evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-ten-card'))));
const card = (page: Page, n: number) => page.locator(`[data-ten-card="${n}"]:enabled`);

// 남은 카드의 첫 짝을 찾는다 (5와 5는 서로 다른 두 장)
async function matchOne(page: Page) {
  const [a] = await numbers(page);
  await card(page, a).first().click();
  await card(page, 10 - a).last().click();
  await expect(page.locator('[data-ten-equation]')).toHaveText(`${a} + ${10 - a} = 10`);
  await expect(page.locator('[data-ten-box] [data-ten-dot="empty"]')).toHaveCount(0);
}

test('세 판의 짝을 모두 찾으면 끝나고, 단계만 기억되며 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await quiet(context);
  const problems = collectProblems(page);
  await openPairs(page);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.stickers, g.dailyDone]);
  };
  const before = await progress();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>tenPairs');
  for (let i = 1; i <= 3; i++) {
    await expect(page.locator(`[data-ten-progress="${i}"]`)).toBeVisible();
    while (await cards(page).count()) await matchOne(page);
    await page.getByRole('button', { name: i === 3 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.getByText(en.tenPairs.done)).toBeVisible();
  await expect(page.getByText(en.tenPairs.moreNext)).toBeVisible();
  await expect(page.locator('[data-ten-summary] li')).toHaveCount(5);
  await page.screenshot({ path: info.outputPath('ten-end.png') });
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.tenPairs')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="sunnyMeadow"]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('틀리면 두 수를 상자에 담아 알려 주고, 두 번 틀리면 짝 카드에 별이 붙는다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await quiet(context, 1); // 첫 판이 세 짝 (틀릴 카드가 넉넉하다)
  await openPairs(page);
  const ns = await numbers(page);
  const a = Math.max(...ns);
  await card(page, a).first().click();
  await expect(page.locator('[data-ten-equation]')).toHaveText(`${a} + ? = 10`);
  await expect(page.locator('[data-ten-dot="empty"]')).toHaveCount(10 - a); // 빈칸 수가 곧 찾을 수
  // 한 번 더 누르면 내려놓는다
  await card(page, a).first().click();
  await expect(page.locator('[data-ten-equation]')).toHaveText('? + ? = 10');
  await card(page, a).first().click();
  const wrong = ns.filter((n) => n !== a && n !== 10 - a).slice(0, 2);
  for (const b of wrong) {
    await card(page, b).first().click();
    await expect(page.locator('[data-ten-equation]')).toHaveText(`${a} + ${b} = ${a + b}`);
    await expect(page.getByText(a + b < 10 ? en.tenPairs.few : en.tenPairs.many)).toBeVisible();
    await expect(page.locator('[data-ten-box] [data-ten-dot="over"]')).toHaveCount(Math.max(0, a + b - 10));
  }
  await expect(page.locator('[data-ten-star]')).toHaveAttribute('data-ten-card', String(10 - a));
  await page.screenshot({ path: info.outputPath('ten-star.png') });
  await page.locator('[data-ten-star]').click();
  await expect(page.locator('[data-ten-equation]')).toHaveText(`${a} + ${10 - a} = 10`);
  await expect(page.locator('[data-ten-star]')).toHaveCount(0);
});

test('셋째 단계는 상자를 가리고 묻고, 틀리면 상자가 보인다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await quiet(context, 2);
  await openPairs(page);
  const ns = await numbers(page);
  const a = ns[0];
  await card(page, a).first().click();
  await expect(page.locator('[data-ten-box="covered"]')).toBeVisible();
  await card(page, ns.find((n) => n !== a && n !== 10 - a)!).first().click();
  await expect(page.locator('[data-ten-box="covered"]')).toHaveCount(0);
});

test('마지막 단계는 점 하나가 10: 몇십끼리 더해 100을 만든다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await quiet(context, 3);
  await openPairs(page);
  await expect(page.getByText(en.tenPairs.intro100)).toBeVisible();
  const ns = await numbers(page); // 점의 수 (1~9)
  const a = Math.max(...ns);
  await expect(card(page, a).first()).toHaveText(String(a * 10));
  await card(page, a).first().click();
  await expect(page.locator('[data-ten-equation]')).toHaveText(`${a * 10} + ? = 100`);
  await expect(page.locator('[data-ten-dot="empty"]')).toHaveCount(10 - a);
  const wrong = ns.find((n) => n !== a && n !== 10 - a && n + a > 10)!;
  if (wrong) {
    await card(page, wrong).first().click();
    await expect(page.getByText(en.tenPairs.many100)).toBeVisible();
  }
  await page.screenshot({ path: info.outputPath('ten-hundred.png') });
  await card(page, 10 - a).last().click();
  await expect(page.locator('[data-ten-equation]')).toHaveText(`${a * 10} + ${(10 - a) * 10} = 100`);
});

test('햇살 들판에만 있고, 휴대폰 뒤로 가기는 놀이 목록으로', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await quiet(context);
  await openPairs(page, 'ko');
  await page.goBack();
  await expect(page.locator('[data-hall="sunnyMeadow"]')).toBeVisible();
  await page.locator('[data-ten-open]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('ten-menu-ko.png') });
  await expect(page.locator('[data-quick-open]')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('[data-world]')).toBeVisible();
  await goToRegion(page, /^도토리 마을/);
  await expect(page.locator('[data-ten-open]')).toHaveCount(0);
  await expect(page.locator('[data-quick-open]')).toBeVisible();
});

// 화면 맞춤: 카드가 모두 화면 안에 온전히 보이고 48px 보다 크며, 글자가 잘리지 않는다. 접근성(axe)도 함께
for (const [width, height, stage, locale, big] of [
  [320, 640, 0, 'ko', false],
  [360, 640, 2, 'ko', false],
  [360, 640, 2, 'en', true],
  [412, 839, 0, 'ko', false],
  [740, 360, 2, 'ko', false],
  [740, 360, 0, 'en', false],
] as const)
  test(`화면 맞춤: 짝 찾아 10 만들기 ${width}×${height} 단계 ${stage} ${locale}${big ? ' 큰 글씨' : ''}`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
    await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, textSize })), big ? 'large' : 'normal');
    await quiet(context, stage);
    await openPairs(page, locale);
    for (let board = 1; board <= 3; board++) {
      const a = Math.max(...(await numbers(page)));
      await card(page, a).first().click();
      const issues = await page.evaluate(() => {
        const found: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('[data-ten-card]')) {
          const r = el.getBoundingClientRect();
          if (r.top < 0 || r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) found.push(`화면 밖 ${el.dataset.tenCard} ${Math.round(r.bottom)}/${innerHeight}`);
          if (r.width < 47.5 || r.height < 47.5) found.push(`작은 카드 ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${el.dataset.tenCard}`);
        }
        const box = document.querySelector('[data-ten-box] svg')!.getBoundingClientRect();
        if (box.height < 40) found.push(`작은 상자 ${Math.round(box.height)}`);
        const eq = document.querySelector('[data-ten-equation]')!.getBoundingClientRect();
        const field = document.querySelector('[data-ten-equation]')!.parentElement!.getBoundingClientRect();
        if (eq.bottom > field.bottom + 1) found.push('식이 판 밖으로');
        return found;
      });
      await page.screenshot({ path: info.outputPath(`ten-board${board}.png`) });
      expect(issues, `${board}판`).toEqual([]);
      if (board === 1) {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
      }
      await card(page, a).first().click(); // 내려놓고
      while (await cards(page).count()) await matchOne(page);
      await page.locator('main button').last().click();
    }
  });
