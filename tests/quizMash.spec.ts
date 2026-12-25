import { test, expect } from '@playwright/test';
import { collectProblems, makeSave, seed, startApp } from './helpers';
import { WAYS, mash } from './mash';
import { LESSONS } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 오늘의 문제와 골고루 바구니에서 아이가 아무 단추나 마구 눌러도 오류가 없고 갇히지 않는지.
// 틀린 뒤, 힌트 뒤, 다 푼 뒤에도 답 단추와 '내 방으로'가 낮은 세로 화면(주소창이 있는 아이폰 사파리)과 옆으로 돌린 아이폰 SE 안에 있는지
const ALL = LESSONS.map((l) => l.id);
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const FIELD = { field: '[data-play-board]', outside: true } as const;

for (const way of WAYS)
  for (const lesson of LESSONS)
    test(`오늘의 문제 마구 눌러 보기: ${lesson.id}${way.name}`, async ({ page, context }, info) => {
      test.skip(way.name !== '' && info.project.name === 'iphone', '다른 크기와 말은 크로미움에서만');
      test.setTimeout(170_000);
      const words = way.locale === 'en' ? en : ko;
      if (info.project.name !== 'iphone') await page.setViewportSize(way.size);
      const save = makeSave({ completedLessons: ALL });
      // 놀이 하나 걸러 하나는 황금 도토리를 받는 날로 (다 푼 뒤의 화면이 다르다)
      const dailyDone = LESSONS.indexOf(lesson) % 2 ? ['2026-10-20', '2026-10-21'] : [];
      await seed(context, { save: { ...save, game: { ...save.game, dailyDone } }, locale: way.locale });
      await context.addInitScript(
        ([settings, lessonId]) => {
          const d = new Date();
          const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          localStorage.setItem('mathTown.settings', JSON.stringify(settings));
          localStorage.setItem('mathTown.dailyPick', JSON.stringify({ date, lessonId }));
        },
        [{ ...QUIET, textSize: way.text }, lesson.id] as const,
      );
      const problems = collectProblems(page);
      await page.goto('/');
      await startApp(page);
      await page.locator('[data-daily]').click();
      await expect(page.locator('[data-play-board]')).toBeVisible();
      // 횟수가 아니라 다 풀 때까지 누른다. 시범을 보는 동안 스피커를 자꾸 누르면 한 칸마다 목소리를 4초까지 기다려서 넉넉히
      const pressed = await mash(page, { presses: 2000, ms: 90_000, leave: [words.a11y.goBack], stop: words.daily.back, ...FIELD });
      expect(pressed.stuck, '누를 단추가 없는 화면에 갇혔다').toBe(false);
      expect(pressed.tight, '화면에 맞지 않는 단추').toEqual([]);
      await expect(page.getByRole('button', { name: words.daily.back })).toBeInViewport({ ratio: 0.95 });
      expect(problems).toEqual([]);
    });

test('골고루 바구니 마구 눌러 보기', async ({ page, context }, info) => {
  if (info.project.name !== 'iphone') await page.setViewportSize({ width: 375, height: 553 });
  await seed(context, { save: makeSave({ completedLessons: ALL.slice(0, 8) }), locale: 'ko' });
  await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.locator('[data-basket-open]').click();
  await expect(page.locator('[data-play-board]')).toBeVisible();
  const pressed = await mash(page, { presses: 1000, ms: 25_000, leave: [ko.a11y.goBack], ...FIELD });
  expect(pressed.stuck, '누를 단추가 없는 화면에 갇혔다').toBe(false);
  expect(pressed.tight, '화면에 맞지 않는 단추').toEqual([]);
  expect(problems).toEqual([]);
});
