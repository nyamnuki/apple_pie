import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { translate } from '../src/i18n/translate';

// 보너스 놀이 스무 개가 편의 설정(아주 큰 글씨·왼손 모드)에서도 수업 화면과 같게 맞는지
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const GAMES = [
  { id: 'quick', region: 'acornVillage', open: '[data-quick-open]', key: 'mathTown.quickLook', stage: 2, field: '[data-quick-phase]' },
  { id: 'starLine', region: 'moonlightForest', open: '[data-star-open]', key: 'mathTown.starLine', stage: 4, field: '[data-star-track]' },
  { id: 'balance', region: 'crystalCave', open: '[data-balance-open]', key: 'mathTown.balance', stage: 2, field: '[data-balance-state]' },
  { id: 'tenPairs', region: 'sunnyMeadow', open: '[data-ten-open]', key: 'mathTown.tenPairs', stage: 2, field: '[data-ten-box]' },
  { id: 'numberBoard', region: 'windyHill', open: '[data-board-open]', key: 'mathTown.numberBoard', stage: 3, field: '[data-board-grid]' },
  { id: 'evenPonds', region: 'rainbowLake', open: '[data-pond-open]', key: 'mathTown.evenPonds', stage: 2, field: '[data-pond-board]' },
  { id: 'fillBaskets', region: 'appleOrchard', open: '[data-fill-open]', key: 'mathTown.fillBaskets', stage: 1, field: '[data-fill-board]' },
  { id: 'trace', region: 'acornVillage', open: '[data-trace-open]', key: 'mathTown.trace', stage: 1, field: '[data-trace-board]' },
  { id: 'dots', region: 'windyHill', open: '[data-dots-open]', key: 'mathTown.dots', stage: 3, field: '[data-dots-board]' },
  { id: 'cover', region: 'moonlightForest', open: '[data-cover-open]', key: 'mathTown.cover', stage: 2, field: '[data-cover-board]' },
  { id: 'coins', region: 'crystalCave', open: '[data-coins-open]', key: 'mathTown.coins', stage: 3, field: '[data-coins-board]' },
  { id: 'frog', region: 'sunnyMeadow', open: '[data-frog-open]', key: 'mathTown.frog', stage: 3, field: '[data-frog-board]' },
  { id: 'setClock', region: 'rainbowLake', open: '[data-set-clock-open]', key: 'mathTown.setClock', stage: 2, field: '[data-clock-now]' },
  { id: 'graph', region: 'appleOrchard', open: '[data-graph-open]', key: 'mathTown.graph', stage: 2, field: '[data-graph-board]' },
  { id: 'sizes', region: 'moonlightForest', open: '[data-sizes-open]', key: 'mathTown.sizes', stage: 2, field: '[data-sizes-board]' },
  { id: 'cubes', region: 'sunnyMeadow', open: '[data-cubes-open]', key: 'mathTown.cubes', stage: 2, field: '[data-cubes-board]' },
  { id: 'solids', region: 'acornVillage', open: '[data-solids-open]', key: 'mathTown.solids', stage: 1, field: '[data-solids-board]' },
  { id: 'duckWalk', region: 'rainbowLake', open: '[data-duck-walk-open]', key: 'mathTown.duckWalk', stage: 2, field: '[data-walk-board]' },
  { id: 'story', region: 'windyHill', open: '[data-story-open]', key: 'mathTown.story', stage: 0, field: '[data-story-board]' },
  { id: 'blocks', region: 'crystalCave', open: '[data-blocks-open]', key: 'mathTown.blocks', stage: 0, field: '[data-blocks-board]' },
] as const;

async function open(page: Page, game: (typeof GAMES)[number], settings: object, locale: 'ko' | 'en' = 'ko') {
  await page.context().addInitScript(
    ([s, key, stage]) => {
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, mathLevel: 'hard', ...(s as object) }));
      localStorage.setItem(key as string, JSON.stringify({ stage }));
    },
    [settings, game.key, game.stage] as const,
  );
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
  await goToRegion(page, new RegExp(`^${translate(locale, `regions.${game.region}`)}`));
  await page.locator(`${game.open} button`).first().click();
  await expect(page.locator(game.field)).toBeVisible();
}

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
      expect(await issues(page, game.field)).toEqual([]);
    });

  // 세로로 든 아이폰 SE 의 사파리 (주소창이 있을 때)
  for (const locale of ['ko', 'en'] as const)
    test(`가장 낮은 세로 화면 375x553: ${game.id} ${locale}`, async ({ page, context }) => {
      await page.setViewportSize({ width: 375, height: 553 });
      await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
      await open(page, game, {}, locale);
      expect(await issues(page, game.field)).toEqual([]);
    });

  // 옆으로 돌린 아이폰 SE 의 사파리
  test(`가장 낮은 화면 667x331: ${game.id}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 667, height: 331 });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await open(page, game, {});
    expect(await issues(page, game.field)).toEqual([]);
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
