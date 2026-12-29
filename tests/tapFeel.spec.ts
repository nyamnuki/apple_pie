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

const REST = { filter: 'none', transform: 'none' };
const PRESS = [
  { id: 'pie', sel: '[data-pie-pick]', flat: true },
  { id: 'piece', sel: '[data-piece-pick]', flat: true },
  { id: 'table', sel: '[data-table-pick]', flat: true },
  { id: 'hearNumber', sel: '[data-hear-pick]', flat: true },
  { id: 'sizes', sel: '[data-sizes-item]:enabled', flat: true },
  { id: 'butterfly', sel: '[data-wing-cell]', flat: true },
  { id: 'dots', sel: '[data-dot]', flat: true, face: '[data-dot-face]' }, // 테두리는 보이는 동그라미에
  { id: 'cards', sel: '[data-cards-pick]', flat: false },
  { id: 'coins', sel: '[data-coin-add]', flat: false },
  { id: 'ruler', sel: '[data-ruler-pick]', flat: false },
] as { id: string; sel: string; flat: boolean; face?: string }[];

for (const { id, sel, flat, face } of PRESS)
  for (const reduceMotion of [false, true])
    test(`눌리면 바로 보인다: ${id}${reduceMotion ? ' (움직임 줄이기)' : ''}`, async ({ page, context }) => {
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      await openBonus(page, GAMES.find((g) => g.id === id)!, { reduceMotion });
      const button = page.locator(sel).first();
      await expect(button).toBeEnabled();
      const box = (await button.boundingBox())!;
      const look = () => button.evaluate((el) => ({ filter: getComputedStyle(el).filter, transform: getComputedStyle(el).transform }));
      const ring = () => (face ? button.locator(face) : button).evaluate((el) => getComputedStyle(el).boxShadow.includes('inset') && getComputedStyle(el).boxShadow.includes('3px'));
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(look).toEqual(REST);
      await page.mouse.down();
      // 누르자마자 (기다리지 않고) 어두워져 있다
      expect((await look()).filter).toBe('brightness(0.88)');
      if (flat) {
        // 그림 카드는 안쪽 테두리. 자리와 크기는 그대로라 가장자리를 눌러도 누른 것이 사라지지 않는다
        expect(await ring()).toBe(true);
        expect((await look()).transform).toBe('none');
      } else await expect.poll(async () => (await look()).transform).not.toBe('none');
      // 단추 밖에서 떼서 답을 고르지는 않는다. 떼면 제 모습으로 돌아온다
      await page.mouse.move(2, 2);
      await page.mouse.up();
      await expect.poll(look).toEqual(REST);
    });
