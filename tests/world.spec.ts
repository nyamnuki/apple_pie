import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, startApp, collectProblems } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { worldMap, fenceTile, isWalkable, type Tile } from '../src/features/world/worldLayout';

// 셈셈마을 큰 지도 (도트 RPG): 루루가 마을 사이 흙길을 걷고, 마을 대문 앞에 닿으면 들어가 놀이 유형을 고른다.
// 마을마다 상대 친구가 기다린다. 간식가게·대회 천막·루루네 집도 같은 지도 위에 있다.

async function toWorld(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
}
const lulu = (page: Page) => page.locator('[data-lulu]');
async function luluTile(page: Page): Promise<Tile> {
  const [c, r] = ((await lulu(page).getAttribute('data-lulu')) ?? '0,0').split(',').map(Number);
  return { c, r };
}
const reduceMotion = () =>
  localStorage.setItem('mathTown.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}'), reduceMotion: true }));

test('처음 지도: 도트 지도가 깔리고, 루루는 지금 할 마을(도토리 마을) 대문 앞에 선다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  const problems = collectProblems(page);
  await toWorld(page);
  await expect(page.locator('img[data-world-art]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-at', 'village-acornVillage');
  // 마을 이름은 집 위 이름표와 아래 안내 칸에만, 루루 머리 위에는 또 쓰지 않는다
  await expect(page.locator('[data-plate-for="acornVillage"]')).toContainText('Acorn Village');
  await expect(page.locator('[data-bubble]')).toHaveCount(0);
  await expect(page.locator('[data-topics="acornVillage"]')).toBeVisible(); // 이 마을에서 배우는 것
  await expect(page.getByRole('button', { name: 'Go in' })).toBeVisible();
  await expect(page.locator('[data-world] button[data-current]')).toHaveAttribute('data-place', 'village-acornVillage');
  expect(problems).toEqual([]);
});

test('들어가기: 마을 안은 지도 그림 없이 놀이 목록만, 상대 친구는 놀이 화면에', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toWorld(page);
  await page.getByRole('button', { name: 'Go in' }).click();
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible();
  await expect(page.getByRole('button', { name: /Counting Apples/ })).toBeVisible();
  await expect(page.locator('[data-world], [data-world-art]')).toHaveCount(0); // 마을 안에는 지도 그림이 없다
  // 놀이 화면에도 작게 상대 친구
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await expect(page.locator('[data-opponent-lesson]')).toBeVisible();
});

test('열린 다른 마을을 누르면 루루가 걸어가 들어가고, 뒤로 가면 그 마을 대문 앞', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale: 'en' });
  const problems = collectProblems(page);
  await toWorld(page);
  await expect(lulu(page)).toHaveAttribute('data-at', 'village-acornVillage');
  await page.getByRole('button', { name: /^Moonlight Forest/ }).click();
  await expect(lulu(page)).toHaveAttribute('data-walking', ''); // 바로 들어가지 않고 걸어간다
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'village-moonlightForest');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map');
  expect(problems).toEqual([]);
});

test('잠긴 마을: 대문 앞까지는 가서 여는 법을 보고, 들어가지는 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await toWorld(page);
  const forest = page.getByRole('button', { name: /^Moonlight Forest/ });
  await expect(forest).toHaveAttribute('data-locked', '');
  await forest.click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'village-moonlightForest', { timeout: 15_000 });
  await expect(page.getByText('Finish 2 games in Acorn Village to open it. (1/2)')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go in' })).toHaveCount(0);
  await expect(page.locator('[data-world]')).toBeVisible();
  // 울타리 너머(다음 마을 쪽)로는 걸어갈 수 없다
  await page.getByRole('button', { name: /^Crystal Cave/ }).click();
  await page.waitForTimeout(800);
  await expect(lulu(page)).toHaveAttribute('data-at', 'village-moonlightForest');
});

test('키보드: 화살표·WASD 로 한 칸씩, 막힌 칸으로는 안 가고, 대문 앞에서 Enter 로 들어간다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toWorld(page);
  const map = worldMap();
  const fence = fenceTile(map, 1);
  const door = await luluTile(page);
  const dirs = [
    { key: 'ArrowUp', dc: 0, dr: -1 },
    { key: 'ArrowDown', dc: 0, dr: 1 },
    { key: 'ArrowLeft', dc: -1, dr: 0 },
    { key: 'ArrowRight', dc: 1, dr: 0 },
  ];
  const open = dirs.find((d) => isWalkable(map, { c: door.c + d.dc, r: door.r + d.dr }, fence))!;
  const shut = dirs.find((d) => !isWalkable(map, { c: door.c + d.dc, r: door.r + d.dr }, fence));
  const back = dirs.find((d) => d.dc === -open.dc && d.dr === -open.dr)!;
  await page.locator('[data-world]').hover();
  if (shut) {
    await page.keyboard.press(shut.key);
    await page.waitForTimeout(300);
    expect(await luluTile(page)).toEqual(door); // 집·나무·울타리 칸
  }
  await page.keyboard.press(open.key);
  await expect.poll(() => luluTile(page)).toEqual({ c: door.c + open.dc, r: door.r + open.dr });
  await expect(lulu(page)).not.toHaveAttribute('data-walking', '');
  await expect(page.getByText(/Tap a village, shop or tent/)).toBeVisible(); // 문 앞이 아니면 걷는 법
  const wasd = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd' }[back.key as 'ArrowUp'];
  await page.keyboard.press(wasd);
  await expect.poll(() => luluTile(page)).toEqual(door);
  await expect(lulu(page)).toHaveAttribute('data-at', 'village-acornVillage');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible();
});

test('길·풀밭을 누르면 그 근처 길까지 걷기만 하고 들어가지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toWorld(page);
  const map = worldMap();
  const fence = fenceTile(map, 1);
  const door = await luluTile(page);
  // 대문에서 두 줄 아래 길 칸 (같은 화면 안)
  let goal: Tile | null = null;
  for (let c = 0; c < 12 && !goal; c++) if (isWalkable(map, { c, r: door.r + 2 }, fence) && !map.places.some((p) => p.door.c === c && p.door.r === door.r + 2)) goal = { c, r: door.r + 2 };
  expect(goal).not.toBeNull();
  const art = (await page.locator('img[data-world-art]').boundingBox())!;
  const tile = art.width / 12;
  await page.mouse.click(art.x + (goal!.c + 0.5) * tile, art.y + (goal!.r + 0.5) * tile);
  await expect.poll(() => luluTile(page), { timeout: 8000 }).toEqual(goal);
  await expect(lulu(page)).not.toHaveAttribute('data-walking', '');
  await expect(page.locator('[data-world]')).toBeVisible();
});

test('간식가게는 지도 위 길목에서 들르고, 나오면 가게 앞 (저장은 그대로)', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await toWorld(page);
  const before = await readSave(page);
  await page.locator('[data-shop="acornSnacks"]').click();
  await expect(page.getByRole('heading', { name: '도토리 간식점' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: '길로 돌아가기' }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'shop-acornSnacks');
  expect(await readSave(page)).toEqual(before);
});

test('대회 천막을 누르면 걸어가 천하제일 수학대회 광장, 나오면 천막 앞', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toWorld(page);
  await page.locator('[data-festival]').click();
  await expect(page.getByRole('heading', { name: 'Grand Math Festival' })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-place^="booth-"]')).toHaveCount(7);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'festival');
});

test('루루네 집을 누르면 걸어가 방으로 돌아간다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toWorld(page);
  await page.getByRole('button', { name: "Lulu's house" }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Woodland Room', { timeout: 15_000 });
});

test('움직임 줄이기면 걷지 않고 바로 가서 들어간다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale: 'en' });
  await context.addInitScript(reduceMotion);
  await toWorld(page);
  await page.getByRole('button', { name: /^Moonlight Forest/ }).click();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible({ timeout: 1000 });
});

// 화면 배치 (넘침 없음, 누르는 곳 48px 이상, 글자 잘림 없음) + 접근성
const VIEWPORTS = [
  { width: 320, height: 640, xl: false },
  { width: 390, height: 844, xl: false },
  { width: 844, height: 390, xl: false },
  { width: 1024, height: 768, xl: false },
  { width: 320, height: 640, xl: true },
];
for (const locale of ['en', 'ko'] as const) {
  for (const vp of VIEWPORTS) {
    test(`큰 지도·마을 화면 배치 ${locale} ${vp.width}x${vp.height}${vp.xl ? ' 아주 큰 글씨' : ''}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale });
      if (vp.xl) await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ sound: false, music: false, voice: false, breakMinutes: 0, textSize: 'xlarge' })));
      const page = await context.newPage();
      await toWorld(page);
      const issues = (where: string) =>
        page.evaluate((w) => {
          const found: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) found.push(`${w} 가로 넘침`);
          const scene = document.querySelector<HTMLElement>('[data-world]');
          if (scene && scene.getBoundingClientRect().width < 180) found.push(`${w} 그림이 너무 작음`);
          for (const el of document.querySelectorAll<HTMLElement>('button')) {
            const r = el.getBoundingClientRect();
            if (!r.width) continue;
            const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 24);
            if (r.width < 47.5 || r.height < 47.5) found.push(`${w} 작은 버튼 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
            if (el.scrollWidth > el.clientWidth + 1) found.push(`${w} 글자 잘림 ${name}`);
          }
          return found;
        }, where);
      expect(await issues('world')).toEqual([]);
      await page.locator('[data-world] button[data-current]').click();
      await expect(page.locator('[data-hall]')).toBeVisible({ timeout: 15_000 });
      expect(await issues('menu')).toEqual([]);
      await context.close();
    });
  }
  test(`큰 지도·마을 접근성 (${locale})`, async ({ page, context }) => {
    await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale });
    await toWorld(page);
    const axe = async (where: string) => {
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(serious, where).toEqual([]);
    };
    await axe('world');
    await page.getByRole('button', { name: locale === 'ko' ? '들어가기' : 'Go in' }).click();
    await axe('menu');
  });
}

test('마을 간판에 이 마을 스티커 몇 장 모았는지와 다음 스티커 그림자', async ({ page, context }) => {
  const save = makeSave({ completedLessons: ['counting1'] });
  await seed(context, { save: { ...save, game: { ...save.game, stickers: ['apple'] } }, locale: 'en' });
  const problems = collectProblems(page);
  await toWorld(page);
  await page.getByRole('button', { name: 'Go in' }).click();
  const row = page.locator('[data-hall="acornVillage"] [data-hall-stickers]');
  await expect(row).toHaveAttribute('data-hall-stickers', '1/6');
  await expect(row).toContainText('Stickers 1/6');
  await expect(row.locator('[data-hall-next-sticker]')).toHaveAttribute('data-hall-next-sticker', 'acorn');
  await expect(row.locator('.sr-only')).toHaveText('You have 1 of 6 stickers from here. Finish a game to get the next one.');
  expect(problems).toEqual([]);
});

// 2026-12-30 '지도 느낌이 이상하다': 이름표와 이정표 글자가 집을 덮지 않고, 폰에서 도트 그림이 흐릿하게 늘어나지 않는다
for (const [width, height] of [
  [390, 797],
  [768, 1024],
] as const) {
  test(`지도 글자가 집을 덮지 않고 그림은 또렷하다 (${width}x${height})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 3 });
    await seed(context, { save: makeSave({ completedLessons: LESSONS.map((l) => l.id) }), locale: 'ko' });
    const page = await context.newPage();
    await toWorld(page);
    const art = page.locator('img[data-world-art]');
    await expect(art).toHaveCSS('image-rendering', 'pixelated');
    const map = worldMap();
    // 작은 집 그림 자리 (paintWorld.ts 의 cottage: 너비 57점, 마을 맨 윗줄에서 36~96점 아래. 굴뚝은 빼고)
    const homes = map.places.flatMap((p) => (p.kind === 'village' ? [{ id: p.region, x: (p.side === 'left' ? 144 : 208) - 29, y: p.rect.r * 32 + 38 }] : []));
    const covered = await page.evaluate((homes) => {
      const img = document.querySelector('img[data-world-art]')!.getBoundingClientRect();
      const k = img.width / 384;
      const found: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('[data-plate-for], [data-sign-to]')) {
        const r = el.getBoundingClientRect();
        for (const h of homes) {
          const x = img.left + h.x * k;
          const y = img.top + h.y * k;
          const w = Math.min(r.right, x + 58 * k) - Math.max(r.left, x);
          const v = Math.min(r.bottom, y + 58 * k) - Math.max(r.top, y);
          if (w > 3 && v > 3) found.push(`${el.innerText.trim()} → ${h.id} 집 ${Math.round(w)}x${Math.round(v)}`);
        }
      }
      return found;
    }, homes);
    expect(covered).toEqual([]);
    await expect(page.locator('[data-sign-to]')).toHaveCount(map.signs.length);
    await context.close();
  });
}

test('아직 못 가는 울타리 너머의 이정표 글자는 띄우지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toWorld(page);
  await expect(page.locator('[data-sign-to]')).toHaveCount(1);
  await expect(page.locator('[data-sign-to="moonlightForest"]')).toBeVisible();
});
