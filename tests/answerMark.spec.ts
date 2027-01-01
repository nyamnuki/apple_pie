import { test, expect, type Page } from '@playwright/test';
import { collectProblems, makeSave, seed, startApp, guide } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { markTrouble, nextMark, type Mark } from './marks';
import { LESSONS } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 답한 뒤의 표시: 글을 못 읽는 아이도 화면만 보고 맞았는지 틀렸는지 알 수 있게, 어느 놀이에서나 같은 모습으로 (components/AnswerMark.tsx)
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const LEAVE = [ko, en].flatMap((m) => [m.quick.back, m.a11y.goBack, m.a11y.hear, m.daily.back]);

async function look(page: Page, mark: Mark) {
  await expect(page.locator('.storybook-card[data-answer]')).toHaveAttribute('data-answer', mark);
  expect(await markTrouble(page), mark).toEqual([]);
  // 친구 얼굴도 함께: 맞으면 기쁨, 틀리면 응원 (GuideBubble)
  await expect(page.locator('[data-answer-mark]').locator('xpath=..').getByRole('img')).toHaveAttribute('aria-label', new RegExp(mark === 'again' ? ko.characters.moods.cheer : ko.characters.moods.happy));
}

// 숫자 따라 그리기는 틀린 답이 없고 단추로 하지 않는다 (trace.spec.ts 에서 본다). 점 잇기는 차례대로 눌러야 끝나서 아래에 따로
for (const game of GAMES.filter((g) => g.id !== 'trace' && g.id !== 'dots'))
  test(`맞음·틀림 표시: ${game.id}`, async ({ page, context }, info) => {
    test.setTimeout(150_000);
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    const problems = collectProblems(page);
    if (info.project.name !== 'iphone') await page.setViewportSize({ width: 375, height: 553 });
    await openBonus(page, { ...game, stage: 0 });
    await expect(page.locator('[data-answer-mark]')).toHaveCount(0); // 답하기 전에는 없다
    const seen: Mark[] = [];
    while (!seen.includes('again') || seen.length < 2) {
      const mark = await nextMark(page, seen, LEAVE, 45_000);
      expect(mark, `${seen.join()} 다음 표시`).not.toBeNull();
      seen.push(mark!);
      await look(page, mark!);
    }
    expect(problems).toEqual([]);
  });

test('맞음·틀림 표시: 점 잇기', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await openBonus(page, { ...GAMES.find((g) => g.id === 'dots')!, stage: 0 });
  await page.locator('[data-dot="3"]').click();
  await look(page, 'again');
  const dots = await page.locator('[data-dot]').count();
  for (let n = 1; n <= dots; n++) {
    await page.locator(`[data-dot="${n}"]`).click();
    if (n < dots) await expect(page.locator('[data-answer-mark]')).toHaveCount(0); // 맞는 점을 이으면 ✕ 는 사라진다
  }
  await look(page, 'right');
});

test('맞음·틀림 표시: 오늘의 문제, 골고루 바구니, 마음껏 풀기', async ({ page, context }) => {
  test.setTimeout(150_000);
  await seed(context, { save: makeSave({ completedLessons: LESSONS.map((l) => l.id).slice(0, 8) }), locale: 'ko' });
  await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
  for (const open of ['[data-daily]', '[data-basket-open]', '[data-practice-open]']) {
    await page.goto('/');
    await startApp(page);
    await page.locator(open).click();
    if (open === '[data-practice-open]') await page.getByRole('button', { name: ko.practice.mix }).first().click();
    await expect(page.locator('[data-play-board]')).toBeVisible();
    await expect(page.locator('[data-answer-mark]')).toHaveCount(0);
    const mark = await nextMark(page, [], LEAVE, 40_000);
    expect(mark, open).not.toBeNull();
    await look(page, mark!);
    if (mark === 'again') await expect(guide(page)).toContainText(ko.math.tryAgain);
  }
});
