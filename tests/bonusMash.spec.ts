import { test, expect } from '@playwright/test';
import { seed, makeSave, collectProblems, readSave } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { mash } from './mash';
import { ko } from '../src/i18n/locales/ko';

// 아이가 아무 단추나 마구 눌러도: 오류가 없고, 막다른 화면에 갇히지 않고, 게임 저장이 그대로인지.
// 틀리거나 맞힌 뒤의 화면까지 모두, 낮은 세로 화면(주소창이 있는 아이폰 SE 와 보통 아이폰의 사파리)과 옆으로 돌린 아이폰 SE 에도 맞는지
const PRESSES = 160;
// 놀이에서 나가는 단추와 소리 단추는 누르지 않는다
const LEAVE = [ko.quick.back, ko.a11y.goBack, ko.a11y.hear];

for (const side of [false, true])
  for (const game of GAMES)
    test(`마구 눌러 보기: ${game.id}${side ? ' (옆으로)' : ''}`, async ({ page, context }, info) => {
      test.skip(side && info.project.name === 'iphone', '옆으로 돌린 크기는 크로미움에서만');
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      const problems = collectProblems(page);
      if (info.project.name !== 'iphone') await page.setViewportSize(side ? { width: 667, height: 331 } : { width: 375, height: 553 }); // 아이폰 쪽은 흔한 크기(390×664) 그대로
      await openBonus(page, game);
      const progress = async () => {
        const g = (await readSave(page)).game;
        return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
      };
      const before = await progress();
      const pressed = await mash(page, { presses: PRESSES, ms: 40_000, leave: LEAVE, field: game.field });
      expect(pressed.stuck, '누를 단추가 없는 화면에 갇혔다').toBe(false);
      expect(pressed.tight, '화면에 맞지 않는 단추').toEqual([]);
      expect(pressed.presses).toBeGreaterThan(20);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await progress()).toBe(before);
      expect(problems).toEqual([]);
    });
