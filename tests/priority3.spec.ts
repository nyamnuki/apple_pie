import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, startApp, goToRegion, playCountingApples, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 개선 프롬프트 3순위: 오늘의 모험 끝(마무리 장면), 어른 화면 '이번 주 한눈에', 처음 보는 화면 한 번만 안내

// 오늘 이미 놀이 2개를 끝낸 아이 (따로 된 칸 mathTown.dayLog, 진행 저장과 상관없다)
async function seedDayLog(context: BrowserContext, lessons: string[], stickers: string[], bonus?: string[]) {
  await context.addInitScript(
    ([ls, ss, bs]) => {
      if (sessionStorage.getItem('__dayLogSeeded')) return;
      sessionStorage.setItem('__dayLogSeeded', '1');
      const d = new Date();
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem('mathTown.dayLog', JSON.stringify({ date, lessons: ls, stickers: ss, shownAt: 0, restAt: null, ...(bs ? { bonus: bs } : {}) }));
    },
    [lessons, stickers, bonus] as const,
  );
}

async function toWrapUp(page: Page, context: BrowserContext, bonus?: string[]) {
  await seed(context, { save: makeSave({ completedLessons: ['addition1', 'subtraction1'] }) });
  await seedDayLog(context, ['addition1', 'subtraction1'], ['acorn', 'flower'], bonus);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page); // 오늘 세 번째 놀이
  // 보상 화면이 먼저 그대로 나온다
  await expect(page.locator('[data-wrap-up]')).toHaveCount(0);
  const next = page.getByRole('button', { name: /^Next: / });
  const title = ((await next.textContent()) ?? '').replace(/^Next: /, '').trim();
  await next.click();
  await expect(page.locator('[data-wrap-up]')).toBeVisible();
  return title;
}

test('오늘의 모험 끝: 낮에는 간식 먹고 쉬고, 밤에만 잘 시간 (z 표시도 밤에만)', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date(2026, 11, 20, 10, 0));
  await toWrapUp(page, context);
  await expect(page.getByText('Lulu is going to have a snack and a little rest.', { exact: false })).toBeVisible();
  await expect(page.locator('[data-wrap-sleepy]')).toHaveCount(0);
});

test('오늘의 모험 끝: 오늘 한 보너스 놀이도 그림과 이름으로 함께 보인다', async ({ page, context }, info) => {
  test.setTimeout(120_000);
  await toWrapUp(page, context, ['balance', 'quick', 'starLine', 'numberBoard', 'tenPairs']);
  await expect(page.getByText('Games played today: 8.', { exact: false })).toBeVisible();
  await expect(page.locator('[data-wrap-games] li')).toHaveCount(8);
  await expect(page.locator('[data-wrap-bonus]')).toHaveCount(5);
  await expect(page.locator('[data-wrap-bonus="balance"]')).toContainText(en.balance.title);
  await expect(page.locator('[data-wrap-bonus] svg')).toHaveCount(5);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  for (const [w, h] of [[320, 640], [844, 390], [412, 839]]) {
    await page.setViewportSize({ width: w, height: h });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // 이름이 칸 밖으로 나가지 않는다
    expect(await page.locator('[data-wrap-bonus]').evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth))).toBe(true);
  }
  await page.screenshot({ path: info.outputPath('wrap-bonus.png'), fullPage: true });
});

test('오늘의 모험 끝: 저녁·밤에는 잘 시간', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date(2026, 11, 20, 20, 30));
  await toWrapUp(page, context);
  await expect(page.getByText('Lulu is getting sleepy.', { exact: false })).toBeVisible();
  await expect(page.locator('[data-wrap-sleepy]')).toHaveCount(1);
});

test('놀이 3개를 끝내면 보상 다음에 오늘의 모험 끝. 기본은 오늘은 여기까지 (처음 화면으로)', async ({ page, context }) => {
  const problems = collectProblems(page);
  await toWrapUp(page, context);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("Today's adventure is done");
  await expect(page.getByText('Games played today: 3.', { exact: false })).toBeVisible();
  await expect(page.locator('[data-wrap-games] li')).toHaveCount(3);
  expect(await page.locator('[data-wrap-stickers] li').count()).toBeGreaterThanOrEqual(2);
  // 받은 스티커 아래 다음 선물까지 남은 장수
  await expect(page.locator('[data-wrap-gift] [role="progressbar"]')).toHaveAttribute('aria-valuetext', /^Collect \d+ more for the next present$/);
  // 연속 일수·점수 같은 말은 없다
  await expect(page.locator('main')).not.toContainText(/streak|in a row|score|points/i);
  // 오늘은 여기까지가 앞(기본) 버튼
  const stop = page.locator('[data-wrap-stop]');
  const more = page.locator('[data-wrap-more]');
  await expect(stop).toHaveText(/That's all for today/);
  await expect(more).toHaveText(/Play more/);
  const [sy, my] = await Promise.all([stop.boundingBox(), more.boundingBox()]);
  // 위에, 낮은 화면(높이 700 이하)에서는 같은 줄의 왼쪽에. 넓이도 더 넓다
  expect(sy!.y + sy!.x).toBeLessThan(my!.y + my!.x);
  expect(sy!.y).toBeLessThanOrEqual(my!.y);
  expect(sy!.width).toBeGreaterThanOrEqual(my!.width);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  for (const [w, h] of [[320, 640], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const b of await page.locator('main button').all()) {
      const box = await b.boundingBox();
      if (box) expect(box.height).toBeGreaterThanOrEqual(47.5);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });

  const before = await readSave(page);
  await stop.click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.locator('[data-today-kind]')).toHaveCount(0); // 그만하기로 한 날은 오늘의 놀이 버튼을 숨긴다
  expect(await readSave(page)).toEqual(before); // 진행 저장은 그대로
  expect(before.game.completedLessons).toContain('counting1');
  expect(problems).toEqual([]);
});

test('더 하기를 고르면 가려던 다음 놀이로 가고, 다음 3개를 끝낼 때까지 다시 안 나온다', async ({ page, context }) => {
  const title = await toWrapUp(page, context);
  await page.locator('[data-wrap-more]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.dayLog') ?? 'null'));
  expect(log.lessons).toHaveLength(3);
  expect(log.shownAt).toBe(3);
});

test('어른 화면 맨 위 이번 주 한눈에: 끝낸 놀이, 힌트를 많이 본 것과 집에서 해 볼 놀이', async ({ page, context }) => {
  const now = new Date().toISOString();
  await seed(context, {
    save: makeSave({
      completedLessons: ['counting1', 'addition1'],
      lessonStats: {
        counting1: { plays: 1, firstTry: 0, hints: 3, lastPlayed: now },
        addition1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: now },
      },
    }),
  });
  // 오늘 10분 논 기록 (따로 된 칸 mathTown.playTime, 진행 저장과 상관없다)
  await context.addInitScript(() => {
    if (sessionStorage.getItem('__playTimeSeeded')) return;
    sessionStorage.setItem('__playTimeSeeded', '1');
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('mathTown.playTime', JSON.stringify({ [key]: 600, '2000-01-01': 900 }));
    localStorage.setItem('mathTown.bonusDays', JSON.stringify({ [key]: 2 }));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  for (let i = 0; i < 2; i++) {
    const q = await page.locator('[aria-live="polite"]').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Grown-up settings');
  const card = page.locator('[data-glance]');
  await expect(card).toBeVisible();
  await expect(card).toContainText('This week at a glance');
  await expect(card.locator('[data-glance-home="counting"]')).toBeVisible();
  // 놀이 시간: 지난 7일과 오늘 (오래된 날은 빼고, 이 시험 동안 몇 초 더 셀 수 있다)
  await expect(card.locator('[data-glance-time]')).toContainText(/Play time: about 1[01] min in the last 7 days, 1[01] min today/);
  // 이번 주 막대: 오늘 칸에 그날 놀이 시간
  const todayBar = page.getByRole('region', { name: 'This week', exact: true }).getByRole('listitem').last();
  await expect(todayBar).toHaveAccessibleName(/^Today: 0, bonus games: 2, 1[01] min$/);
  // 보너스 놀이만 한 날도 막대가 보인다 (다른 색, 무슨 색인지 위에 적힌다)
  await expect(todayBar.locator('[data-bonus-count="2"]')).toBeVisible();
  await expect(page.locator('[data-week-bonus="2"]')).toContainText('Bonus games: 2');
  // 어른 화면 내용 가운데 맨 위
  const first = await page.evaluate(() => {
    const g = document.querySelector('[data-glance]')!.getBoundingClientRect().top;
    return [...document.querySelectorAll('main section, main [data-glance]')].every((e) => e.getBoundingClientRect().top >= g - 1);
  });
  expect(first).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('어른 화면 이번 주 한눈에: 힌트를 많이 본 놀이가 없어도 이번 주에 한 놀이로 집에서 해 볼 놀이', async ({ page, context }) => {
  const now = new Date().toISOString();
  await seed(context, {
    save: makeSave({ completedLessons: ['counting1', 'addition1'], lessonStats: { addition1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: now } } }),
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  for (let i = 0; i < 2; i++) {
    const q = await page.locator('[aria-live="polite"]').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
  }
  const card = page.locator('[data-glance]');
  await expect(card).toContainText('No game needed many hints this week.');
  await expect(card.locator('[data-glance-played][data-glance-home="addition"]')).toContainText('Put out 2 toys, add 3 more');
  expect((await new AxeBuilder({ page }).include('[data-glance]').analyze()).violations).toEqual([]);
});

test('공방은 처음 한 번만 손가락으로 누를 곳을 알려 준다 (진행 저장은 그대로)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  const before = await readSave(page);
  await page.getByRole('button', { name: 'Workshop' }).click();
  const hint = page.locator('[data-first-visit="workshop"]');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('When you have enough, tap here!');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // 아무 데나 누르면 사라진다. 손가락 그림은 누르기를 막지 않는다
  await page.getByRole('heading', { level: 1 }).click();
  await expect(hint).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.firstVisit') ?? '[]'))).toContain('workshop');
  expect(await readSave(page)).toEqual(before);

  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(hint).toHaveCount(0); // 두 번째부터는 안 나온다
});

test('작은 휴대폰에서도 공방 손가락 그림과 종류 탭이 잘리지 않는다', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await seed(context, { save: makeSave({ resources: { acorn: 3, apple: 1 }, completedLessons: ['counting1', 'addition1'] }), locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '공방' }).click();
  const hint = page.locator('[data-first-visit="workshop"]');
  await expect(hint).toBeVisible();
  // 만들기 버튼이 화면 아래로 밀려 있어도 손가락은 화면 안에 다 보인다
  const hand = await hint.locator('svg').first().boundingBox();
  expect(hand).not.toBeNull();
  expect(hand!.y).toBeGreaterThanOrEqual(0);
  expect(hand!.y + hand!.height).toBeLessThanOrEqual(640);
  // 종류 탭 띠가 납작하게 눌려 탭이 잘리지 않는다 (전에는 '다음 목표' 아래에서 몇 픽셀만 보였다)
  const fits = await page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]')!.getBoundingClientRect();
    const tab = document.querySelector('[role="tab"]')!.getBoundingClientRect();
    return list.height >= 52 && tab.top - list.top >= 2 && list.bottom - tab.bottom >= 2 && tab.left - list.left >= 2;
  });
  expect(fits).toBe(true);
});

test('방 꾸미기 처음 안내는 가구 칸을 가리키고, 한국어로도 나온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '방 꾸미기' }).click();
  const hint = page.locator('[data-first-visit="decorate"]');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('가구를 하나 골라 방에 놓아 보세요!');
  for (const [w, h] of [[320, 640], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
