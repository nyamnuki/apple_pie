import { test, expect } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 주소창이 있는 아이폰 사파리처럼 낮은 세로 화면 (홈 화면에 설치하면 더 길다)
const QUIET = { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true };
const ALL = LESSONS.map((l) => l.id);

test.beforeEach(async ({ context }) => {
  await context.addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), QUIET);
});

for (const [locale, width, height] of [['ko', 390, 664], ['en', 390, 664], ['ko', 375, 553], ['en', 375, 553], ['ko', 750, 340], ['en', 750, 340]] as const)
  test(`아이폰 사파리 크기에서 내 방 메뉴 여섯 개가 밀지 않아도 다 보인다 ${locale} ${width}×${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ALL }), locale });
    await page.goto('/');
    await startApp(page);
    const menu = page.locator('nav.grid button');
    await expect(menu).toHaveCount(6);
    for (const box of await menu.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(box.bottom, `메뉴 아래 끝 / ${height}`).toBeLessThanOrEqual(height);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(63.5);
    }
    // 방도 너무 작아지지 않는다
    expect((await page.locator('main section').first().boundingBox())!.height).toBeGreaterThanOrEqual(height === 553 ? 109 : 149);
    // 읽어 주기를 꺼도(QUIET) 루루의 안내가 보인다: 낮은 화면에서는 방 그림 위에 겹치고, 누르면 치운다
    const tip = page.locator('[data-room-tip]');
    await expect(tip).toBeVisible();
    if (height <= 600) {
      const room = (await page.locator('main section').first().boundingBox())!;
      const b = (await tip.boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(room.y + room.height + 1);
      expect(b.x + b.width).toBeLessThanOrEqual(room.x + room.width + 1);
      expect(b.y).toBeGreaterThanOrEqual(room.y - 1);
      await tip.click({ position: { x: 20, y: 20 } });
      await expect(tip).toBeHidden();
    }
  });

// 빼기는 안내가 길어 놀이판이 가장 좁다
for (const [width, height, board] of [[390, 664, 230], [375, 553, 150]] as const)
  test(`낮은 화면 ${width}×${height}에서도 '다음'이 보이고 놀이판이 넉넉하다`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ALL.filter((x) => x !== 'subtraction1') }), locale: 'ko' });
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: '놀이하기', exact: true }).click();
    await goToRegion(page, /^도토리 마을/);
    await page.getByRole('button', { name: '빼기' }).first().click();
    const next = page.getByRole('button', { name: '다음', exact: true });
    await expect(next).toBeVisible();
    const box = (await next.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect((await page.locator('[data-play-board]').boundingBox())!.height).toBeGreaterThanOrEqual(board);
  });

// 만져 보기: 눌러야 할 물건이 놀이판 아래로 숨으면 아이가 밀어 볼 줄 몰라 막힌다
// 390×664 는 아이폰 14, 375×629 는 아이폰 13 미니의 사파리
for (const [id, title, label, region, width, height] of [
  ['addition1', '더하기', '이것 더하기', /^도토리 마을/, 390, 664],
  ['comparing1', '어느 쪽이 더 많을까?', '짝 짓기', /^도토리 마을/, 390, 664],
  ['subtraction1', '빼기', /^이것 덜어 내기/, /^도토리 마을/, 375, 629],
  ['clock2', '30분', '긴바늘 돌리기', /^바람 언덕/, 375, 629],
  // 아이폰 SE 의 사파리
  ['addition1', '더하기', '이것 더하기', /^도토리 마을/, 375, 553],
  ['subtraction1', '빼기', /^이것 덜어 내기/, /^도토리 마을/, 375, 553],
  ['comparing1', '어느 쪽이 더 많을까?', '짝 짓기', /^도토리 마을/, 375, 553],
  // 옆으로 돌린 아이폰 14 의 사파리는 높이가 340
  ['addition1', '더하기', '이것 더하기', /^도토리 마을/, 750, 340],
  ['subtraction1', '빼기', /^이것 덜어 내기/, /^도토리 마을/, 750, 340],
  ['clock2', '30분', '긴바늘 돌리기', /^바람 언덕/, 750, 340],
  ['shapes1', '도형 찾기', /^(동그라미|네모|세모)$/, /^달빛 숲/, 375, 553],
] as const)
  test(`아이폰 사파리 크기에서 누를 물건이 모두 놀이판 안에 보인다: ${title} ${width}×${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ALL.filter((x) => x !== id) }), locale: 'ko' });
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: '놀이하기', exact: true }).click();
    await goToRegion(page, region);
    await page.getByRole('button', { name: title }).first().click();
    // 살펴보기와 만져 보기 모두 '다음'이 밀지 않아도 보인다
    const next = page.getByRole('button', { name: '다음', exact: true });
    const nextFits = () => expect(async () => { const b = (await next.boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(height); }).toPass({ timeout: 5000 });
    await nextFits();
    await next.click();
    await nextFits();
    const items = page.getByRole('button', { name: label });
    await expect(items.first()).toBeVisible();
    await expect(async () => {
      const board = (await page.locator('[data-play-board]').boundingBox())!;
      for (const box of await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
        expect(box.top).toBeGreaterThanOrEqual(board.y - 1);
        expect(box.bottom).toBeLessThanOrEqual(board.y + board.height + 1);
      }
    }).toPass({ timeout: 5000 });
    // 끝까지 옮기면 다음으로 갈 수 있다
    if (id === 'shapes1') return; // 다른 도형은 눌러도 그대로 남는다
    while (await items.count()) await items.first().click();
    await expect(page.getByRole('button', { name: '다음', exact: true })).toBeEnabled();
  });

test('옆으로 돌린 아이폰에서도 구슬 목걸이 상자 여섯 개가 밀지 않아도 다 보인다', async ({ page, context }) => {
  await page.setViewportSize({ width: 750, height: 340 });
  await seed(context, { save: makeSave({ completedLessons: ALL.filter((x) => x !== 'chain1') }), locale: 'en' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Windy Hill/);
  await page.getByRole('button', { name: /Bead Necklace/ }).click();
  const boxes = page.locator('[data-demo-box]');
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const allFit = () =>
    expect(async () => {
      await expect(boxes).toHaveCount(6);
      const board = (await page.locator('[data-play-board]').boundingBox())!;
      const rows = await boxes.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
      expect(rows[0].top).toBeGreaterThanOrEqual(board.y - 1);
      expect(rows[5].bottom).toBeLessThanOrEqual(board.y + board.height + 1);
      const b = (await next.boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(340);
    }).toPass({ timeout: 5000 });
  await allFit();
  await next.click();
  await allFit();
  // 누르는 상자는 손가락 크기 그대로
  const tap = page.getByRole('button', { name: 'Box 2', exact: true });
  expect((await tap.boundingBox())!.height).toBeGreaterThanOrEqual(47.5);
  await tap.click();
  await expect(next).toBeEnabled();
});

// 반대로 넓은 화면: 첫 단계부터 물건이 커진다 (예전에는 물건 수가 바뀐 뒤에야 놀이판을 재서, 첫 두 단계는 작게 나왔다)
test('태블릿에서는 살펴보기부터 물건이 크다', async ({ page, context }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기', exact: true }).click();
  await goToRegion(page, /^도토리 마을/);
  await page.getByRole('button', { name: '더하기' }).first().click();
  await expect(page.locator('[data-play-scale]')).not.toHaveAttribute('data-play-scale', '1.00');
  expect((await page.locator('[data-token]').first().boundingBox())!.width).toBeGreaterThan(80);
});

for (const [width, height] of [[390, 664], [750, 340]] as const)
  test(`방 꾸미기에서 작은 가구도 손가락 크기로 누를 수 있다 ${width}×${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: ALL }), locale: 'en' });
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: 'Decorate' }).click();
    const taps = page.locator('rect[data-tap]');
    await expect(taps.first()).toBeAttached();
    // 방 크기를 잰 뒤에 누를 자리가 커진다 (useTapSize): 붙자마자 재면 아직 0 일 수 있다
    await expect(async () => {
      for (const box of await taps.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect)))
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.5);
    }).toPass({ timeout: 5000 });

    // 화분 그림 바로 바깥의 넉넉한 자리를 눌러도 화분이 골라진다
    const spot = await page.locator('rect[data-tap^="flowerPot"]').evaluate((el) => {
      const b = el.getBoundingClientRect();
      for (let y = b.top + 2; y < b.bottom; y += 3)
        for (let x = b.left + 2; x < b.right; x += 3) if (document.elementFromPoint(x, y) === el) return { x, y };
      return null;
    });
    expect(spot).not.toBeNull();
    await page.mouse.click(spot!.x, spot!.y);
    await expect(page.getByRole('button', { name: 'Put away' })).toBeVisible();
    await expect(page.locator('g[aria-pressed="true"]')).toHaveAttribute('aria-label', /Flower Pot/);
  });
