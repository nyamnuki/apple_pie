import { test, expect } from '@playwright/test';
import { collectProblems, goToRegion, makeSave, seed, startApp } from './helpers';
import { WAYS, mash } from './mash';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

// 수업에서 아이가 아무 단추나 마구 눌러도 오류가 없고, 누를 것이 없는 화면에 갇히지 않는지.
// 수업을 마치면 보상 화면과 그다음 화면까지 이어서 누른다.
// 낮은 세로 화면(주소창이 있는 아이폰 SE 와 보통 아이폰의 사파리)과 옆으로 돌린 아이폰 SE 에서 안내와 답 단추가 늘 화면 안에 있는지도 본다 (글이 더 긴 영어와 아주 큰 글씨로도)
const ALL = LESSONS.map((l) => l.id);
for (const way of WAYS)
  for (const lesson of LESSONS)
    test(`마구 눌러 보기: ${lesson.id}${way.name}`, async ({ page, context }, info) => {
      test.skip(way.name !== '' && info.project.name === 'iphone', '다른 크기와 말은 크로미움에서만');
      await seed(context, { save: makeSave({ completedLessons: ALL.filter((id) => id !== lesson.id) }), locale: way.locale }); // 처음 하는 수업처럼 여섯 단계 모두
      await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize })), way.text);
      const problems = collectProblems(page);
      if (info.project.name !== 'iphone') await page.setViewportSize(way.size); // 아이폰 쪽은 흔한 크기(390×664) 그대로
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: translate(way.locale, 'menu.play'), exact: true }).click();
      await goToRegion(page, new RegExp(`^${translate(way.locale, getRegion(lesson.region).nameKey)}`));
      await page.getByRole('button', { name: translate(way.locale, lessonKey(lesson.id, 'title')) }).first().click();
      const pressed = await mash(page, { presses: 400, ms: 14_000, leave: [translate(way.locale, 'a11y.goBack'), translate(way.locale, 'a11y.readAloud')], field: '[data-play-board]', outside: true });
      expect(pressed.stuck, '누를 단추가 없는 화면에 갇혔다').toBe(false);
      expect(pressed.tight, '화면에 맞지 않는 단추').toEqual([]);
      expect(pressed.presses).toBeGreaterThan(5);
      await expect(page.locator('main')).toBeVisible();
      expect(problems).toEqual([]);
    });
