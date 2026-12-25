import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 시계 맞추기: 무지개 호수 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.setClock', JSON.stringify({ stage: s }));
  }, stage);

async function openClock(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Rainbow Lake/);
  await page.locator('[data-set-clock-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.setClock.title);
}
const face = (page: Page) => page.locator('[data-clock-now]');
const read = async (page: Page, attr: 'data-clock-want' | 'data-clock-now') => {
  const [hour, minute] = (await page.locator(`[${attr}]`).getAttribute(attr))!.split(':').map(Number);
  return { hour, minute };
};
const press = async (page: Page, turn: string, times: number) => {
  for (let i = 0; i < times; i++) await page.locator(`[data-clock-turn="${turn}"]`).click();
};
// 단추로 맞추기: 바늘은 늘 12시에서 출발한다
async function setByButtons(page: Page, step: number) {
  const want = await read(page, 'data-clock-want');
  if (want.hour <= 6) await press(page, 'hour+', want.hour);
  else await press(page, 'hour-', 12 - want.hour);
  if (want.minute > 0) {
    if (want.minute <= 30) await press(page, 'minute+', want.minute / step);
    else await press(page, 'minute-', (60 - want.minute) / step);
  }
  expect(await read(page, 'data-clock-now')).toEqual(want);
}
const check = (page: Page) => page.locator('[data-clock-check]').click();

test('다섯 번 맞추면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openClock(page);
  await page.locator('[data-example-start]').click(); // 처음 하는 아이에게는 푸는 모습부터
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>setClock');
  await expect(page.locator('[data-clock-turn]')).toHaveCount(2); // 첫 단계는 짧은바늘만
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers]);
  };
  const before = await progress();
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-set-clock-progress]')).toHaveAttribute('data-set-clock-progress', String(i + 1));
    await setByButtons(page, 5);
    await check(page);
    await expect(face(page)).toHaveAttribute('data-clock-state', 'found');
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-set-clock-summary] li')).toHaveCount(5);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.setClock')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="rainbowLake"]')).toBeVisible();
  await expect(page.locator('[data-set-clock-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('바늘을 손가락으로 돌려서 맞춘다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openClock(page);
  const want = await read(page, 'data-clock-want');
  const box = (await face(page).locator('svg').boundingBox())!;
  const unit = Math.min(box.width, box.height) / 200;
  const at = (deg: number, r: number) => [box.x + box.width / 2 + Math.sin((deg * Math.PI) / 180) * r * unit, box.y + box.height / 2 - Math.cos((deg * Math.PI) / 180) * r * unit] as const;
  const drag = async (from: number, to: number, r: number) => {
    await page.mouse.move(...at(from, r));
    await page.mouse.down();
    const way = ((to - from + 540) % 360) - 180;
    for (let i = 1; i <= 8; i++) await page.mouse.move(...at(from + (way * i) / 8, r));
    await page.mouse.up();
  };
  await drag(0, want.minute * 6, 60); // 겹친 두 바늘의 바깥쪽: 긴바늘
  expect(await read(page, 'data-clock-now')).toEqual({ hour: 12, minute: want.minute });
  await drag(want.minute / 2, (want.hour % 12) * 30 + want.minute / 2, 28);
  expect(await read(page, 'data-clock-now')).toEqual(want);
  await page.screenshot({ path: info.outputPath('set-clock.png') });
  await check(page);
  await expect(face(page)).toHaveAttribute('data-clock-state', 'found');
});

test('틀린 바늘을 알려 주고, 두 번 틀리면 바늘을 맞춰 보여 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 2);
  await openClock(page);
  await expect(page.locator('[data-clock-mark]')).toHaveCount(0);
  await page.getByRole('button', { name: en.math.a11y.hint, exact: true }).click();
  await expect(page.getByText(en.setClock.hint2)).toBeVisible();
  await expect(page.locator('[data-clock-mark]')).toHaveCount(12);
  const want = await read(page, 'data-clock-want');
  await press(page, 'hour+', want.hour % 12);
  await page.locator('[data-clock-check]').dblclick(); // 몇 시는 맞고 몇 분이 틀렸다. 연달아 눌러도 한 번 틀린 것
  await expect(page.getByText(en.setClock.minuteAgain)).toBeVisible();
  await expect(page.locator('[data-clock-look="minute"]')).toHaveCount(1);
  await expect(face(page)).toHaveAttribute('data-clock-state', 'open');
  await expect(page.locator('[data-clock-check]')).toBeDisabled();
  await press(page, want.minute === 5 ? 'minute-' : 'minute+', 1);
  await check(page);
  await expect(face(page)).toHaveAttribute('data-clock-state', 'together');
  expect(await read(page, 'data-clock-now')).toEqual(want);
});

test("마지막 단계는 '1시간 뒤': 지금 시각에서 긴바늘을 돌리면 짧은바늘도 따라간다", async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 3);
  await openClock(page);
  const start = page.locator('[data-example-start]');
  if (await start.count()) await start.click();
  for (let i = 0; i < 5; i++) {
    const want = await read(page, 'data-clock-want');
    const wait = Number(await page.locator('[data-clock-wait]').getAttribute('data-clock-wait'));
    expect(await read(page, 'data-clock-now')).not.toEqual(want);
    await press(page, 'minute+', wait / 15);
    expect(await read(page, 'data-clock-now')).toEqual(want);
    await check(page);
    await expect(face(page)).toHaveAttribute('data-clock-state', 'found');
    await expect(page.locator('[data-clock-wait]')).toHaveCount(0); // 맞추면 그 시각을 보여 준다
    await page.getByRole('button', { name: i === 4 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-set-clock-summary] li')).toHaveCount(5);
});
