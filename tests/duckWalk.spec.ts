import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { DIRS, answerPath, stepTo, type Dir, type WalkRound } from '../src/features/duckWalk/duckWalk';

// 아기 오리 길 찾기: 무지개 호수 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null, reduceMotion = true) =>
  context.addInitScript(
    ([s, calm]) => {
      if (localStorage.getItem('mathTown.settings')) return;
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: calm }));
      if (s !== null) localStorage.setItem('mathTown.duckWalk', JSON.stringify({ stage: s }));
    },
    [stage, reduceMotion] as const,
  );

async function openWalk(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Rainbow Lake/);
  await page.locator('[data-duck-walk-open]').getByRole('button', { name: new RegExp(en.duckWalk.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.duckWalk.title);
}
const board = (page: Page) => page.locator('[data-walk-board]');
const now = async (page: Page) => JSON.parse((await board(page).getAttribute('data-walk-board'))!) as WalkRound;
const put = async (page: Page, dirs: Dir[]) => {
  for (const d of dirs) await page.locator(`[data-walk-arrow="${d}"]`).click();
};
const go = (page: Page) => page.locator('[data-walk-go]').click();
const next = (page: Page, i: number) => page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
// 첫 걸음부터 막히는 화살표
const blocked = (r: WalkRound) => DIRS.find((d) => stepTo(r, r.start, d) === null);

test('길 다섯 개를 찾으면 끝나고, 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openWalk(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>duckWalk');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-duck-walk-progress]')).toHaveAttribute('data-duck-walk-progress', String(i + 1));
    const r = await now(page);
    const path = answerPath(r)!;
    await expect(page.locator('[data-walk-go]')).toBeDisabled(); // 화살표가 없으면 못 간다
    await put(page, path);
    await expect(page.locator('[data-walk-queue]')).toHaveAttribute('data-walk-queue', path.join(' '));
    await expect(page.locator('[data-walk-duck]')).toHaveAttribute('data-walk-duck', String(r.start)); // 놓는 동안에는 그대로
    await expect(page.locator('[data-walk-step]')).toHaveCount(0);
    if (i === 0) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      await page.screenshot({ path: info.outputPath('duck-walk.png') });
    }
    await go(page);
    await expect(board(page)).toHaveAttribute('data-walk-state', 'found');
    await expect(page.locator('[data-walk-duck]')).toHaveAttribute('data-walk-duck', String(r.goal));
    await next(page, i);
  }
  await expect(page.locator('[data-walk-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.duckWalk')))!)).toEqual({ stage: 1 });
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"duckWalk":{"first":5,"of":5}}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-duck-walk-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('덜 가면 멈춘 곳에서 이어 놓고, 두 번 틀리면 같이 걷는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1);
  await openWalk(page);
  const r = await now(page);
  const path = answerPath(r)!;
  await put(page, path.slice(0, -1));
  await page.locator('[data-walk-go]').dblclick(); // 연달아 눌러도 한 번 걸은 것
  await expect(board(page)).toHaveAttribute('data-walk-state', 'stopped');
  await expect(page.getByText(en.duckWalk.stop.short)).toBeVisible();
  await expect(page.locator('[data-walk-go]')).toBeDisabled(); // 고치기 전에는 다시 못 간다
  await put(page, path.slice(-1));
  await expect(board(page)).toHaveAttribute('data-walk-state', 'open');
  await expect(page.locator(`[data-walk-step="${r.goal}"]`)).toHaveCount(1); // 이제부터 발자국을 미리 보여 준다
  await page.locator('[data-walk-undo]').click();
  await expect(page.locator(`[data-walk-step="${r.goal}"]`)).toHaveCount(0);
  await go(page);
  await expect(board(page)).toHaveAttribute('data-walk-state', 'together');
  await expect(page.locator('[data-walk-queue]')).toHaveAttribute('data-walk-queue', path.join(' '));
  await expect(page.locator('[data-walk-duck]')).toHaveAttribute('data-walk-duck', String(r.goal));
});

test('막히면 막힌 화살표부터 빼 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 1, false); // 천천히 걷는 모습으로
  await openWalk(page);
  const r = await now(page);
  const path = answerPath(r)!;
  // 막히는 화살표가 나올 때까지 한쪽으로만 간다
  const bad = blocked(r) ?? path[0];
  await put(page, Array(6).fill(bad));
  await go(page);
  await expect(board(page)).toHaveAttribute('data-walk-state', 'going');
  await expect(board(page)).toHaveAttribute('data-walk-state', 'stopped');
  await expect(page.getByText(en.duckWalk.stop.block)).toBeVisible();
  const left = ((await page.locator('[data-walk-queue]').getAttribute('data-walk-queue')) ?? '').split(' ').filter(Boolean);
  expect(left.length).toBeLessThan(5);
  for (let i = 0; i < left.length; i++) await page.locator('[data-walk-undo]').click();
  await put(page, path);
  await go(page);
  await expect(board(page)).toHaveAttribute('data-walk-state', 'found');
});

test('사과 단계: 곧장 가면 사과를 먼저 먹으라고 알려 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openWalk(page);
  const r = await now(page);
  const straight = answerPath({ ...r, apple: -1 })!;
  await expect(page.getByText(en.duckWalk.askApple)).toBeVisible();
  await put(page, straight);
  await go(page);
  await expect(page.getByText(en.duckWalk.stop.apple)).toBeVisible();
  for (let i = 0; i < straight.length; i++) await page.locator('[data-walk-undo]').click();
  await put(page, answerPath(r)!);
  await go(page);
  await expect(board(page)).toHaveAttribute('data-walk-state', 'found');
});

// 화면 맞춤: 판과 화살표가 모두 화면 안에
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [667, 375],
] as const)
  test(`화면 맞춤: 아기 오리 길 찾기 ${width}×${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }) });
    await setup(context, 2);
    await openWalk(page);
    await put(page, ['left', 'up', 'right', 'down', 'left', 'up']); // 여섯 묶음을 놓아도
    const found = await page.evaluate(() => {
      const out: string[] = [];
      const svg = document.querySelector('[data-walk-board] svg')!.getBoundingClientRect();
      if (Math.min(svg.width / 5, svg.height / 4) < 20) out.push(`작은 판 ${Math.round(svg.width)}×${Math.round(svg.height)}`);
      for (const el of document.querySelectorAll('[data-walk-arrow], [data-walk-undo], [data-walk-go]')) {
        const r = el.getBoundingClientRect();
        if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1) out.push('단추가 화면 밖');
        if (r.width < 47.5 || r.height < 47.5) out.push(`작은 단추 ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
      const q = document.querySelector<HTMLElement>('[data-walk-queue]')!;
      if (q.scrollWidth > q.clientWidth + 1) out.push('화살표 줄 잘림');
      return out;
    });
    expect(found).toEqual([]);
  });
