import { expect, type Page } from '@playwright/test';
import { startApp, goToRegion } from './helpers';
import { translate } from '../src/i18n/translate';

// 보너스 놀이 스물여덟 개: 여러 검사가 같이 쓰는 목록과 여는 방법. 새 놀이를 만들면 여기에 한 줄 더한다
// stage: 화면에 가장 많이 놓이는 단계, last: 마지막 단계
export const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
export const GAMES = [
  { id: 'quick', region: 'acornVillage', open: '[data-quick-open]', key: 'mathTown.quickLook', stage: 2, last: 2, field: '[data-quick-phase]' },
  { id: 'starLine', region: 'moonlightForest', open: '[data-star-open]', key: 'mathTown.starLine', stage: 4, last: 4, field: '[data-star-track]' },
  { id: 'balance', region: 'crystalCave', open: '[data-balance-open]', key: 'mathTown.balance', stage: 3, last: 3, field: '[data-balance-state]' },
  { id: 'tenPairs', region: 'sunnyMeadow', open: '[data-ten-open]', key: 'mathTown.tenPairs', stage: 2, last: 3, field: '[data-ten-box]' },
  { id: 'numberBoard', region: 'windyHill', open: '[data-board-open]', key: 'mathTown.numberBoard', stage: 3, last: 3, field: '[data-board-grid]' },
  { id: 'evenPonds', region: 'rainbowLake', open: '[data-pond-open]', key: 'mathTown.evenPonds', stage: 2, last: 2, field: '[data-pond-board]' },
  { id: 'fillBaskets', region: 'appleOrchard', open: '[data-fill-open]', key: 'mathTown.fillBaskets', stage: 1, last: 2, field: '[data-fill-board]' },
  { id: 'trace', region: 'acornVillage', open: '[data-trace-open]', key: 'mathTown.trace', stage: 1, last: 3, field: '[data-trace-board]' },
  { id: 'dots', region: 'windyHill', open: '[data-dots-open]', key: 'mathTown.dots', stage: 3, last: 3, field: '[data-dots-board]' },
  { id: 'cover', region: 'moonlightForest', open: '[data-cover-open]', key: 'mathTown.cover', stage: 2, last: 2, field: '[data-cover-board]' },
  { id: 'coins', region: 'crystalCave', open: '[data-coins-open]', key: 'mathTown.coins', stage: 3, last: 3, field: '[data-coins-board]' },
  { id: 'frog', region: 'sunnyMeadow', open: '[data-frog-open]', key: 'mathTown.frog', stage: 3, last: 3, field: '[data-frog-board]' },
  { id: 'setClock', region: 'rainbowLake', open: '[data-set-clock-open]', key: 'mathTown.setClock', stage: 3, last: 3, field: '[data-clock-now]' },
  { id: 'graph', region: 'appleOrchard', open: '[data-graph-open]', key: 'mathTown.graph', stage: 2, last: 2, field: '[data-graph-board]' },
  { id: 'sizes', region: 'moonlightForest', open: '[data-sizes-open]', key: 'mathTown.sizes', stage: 2, last: 2, field: '[data-sizes-board]' },
  { id: 'cubes', region: 'sunnyMeadow', open: '[data-cubes-open]', key: 'mathTown.cubes', stage: 2, last: 2, field: '[data-cubes-board]' },
  { id: 'solids', region: 'acornVillage', open: '[data-solids-open]', key: 'mathTown.solids', stage: 1, last: 2, field: '[data-solids-board]' },
  { id: 'duckWalk', region: 'rainbowLake', open: '[data-duck-walk-open]', key: 'mathTown.duckWalk', stage: 2, last: 2, field: '[data-walk-board]' },
  { id: 'hearNumber', region: 'appleOrchard', open: '[data-hear-number-open]', key: 'mathTown.hearNumber', stage: 2, last: 2, field: '[data-hear-board]' },
  { id: 'cards', region: 'sunnyMeadow', open: '[data-cards-open]', key: 'mathTown.cards', stage: 2, last: 2, field: '[data-cards-board]' },
  { id: 'train', region: 'appleOrchard', open: '[data-train-open]', key: 'mathTown.train', stage: 2, last: 2, field: '[data-train-board]' },
  { id: 'ruler', region: 'windyHill', open: '[data-ruler-open]', key: 'mathTown.ruler', stage: 2, last: 2, field: '[data-ruler-board]' },
  { id: 'pie', region: 'rainbowLake', open: '[data-pie-open]', key: 'mathTown.pie', stage: 2, last: 2, field: '[data-pie-board]' },
  { id: 'piece', region: 'crystalCave', open: '[data-piece-open]', key: 'mathTown.piece', stage: 2, last: 2, field: '[data-piece-board]' },
  { id: 'table', region: 'acornVillage', open: '[data-table-open]', key: 'mathTown.table', stage: 1, last: 2, field: '[data-table-board]' },
  { id: 'butterfly', region: 'moonlightForest', open: '[data-butterfly-open]', key: 'mathTown.butterfly', stage: 2, last: 2, field: '[data-wing-board]' },
  { id: 'story', region: 'windyHill', open: '[data-story-open]', key: 'mathTown.story', stage: 0, last: 2, field: '[data-story-board]' },
  { id: 'blocks', region: 'crystalCave', open: '[data-blocks-open]', key: 'mathTown.blocks', stage: 0, last: 4, field: '[data-blocks-board]' },
] as const;
export type BonusGame = (typeof GAMES)[number];

export async function openBonus(page: Page, game: Omit<BonusGame, 'stage'> & { stage: number }, settings: object = {}, locale: 'ko' | 'en' = 'ko') {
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
