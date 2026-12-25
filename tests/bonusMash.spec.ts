import { test, expect } from '@playwright/test';
import { seed, makeSave, collectProblems, readSave } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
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
    const pressed = await page.evaluate(
      async ({ presses, leave }) => {
        // 늘 같은 순서로 누르게 (실패하면 다시 해 볼 수 있게)
        let s = 20261225;
        const rand = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
        const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
        const open = () =>
          [...document.querySelectorAll<HTMLButtonElement>('main button:not([disabled])')].filter((b) => {
            const name = b.getAttribute('aria-label') || b.innerText.trim();
            return b.getClientRects().length > 0 && !leave.includes(name) && !b.closest('header, [data-trail]');
          });
        let n = 0;
        let idle = 0; // 누를 것이 없던 시간
        while (n < presses && idle < 8000) {
          const list = open();
          if (list.length === 0) {
            await wait(50);
            idle += 50;
            continue;
          }
          idle = 0;
          list[Math.floor(rand() * list.length)].click();
          n += 1;
          await wait(25);
        }
        return n;
      },
      { presses: PRESSES, leave: LEAVE },
    );
    expect(pressed, '누를 단추가 없는 화면에 갇혔다').toBe(PRESSES);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await progress()).toBe(before);
    expect(problems).toEqual([]);
  });
