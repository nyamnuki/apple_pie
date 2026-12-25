import { test, expect, type Page } from '@playwright/test';
import { seed, makeSave } from './helpers';
import { GAMES, OPEN, openBonus as open } from './bonusGames';

// 보너스 놀이 스물여덟 개가 편의 설정(아주 큰 글씨·왼손 모드)에서도 수업 화면과 같게 맞는지

const issues = (page: Page, field: string) =>
  page.evaluate((sel) => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
    const box = document.querySelector(sel)!.getBoundingClientRect();
    if (box.height < 70) found.push(`놀이판이 너무 낮음 ${Math.round(box.height)}`);
    for (const el of document.querySelectorAll<HTMLElement>('main button')) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 16);
      if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1) found.push(`화면 밖 ${name} ${Math.round(r.bottom)}/${innerHeight}`);
      if (r.width < 47.5 || r.height < 47.5) found.push(`작은 단추 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
    }
    return found;
  }, field);

// 처음 화면과, 힌트를 눌러 안내 글과 도움이 늘어난 화면 둘 다
const fits = async (page: Page, field: string) => {
  expect(await issues(page, field)).toEqual([]);
  const hint = page.locator('[data-hint-button]');
  if (!(await hint.count())) return;
  await hint.click();
  await page.waitForTimeout(400); // 말풍선과 놀이판이 자리를 잡을 때까지
  expect((await issues(page, field)).map((x) => `힌트 뒤: ${x}`)).toEqual([]);
};

for (const game of GAMES) {
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [844, 390],
  ] as const)
    test(`아주 큰 글씨: ${game.id} ${width}x${height}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
      await open(page, game, { textSize: 'xlarge' });
      await fits(page, game.field);
    });

  // 세로로 든 아이폰 SE 의 사파리 (주소창이 있을 때)
  for (const locale of ['ko', 'en'] as const)
    test(`가장 낮은 세로 화면 375x553: ${game.id} ${locale}`, async ({ page, context }) => {
      await page.setViewportSize({ width: 375, height: 553 });
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
      await open(page, game, {}, locale);
      await fits(page, game.field);
    });

  // 나머지 단계도: 단계마다 놓이는 것과 안내 글이 다르다
  for (let stage = 0; stage <= game.last; stage++)
    if (stage !== game.stage)
      test(`가장 낮은 세로 화면 375x553: ${game.id} 단계 ${stage}`, async ({ page, context }) => {
        await page.setViewportSize({ width: 375, height: 553 });
        await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
        await open(page, { ...game, stage }, {});
        await fits(page, game.field);
      });

  // 옆으로 돌린 아이폰 SE 의 사파리
  test(`가장 낮은 화면 667x331: ${game.id}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 667, height: 331 });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await open(page, game, {});
    await fits(page, game.field);
  });

  test(`왼손 모드면 가로 화면에서 놀이판이 오른쪽: ${game.id}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await open(page, game, { leftHand: true });
    const field = (await page.locator(game.field).boundingBox())!;
    // 놀이판 밖의 마지막 단추 (보기 단추, 없으면 힌트)
    const right = await page.evaluate((sel) => [...document.querySelectorAll('main button')].filter((b) => !b.closest(sel)).pop()!.getBoundingClientRect().right, game.field);
    expect(field.x).toBeGreaterThan(right - 8);
  });
}
