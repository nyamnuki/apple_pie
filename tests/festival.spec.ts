import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, startApp, collectProblems, playCountingApples } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 천하제일 수학대회: 지도 맨 위 카드, 사과 과수원 이정표, 마을 대회 천막으로 들어가는 축제 광장 (도트 그림, 한 칸씩 걷기).
// 무대에 오르면 그 마을 놀이를 평소와 똑같이 하고, 끝내면 그 마을 메달. 친구들이 응원한다.

const ALL_OPEN = LESSONS.map((l) => l.id); // 모든 마을이 열린 아이

async function toMap(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
}

async function toFestival(page: Page) {
  await toMap(page);
  await page.locator('[data-festival]').click();
  await expect(page.locator('[data-village="festival"]')).toBeVisible();
}
const lulu = (page: Page) => page.locator('[data-lulu]');

test('지도 카드로 광장에 들어가면 무대 7개와 응원하는 친구들이 있고, 뒤로 가면 지도', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  const problems = collectProblems(page);
  await toMap(page);
  await expect(page.locator('[data-festival]')).toContainText('Medals 0 of 7');
  await page.locator('[data-festival]').click();
  await expect(page.getByRole('heading', { name: 'Grand Math Festival' })).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,12');
  await expect(page.locator('[data-place^="booth-"]')).toHaveCount(7);
  await expect(page.getByRole('button', { name: 'Stage 1: Acorn Village' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stage 2: Moonlight Forest, locked' })).toBeVisible();
  // 놀이를 아직 안 한 아이: 도토·모모가 응원 (반려 친구는 스티커를 모으면 함께)
  await expect(page.locator('[data-cheer]')).toHaveCount(2);
  // 놀이 목록 버튼은 마을에만
  await expect(page.getByRole('button', { name: 'See the game list' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('무대 놀이를 끝까지 하면 그 마을 메달을 받고, 무대 앞으로 돌아와 친구들이 응원한다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await toFestival(page);
  // 무대를 누르면 배움터처럼 걸어가 바로 오른다. 오늘의 놀이는 그 마을에서 가장 덜 해 본 놀이
  await page.getByRole('button', { name: 'Stage 1: Acorn Village' }).click();
  await expect(page.getByRole('heading', { name: 'Which Has More?' })).toBeVisible();
  // 살펴보기에서 바로 나가면 메달 없이 무대 앞으로
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-village="festival"]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '2,5');
  await expect(page.locator('[data-cheer-line]')).toHaveCount(0);
  expect((await readSave(page))?.game?.festivalMedals ?? []).toEqual([]);
});

test('사과 세기 무대: 끝내면 메달이 저장되고 응원 문장, 지도 카드에 1/7', async ({ page, context }) => {
  // 사과 세기를 아직 안 했으면 도토리 마을 무대의 오늘 놀이는 사과 세기
  await seed(context, { save: makeSave(), locale: 'en' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Go back' }).click(); // 첫 놀이 대신 방으로
  await page.getByRole('button', { name: 'Play' }).click();
  await page.locator('[data-festival]').click();
  await page.getByRole('button', { name: 'Stage 1: Acorn Village' }).click();
  await expect(page.getByRole('heading', { name: 'Counting Apples' })).toBeVisible();
  await playCountingApples(page, false);
  await expect(page.getByRole('button', { name: 'More games' })).toBeVisible();
  await expect.poll(async () => (await readSave(page))?.game?.festivalMedals).toEqual(['acornVillage']);
  await page.getByRole('button', { name: 'More games' }).click();
  await expect(page.locator('[data-village="festival"]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '2,5');
  await expect(page.locator('[data-cheer-line]')).toHaveText('Acorn Village medal! Everyone is cheering!');
  await expect(page.getByRole('button', { name: 'Stage 1: Acorn Village, medal' })).toBeVisible();
  await expect(page.getByText('Medals 1 of 7')).toBeVisible();
  // 사과 세기를 끝냈으니 마을 진행에도 그대로 들어간다
  expect((await readSave(page)).game.completedLessons).toContain('counting1');
  // 걸으면 응원 문장은 평소 안내로
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.keyboard.press('ArrowRight');
  await expect(lulu(page)).toHaveAttribute('data-lulu', '3,5');
  await expect(page.locator('[data-cheer-line]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-festival]')).toContainText('Medals 1 of 7');
});

test('잠긴 무대는 여는 법을 알려 주고 올라가지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await toFestival(page);
  await page.getByRole('button', { name: '2번 무대: 달빛 숲, 잠겨 있어요' }).click();
  await expect(page.getByText('도토리 마을에서 놀이를 2개 끝내면 열려요.')).toBeVisible();
  await expect(page.locator('[data-enter]')).toHaveCount(0);
  await expect(page.locator('[data-village="festival"]')).toBeVisible();
});

test('사과 과수원 위 출구로 걸어 들어가고, 아래 출구로 과수원에 돌아온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ALL_OPEN }), locale: 'en' });
  await toMap(page);
  await page.getByRole('button', { name: /^Apple Orchard/ }).click();
  // 수채화 과수원: 이정표를 누르면 길을 따라 걸어가 광장으로
  await page.getByRole('button', { name: 'To Grand Math Festival' }).click();
  await expect(page.locator('[data-village="festival"]')).toBeVisible({ timeout: 8000 });
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,12');
  // 메달 7개 무대가 모두 열려 있다
  await expect(page.locator('[data-place^="booth-"][aria-label$="locked"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'To Apple Orchard' }).click();
  await expect(page.locator('[data-village="appleOrchard"]')).toBeVisible();
  // 과수원 이정표 바로 안쪽 (그림 높이의 %)
  const [, y] = ((await lulu(page).getAttribute('data-lulu')) ?? '0,0').split(',').map(Number);
  expect(y).toBeLessThan(25);
  await expect(lulu(page)).not.toHaveAttribute('data-at', /.+/);
});

test('과수원이 아직 닫혀 있으면 광장 아래 출구는 지도로', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toFestival(page);
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible();
});

test('키보드: 화살표·WASD 로 걷고, 무대 앞에서 Enter 로 오른다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await toFestival(page);
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  // (4,12) → 위로 걸어 (4,5) → 왼쪽 (3,5),(2,5) = 1번 무대 앞
  for (let i = 0; i < 7; i++) await page.keyboard.press(i % 2 ? 'w' : 'ArrowUp');
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,5');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('a');
  await expect(lulu(page)).toHaveAttribute('data-lulu', '2,5');
  await page.keyboard.press('ArrowUp'); // (2,4) 는 천막 → 못 감
  await expect(lulu(page)).toHaveAttribute('data-lulu', '2,5');
  await expect(page.getByText('Stage 1: Acorn Village')).toBeVisible();
  await expect(page.getByText("Today's game: Which Has More?")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go up' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Which Has More?' })).toBeVisible();
});

test('움직임 줄이기: 걷지 않고 바로 도착하고, 응원하는 친구들도 가만히', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await context.addInitScript(() => {
    const cur = JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}');
    localStorage.setItem('mathTown.settings', JSON.stringify({ ...cur, reduceMotion: true }));
  });
  await toFestival(page);
  const names = await page.locator('[data-cheer] > span').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((n) => n === 'none')).toBe(true);
  await page.getByRole('button', { name: 'Stage 7: Apple Orchard, locked' }).click();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,2', { timeout: 300 });
});

test('움직임을 줄이지 않으면 친구들이 살랑살랑 응원한다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await toFestival(page);
  const names = await page.locator('[data-cheer] > span').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  expect(names.every((n) => n === 'bob')).toBe(true);
});

// 화면 배치 (넘침 없음, 누르는 곳 48px 이상, 글자 잘림 없음) + 접근성
const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
];
for (const locale of ['en', 'ko'] as const) {
  for (const vp of VIEWPORTS) {
    test(`대회 광장·지도 카드 배치 ${locale} ${vp.width}x${vp.height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: vp });
      await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale });
      const page = await context.newPage();
      const check = () =>
        page.evaluate(() => {
          const found: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
          for (const el of document.querySelectorAll<HTMLElement>('button')) {
            const r = el.getBoundingClientRect();
            if (!r.width) continue;
            const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 24);
            if (r.width < 47.5 || r.height < 47.5) found.push(`작은 버튼 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
            if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
          }
          return found;
        });
      await toMap(page);
      await page.locator('[data-festival]').scrollIntoViewIfNeeded();
      expect(await check()).toEqual([]);
      await page.locator('[data-festival]').click();
      await expect(page.locator('[data-village="festival"]')).toBeVisible();
      const scene = (await page.locator('[data-village]').boundingBox())!;
      expect(scene.width).toBeGreaterThanOrEqual(180);
      expect(await check()).toEqual([]);
      // 잠긴 무대 앞 안내 (여는 법)
      await page.getByRole('button', { name: /^(Stage 3|3번 무대)/ }).click();
      await expect(lulu(page)).toHaveAttribute('data-lulu', '2,8');
      expect(await check()).toEqual([]);
      // 열린 무대 앞 안내 (오늘의 놀이·올라가기): 키보드로 한 칸 위 → 아래
      await page.locator('body').click({ position: { x: 1, y: 1 } });
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowLeft');
      await expect(lulu(page)).toHaveAttribute('data-lulu', '2,5');
      await expect(page.locator('[data-enter]')).toBeVisible();
      expect(await check()).toEqual([]);
      await context.close();
    });
  }
  test(`대회 광장 접근성 (${locale})`, async ({ page, context }) => {
    await seed(context, { save: { ...makeSave({ completedLessons: ['counting1'] }) }, locale });
    await toFestival(page);
    await page.getByRole('button', { name: /^(Stage 2|2번 무대)/ }).click(); // 잠긴 무대 앞에서 안내까지
    await expect(lulu(page)).toHaveAttribute('data-lulu', '7,5');
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(serious).toEqual([]);
  });
}
