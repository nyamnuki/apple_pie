import { test, expect } from '@playwright/test';
import { seed, makeSave, collectProblems, readSave } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { mash } from './mash';
import { ko } from '../src/i18n/locales/ko';

// 아이가 아무 단추나 마구 눌러도: 오류가 없고, 막다른 화면에 갇히지 않고, 게임 저장이 그대로인지
const PRESSES = 160;
// 놀이에서 나가는 단추와 소리 단추는 누르지 않는다
const LEAVE = [ko.quick.back, ko.a11y.goBack, ko.a11y.hear];

for (const game of GAMES)
  test(`마구 눌러 보기: ${game.id}`, async ({ page, context }) => {
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    const problems = collectProblems(page);
    await openBonus(page, game);
    const progress = async () => {
      const g = (await readSave(page)).game;
      return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
    };
    const before = await progress();
    const pressed = await mash(page, { presses: PRESSES, ms: 40_000, leave: LEAVE });
    expect(pressed.stuck, '누를 단추가 없는 화면에 갇혔다').toBe(false);
    expect(pressed.presses).toBeGreaterThan(20);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await progress()).toBe(before);
    expect(problems).toEqual([]);
  });
