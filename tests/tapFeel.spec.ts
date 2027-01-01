import { test, expect, type Page } from '@playwright/test';
import { seed, makeSave } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';

// 아이 손가락으로 누르기 쉬운지, 그리고 짧게 눌러도 눌린 게 보이는지 (2026-12-29)

// 놀이 안내 아래(놀이판과 답 단추 자리)의 단추들. 머리말의 뒤로·힌트·스피커는 다른 검사(48px)가 본다
const small = (page: Page, least: number) =>
  page.evaluate((min) => {
    const found: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('main .play-split button')) {
      if (el.matches('[data-hint-button], [aria-label="이름 듣기"]') || el.closest('.storybook-card')) continue;
      // 날개 칸과 점은 그림 속 자리라 개수에 따라 크기가 정해진다
      if (el.matches('[data-wing-cell], [data-dot]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width && (r.width < min || r.height < min)) found.push(`${[...el.attributes].find((a) => a.name.startsWith('data-'))?.name ?? el.innerText} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return found;
  }, least - 0.5);

for (const game of GAMES) {
  test(`누르기 쉬운 단추: ${game.id}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 797 }); // 홈 화면에 추가한 아이폰
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await openBonus(page, game);
    await expect.poll(() => small(page, 56), { message: '키 큰 아이폰' }).toEqual([]);
    await page.setViewportSize({ width: 390, height: 664 }); // 주소창이 있는 사파리
    await expect.poll(() => small(page, 52), { message: '주소창이 있는 아이폰' }).toEqual([]);
  });
}

// 눌린 모습은 어느 단추나 같다 (src/styles/index.css '눌린 느낌'). 모든 화면을 훑는 검사는 tests/press.spec.ts
const REST = { filter: 'none', translate: 'none' };
const PRESS = [
  { id: 'pie', sel: '[data-pie-pick]' },
  { id: 'piece', sel: '[data-piece-pick]' },
  { id: 'table', sel: '[data-table-pick]' },
  { id: 'hearNumber', sel: '[data-hear-pick]' },
  { id: 'sizes', sel: '[data-sizes-item]:enabled' },
  { id: 'butterfly', sel: '[data-wing-cell]', still: true }, // 그림 속에 붙어 있는 칸은 제자리에서
  { id: 'dots', sel: '[data-dot]', still: true, face: '[data-dot-face]' }, // 그늘은 보이는 동그라미에
  { id: 'cards', sel: '[data-cards-pick]' },
  { id: 'coins', sel: '[data-coin-add]' },
  { id: 'ruler', sel: '[data-ruler-pick]' },
] as { id: string; sel: string; still?: boolean; face?: string }[];

for (const { id, sel, still, face } of PRESS)
  for (const reduceMotion of [false, true])
    test(`눌리면 바로 보인다: ${id}${reduceMotion ? ' (움직임 줄이기)' : ''}`, async ({ page, context }) => {
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      await openBonus(page, GAMES.find((g) => g.id === id)!, { reduceMotion });
      const button = page.locator(sel).first();
      await expect(button).toBeEnabled();
      const box = (await button.boundingBox())!;
      const look = () => button.evaluate((el) => ({ filter: getComputedStyle(el).filter, translate: getComputedStyle(el).translate }));
      const shade = () => (face ? button.locator(face) : button).evaluate((el) => getComputedStyle(el).boxShadow.includes('0px 4px 0px 0px inset'));
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(look).toEqual(REST);
      await page.mouse.down();
      // 누르자마자 (기다리지 않고) 어두워지고, 안쪽에 그늘이 지고, 내려앉아 있다 (움직임 줄이기에서는 제자리)
      expect(await look()).toEqual({ filter: 'brightness(0.88)', translate: still || reduceMotion ? 'none' : '0px 4px' });
      expect(await shade()).toBe(true);
      // 단추 밖에서 떼서 답을 고르지는 않는다. 떼면 제 모습으로 돌아온다
      await page.mouse.move(2, 2);
      await page.mouse.up();
      await expect.poll(look).toEqual(REST);
    });
