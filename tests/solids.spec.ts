import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { THINGS, type Solid, type ThingId } from '../src/features/solids/solids';

// 데굴데굴 모양: 도토리 마을 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.solids', JSON.stringify({ stage: s }));
  }, stage);

async function openSolids(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.locator('[data-solids-open]').getByRole('button', { name: new RegExp(en.solids.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.solids.title);
}
const board = (page: Page) => page.locator('[data-solids-board]');
const now = async (page: Page) => ({ ask: (await board(page).getAttribute('data-solids-ask'))!, solid: (await board(page).getAttribute('data-solids-board')) as Solid });
const things = (page: Page) => page.locator('[data-solids-thing]').evaluateAll((els) => els.map((e) => e.getAttribute('data-solids-thing')!)) as Promise<ThingId[]>;
const tap = (page: Page, id: string) => page.locator(`[data-solids-thing="${id}"]`).click();
const next = (page: Page, i: number) => page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();

test('모양 문제 다섯 개를 풀면 끝나고, 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context);
  const problems = collectProblems(page);
  await openSolids(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>solids');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  const asks: string[] = [];
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-solids-progress]')).toHaveAttribute('data-solids-progress', String(i + 1));
    const { ask, solid } = await now(page);
    asks.push(ask);
    if (i < 2) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    const right = (await things(page)).filter((id) => THINGS[id] === solid);
    for (const [k, id] of right.entries()) {
      if (ask === 'find' && k > 0) await expect(page.locator('[data-solids-count]')).toHaveAttribute('data-solids-count', String(k));
      await tap(page, id);
    }
    await expect(board(page)).toHaveAttribute('data-solids-state', 'found');
    await next(page, i);
  }
  expect(asks).toEqual(['find', 'like', 'find', 'like', 'find']);
  await expect(page.locator('[data-solids-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.solids')))!)).toEqual({ stage: 1 });
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"solids":{"first":5,"of":5}}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-solids-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('언덕에 놓아 보고, 작은 창으로 보고, 두 번 틀리면 같이 찾는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, 2);
  await openSolids(page);
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-solids-progress]')).toHaveAttribute('data-solids-progress', String(i + 1));
    const { ask, solid } = await now(page);
    seen.add(ask);
    if (ask === 'roll') {
      await expect(page.locator('[data-solids-slope]')).toHaveAttribute('data-solids-slope', '');
      const wrong = (await things(page)).filter((id) => THINGS[id] !== solid);
      const right = (await things(page)).find((id) => THINGS[id] === solid)!;
      await tap(page, wrong[0]);
      await expect(page.locator('[data-solids-slope]')).toHaveAttribute('data-solids-slope', wrong[0]); // 고른 것을 놓아 본다
      await expect(page.getByText(en.solids.hintRoll)).toBeVisible();
      await tap(page, wrong[1]);
      await expect(page.locator('[data-solids-slope]')).toHaveAttribute('data-solids-slope', right);
    } else {
      await expect(page.locator('[data-solids-peek="hole"]')).toBeVisible();
      const wrong = ['ball', 'box', 'can'].filter((s) => s !== solid);
      await page.locator(`[data-solids-shape="${wrong[0]}"]`).click();
      await expect(page.getByText(en.solids.hint[solid])).toBeVisible();
      await page.locator(`[data-solids-shape="${wrong[1]}"]`).click();
      await expect(page.locator('[data-solids-peek="open"]')).toBeVisible();
    }
    await expect(board(page)).toHaveAttribute('data-solids-state', 'together');
    await next(page, i);
  }
  expect([...seen].sort()).toEqual(['part', 'roll']);
});

test('찾는 문제에서 두 번 틀리면 남은 것을 모두 보여 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await setup(context, 0);
  await openSolids(page);
  const { solid } = await now(page);
  const all = await things(page);
  const wrong = all.filter((id) => THINGS[id] !== solid);
  await tap(page, wrong[0]);
  await expect(page.locator(`[data-solids-thing="${wrong[0]}"]`)).toBeDisabled();
  await tap(page, wrong[1]);
  await expect(page.locator('[data-solids-found]')).toHaveCount(all.length - wrong.length);
  await expect(board(page)).toHaveAttribute('data-solids-state', 'together');
});
