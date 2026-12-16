import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, startApp, collectProblems } from './helpers';

// 걸어 다니는 마을 (수채화 그림): 누르면 루루가 그림 속 길을 따라 걷고, 문 앞에서 들어간다. 키보드로도 걷는다.

async function toVillage(page: Page, village: RegExp) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await page.getByRole('button', { name: village }).click();
  await expect(page.locator('[data-village]')).toBeVisible();
}
const lulu = (page: Page) => page.locator('[data-lulu]');
// 루루가 선 자리 (그림 너비·높이에 대한 %)
async function luluAt(page: Page) {
  const [x, y] = ((await lulu(page).getAttribute('data-lulu')) ?? '0,0').split(',').map(Number);
  return { x, y };
}
// 그림 위 (x%, y%) 누르기
async function tapScene(page: Page, x: number, y: number) {
  const box = (await page.locator('[data-village]').boundingBox())!;
  await page.mouse.click(box.x + (box.width * x) / 100, box.y + (box.height * y) / 100);
}

test('수채화 마을 그림이 깔리고, 들어오면 아래 입구 안쪽에 선다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  const problems = collectProblems(page);
  await toVillage(page, /^Acorn Village/);
  await expect(page.locator('[data-village][data-painted] > img')).toHaveAttribute('src', /village-acorn-village/);
  await expect(lulu(page)).not.toHaveAttribute('data-at', /.+/);
  expect((await luluAt(page)).y).toBeGreaterThan(80);
  expect(problems).toEqual([]);
});

test('배움터를 누르면 루루가 걸어가 그 놀이가 열리고, 끝내고 나가면 그 문 앞으로 돌아와 Enter 로 다시 들어간다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  const problems = collectProblems(page);
  await toVillage(page, /^Acorn Village/);
  await page.getByRole('button', { name: /^Counting Apples hall/ }).click();
  await expect(lulu(page)).toHaveAttribute('data-walking', ''); // 바로 들어가지 않고 걸어간다
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible({ timeout: 8000 }); // 놀이 살펴보기
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-at', 'hall-counting1'); // 사과 세기 배움터 문 앞
  await expect(page.locator('[data-bubble="hall-counting1"]')).toHaveText('Counting Apples hall'); // 머리 위 말풍선
  await expect(page.getByRole('button', { name: 'Go in' })).toBeVisible();
  await page.locator('body').click({ position: { x: 1, y: 1 } }); // 버튼 밖에 초점
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('키보드: 화살표·WASD 를 누르고 있으면 걷고, 길 밖(그림 아래 끝)으로는 나가지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  const a = await luluAt(page);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowUp');
  await expect.poll(async () => (await luluAt(page)).y).toBeLessThan(a.y - 4);
  const b = await luluAt(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(500);
  await page.keyboard.up('w');
  await expect.poll(async () => (await luluAt(page)).y).toBeLessThan(b.y - 2);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowDown');
  const c = await luluAt(page);
  expect(c.y).toBeGreaterThan(a.y);
  expect(c.y).toBeLessThanOrEqual(100); // 그림 아래 끝에서 멈춘다
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowRight');
  expect((await luluAt(page)).x).toBeLessThan(80); // 길 오른쪽 풀숲으로는 못 들어간다
});

test('길·풀밭을 누르면 (길 밖이면 가장 가까운 길까지) 걷기만 하고 들어가지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await tapScene(page, 92, 22); // 오른쪽 위 풀숲 → 가장 가까운 길 끝
  await expect.poll(async () => (await luluAt(page)).x, { timeout: 8000 }).toBeGreaterThan(85);
  await expect(lulu(page)).not.toHaveAttribute('data-walking', '');
  await expect(page.locator('[data-village]')).toBeVisible();
});

test('간식가게는 마을 안에서 들르고, 나오면 가게 앞', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  const before = await (async () => {
    await toVillage(page, /^도토리 마을/);
    return readSave(page);
  })();
  await page.getByRole('button', { name: '도토리 간식점' }).click();
  await expect(page.getByRole('heading', { name: '도토리 간식점' })).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: '길로 돌아가기' }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'shop-acornSnacks');
  expect(await readSave(page)).toEqual(before);
});

test('수학대회 천막은 아직 닫혀 있다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.getByRole('button', { name: 'Math Contest tent, locked' }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'contest', { timeout: 8000 });
  await expect(page.getByText('The Math Contest opens later. Practice in the halls first!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go in' })).toHaveCount(0);
});

test('이정표(위 출구): 잠긴 다음 마을은 여는 법을 알려 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.getByRole('button', { name: /^To Moonlight Forest, locked/ }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'exit-north', { timeout: 8000 });
  await expect(page.getByText('Finish 2 games in Acorn Village to open it.')).toBeVisible();
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible();
});

test('이정표: 열리면 걸어서 다음 마을로, 아래 입구로 돌아오면 이정표 안쪽', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.getByRole('button', { name: /^To Moonlight Forest$/ }).click();
  await expect(page.locator('[data-village="moonlightForest"]')).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('heading', { name: 'Moonlight Forest' })).toBeVisible();
  expect((await luluAt(page)).y).toBeGreaterThan(80);
  await page.getByRole('button', { name: /^To Acorn Village/ }).click();
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible({ timeout: 8000 });
  expect((await luluAt(page)).y).toBeLessThan(25); // 이정표 바로 안쪽
  await expect(lulu(page)).not.toHaveAttribute('data-at', /.+/);
});

test('목록 버튼으로 놀이 목록, 거기서 뒤로 가면 마을, 마을에서 뒤로 가면 지도', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await toVillage(page, /^도토리 마을/);
  await page.getByRole('button', { name: '놀이 목록으로 보기' }).click();
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible();
  await page.getByRole('button', { name: '뒤로 가기' }).click();
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible();
  await page.getByRole('button', { name: '뒤로 가기' }).click();
  await expect(page.getByRole('heading', { name: '지도' })).toBeVisible();
});

test('움직임 줄이기면 누른 곳으로 걷지 않고 바로 가고, 방향키 걷기는 그대로 된다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await context.addInitScript(() => {
    const cur = JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}');
    localStorage.setItem('mathTown.settings', JSON.stringify({ ...cur, reduceMotion: true }));
  });
  await toVillage(page, /^Acorn Village/);
  await tapScene(page, 92, 22);
  await expect.poll(async () => (await luluAt(page)).x, { timeout: 300 }).toBeGreaterThan(85);
  await expect(lulu(page)).not.toHaveAttribute('data-walking', '');
  await page.getByRole('button', { name: 'Acorn Snack Shop' }).click();
  await expect(page.getByRole('heading', { name: 'Acorn Snack Shop' })).toBeVisible({ timeout: 1000 });
  await page.getByRole('button', { name: 'Back to the road' }).click();
  await expect(lulu(page)).toHaveAttribute('data-at', 'shop-acornSnacks');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  const a = await luluAt(page);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowUp');
  await expect.poll(async () => (await luluAt(page)).y).not.toBe(a.y);
});

test('해 본 놀이의 배움터는 이름에 "Played"', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await expect(page.getByRole('button', { name: 'Counting Apples hall, Played' })).toBeVisible();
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
    test(`마을 화면 배치 ${locale} ${vp.width}x${vp.height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: vp });
      await seed(context, { save: makeSave(), locale });
      const page = await context.newPage();
      await toVillage(page, /^(Acorn Village|도토리 마을)/);
      const issues = await page.evaluate(() => {
        const found: string[] = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
        const scene = document.querySelector<HTMLElement>('[data-village]')!.getBoundingClientRect();
        if (scene.width < 180) found.push(`장면이 너무 작음 ${Math.round(scene.width)}`);
        for (const el of document.querySelectorAll<HTMLElement>('button')) {
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 24);
          if (r.width < 47.5 || r.height < 47.5) found.push(`작은 버튼 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
        }
        return found;
      });
      expect(issues).toEqual([]);
      await context.close();
    });
  }
  test(`마을 접근성 (${locale})`, async ({ page, context }) => {
    await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale });
    await toVillage(page, /^(Acorn Village|도토리 마을)/);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(serious).toEqual([]);
  });
}
