import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems, expectTried } from './helpers';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';
import { TALES, answerOf, exprId, rightExpr, type StoryRound, type TaleId } from '../src/features/story/story';

// 이야기 셈: 바람 언덕 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.story', JSON.stringify({ stage: s }));
  }, stage);

async function openStory(page: Page, locale: 'en' | 'ko' = 'en') {
  const text = locale === 'ko' ? ko : en;
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: text.menu.play, exact: true }).click();
  await goToRegion(page, new RegExp(`^${text.regions.windyHill}`));
  await page.locator('[data-story-open]').getByRole('button', { name: new RegExp(text.story.title) }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(text.story.title);
}
const board = (page: Page) => page.locator('[data-story-board]');
const round = async (page: Page) => {
  const [tale, a, b] = (await board(page).getAttribute('data-story-board'))!.split(':');
  return { tale: tale as TaleId, a: Number(a), b: Number(b) } as StoryRound;
};
const pickExpr = (page: Page, id: string) => page.locator(`[data-story-choice="${id}"]`).click();
const pickAnswer = (page: Page, n: number) => page.locator(`[data-story-answer="${n}"]`).click();

test('이야기 다섯 개의 식과 답을 고르면 끝나고, 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openStory(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>story');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-story-progress]')).toHaveAttribute('data-story-progress', String(i + 1));
    const r = await round(page);
    await expect(page.locator('[data-story-text]')).toHaveText(en.story.tales[r.tale].replace('{a}', String(r.a)).replace('{b}', String(r.b)));
    await expect(page.locator('[data-story-picture]')).toBeVisible(); // 첫 단계는 늘 그림과 함께
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    await pickExpr(page, exprId(rightExpr(r)));
    await expect(board(page)).toHaveAttribute('data-story-state', 'answer');
    await pickAnswer(page, answerOf(r));
    await expect(board(page)).toHaveAttribute('data-story-state', 'found');
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-story-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.story')))!)).toEqual({ stage: 1 });
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"story":{"first":5,"of":5}}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-story-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('틀리면 그림과 어떤 이야기인지 알려 주고, 두 번 틀리면 같이 고른다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openStory(page);
  const r = await round(page);
  await expect(page.locator('[data-story-picture]')).toHaveCount(0); // 어려운 단계에서는 물건과 수만
  await expect(page.locator('[data-story-facts]')).toBeVisible();
  const right = exprId(rightExpr(r));
  const wrongs = (await page.locator('[data-story-choice]').evaluateAll((els) => els.map((e) => e.getAttribute('data-story-choice')!))).filter((id) => id !== right);
  await pickExpr(page, wrongs[0]);
  await expect(page.locator('[data-story-picture]')).toBeVisible();
  const kind = TALES[r.tale].kind;
  const about = kind === 'add' || kind === 'both' ? en.story.isPlus : kind === 'away' ? en.story.isMinus : en.story.isGap;
  await expect(page.getByText(about)).toBeVisible();
  await expectTried(page.locator(`[data-story-choice="${wrongs[0]}"]`));
  await expect(page.locator(`[data-story-choice="${wrongs[0]}"]`)).toHaveCSS('text-decoration-line', 'none'); // 빼기 기호를 가리지 않게
  await pickExpr(page, wrongs[1]);
  await expect(page.locator('[data-story-expr]')).toHaveAttribute('data-story-expr', right); // 맞는 식을 보여 준다
  const answers = (await page.locator('[data-story-answer]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-story-answer'))))).filter((n) => n !== answerOf(r));
  await pickAnswer(page, answers[0]);
  await expect(page.getByText(en.story.countAgain)).toBeVisible();
  await pickAnswer(page, answers[1]);
  await expect(board(page)).toHaveAttribute('data-story-state', 'together');
  await expect(page.locator('[data-story-expr]')).toContainText(`= ${answerOf(r)}`);
});

for (const [width, height] of [
  [320, 568],
  [375, 553],
  [667, 311],
] as const)
  test(`힌트를 눌러 나온 그림이 작은 화면에서도 세어 볼 만하다 ${width}x${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'en' });
    await setup(context, 1);
    await openStory(page);
    await page.locator('[data-hint-button]').click();
    const r = await round(page);
    await pickExpr(page, exprId(rightExpr(r))); // 식까지 함께 보일 때가 가장 좁다
    const look = await page.evaluate(() => {
      const box = document.querySelector('[data-story-board]')!.getBoundingClientRect();
      const pic = document.querySelector<SVGSVGElement>('[data-story-picture]')!;
      const cell = 24 * pic.getScreenCTM()!.a;
      const parts = ['[data-story-text]', '[data-story-picture]', '[data-story-expr]'].map((s) => document.querySelector(s)!.getBoundingClientRect());
      return { cell, inside: parts.every((p) => p.top >= box.top - 1 && p.bottom <= box.bottom + 1) };
    });
    expect(look.inside).toBe(true);
    expect(look.cell).toBeGreaterThan(14);
  });

// 식이 두 줄이 되면 단추가 화면 아래로 밀렸다 (2026-12-28: '10 + 7'처럼 두 자리 수가 든 식. 한국어 화면에서는 빼기 기호가 더 넓다). 단계마다 다섯 판을 끝까지 풀면서 본다
for (const [width, height] of [
  [320, 568],
  [320, 640],
  [360, 640],
  [375, 553],
] as const)
  for (const stage of [0, 1, 2])
    test(`아주 큰 글씨에서도 식은 한 줄이고 단추가 화면 안에 다 보인다 ${width}x${height} 단계 ${stage}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      await context.addInitScript((s) => {
        localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: 'xlarge' }));
        localStorage.setItem('mathTown.story', JSON.stringify({ stage: s }));
      }, stage);
      await openStory(page, 'ko');
      const problems = (where: string) =>
        page.evaluate((w) => {
          const found: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>('main button')) {
            const r = el.getBoundingClientRect();
            if (!r.width) continue;
            const name = `${w} ${(el.getAttribute('aria-label') || el.innerText).trim()}`;
            if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1) found.push(`화면 밖 ${name} ${Math.round(r.bottom)}/${innerHeight}`);
            if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
            if (!el.hasAttribute('data-story-choice')) continue;
            const text = document.createRange();
            text.selectNodeContents(el);
            if (text.getBoundingClientRect().height > parseFloat(getComputedStyle(el).fontSize) * 1.9) found.push(`두 줄 ${name}`);
          }
          return found;
        }, where);
      const found: string[] = [];
      for (let i = 0; i < 5; i++) {
        await expect(page.locator('[data-story-progress]')).toHaveAttribute('data-story-progress', String(i + 1));
        const r = await round(page);
        found.push(...(await problems(`${i + 1}판 식`)));
        if (i % 2 === 0) {
          await page.locator('[data-hint-button]').click();
          found.push(...(await problems(`${i + 1}판 힌트`)));
        }
        await pickExpr(page, exprId(rightExpr(r)));
        found.push(...(await problems(`${i + 1}판 답`)));
        await pickAnswer(page, answerOf(r));
        found.push(...(await problems(`${i + 1}판 끝`)));
        await page.getByRole('button', { name: i === 4 ? ko.math.finish : ko.math.next, exact: true }).click();
      }
      expect(found).toEqual([]);
    });
