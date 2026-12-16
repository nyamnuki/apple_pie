import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, startApp, collectProblems } from './helpers';

// 걸어 다니는 마을: 누르면 루루가 길을 따라 걷고, 문 앞에서 들어간다. 키보드로도 움직인다.

async function toVillage(page: Page, village: RegExp) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await page.getByRole('button', { name: village }).click();
  await expect(page.locator('[data-village]')).toBeVisible();
}
const lulu = (page: Page) => page.locator('[data-lulu]');

test('배움터를 누르면 루루가 걸어가 그 놀이가 열리고, 끝내고 나가면 그 문 앞으로 돌아온다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  const problems = collectProblems(page);
  await toVillage(page, /^Acorn Village/);
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,12'); // 아래 출구 바로 안쪽
  await page.getByRole('button', { name: /^Counting Apples hall/ }).click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible(); // 놀이 살펴보기
  await page.getByRole('button', { name: 'Go back' }).click();
  // '그만할까요?'는 만져 보기부터. 살펴보기에서는 바로 나간다
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '2,4'); // 사과 세기 배움터 문 앞
  await expect(page.getByRole('button', { name: 'Go in' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('키보드: 화살표·WASD 로 한 칸씩, 나무·건물은 못 지나가고, 문 앞에서 Enter 로 들어간다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.locator('body').click({ position: { x: 1, y: 1 } }); // 버튼 밖에 초점
  await page.keyboard.press('ArrowUp');
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,11');
  await page.keyboard.press('a');
  await expect(lulu(page)).toHaveAttribute('data-lulu', '3,11');
  await page.keyboard.press('ArrowLeft'); // (2,11) 은 배움터 D → 못 감
  await expect(lulu(page)).toHaveAttribute('data-lulu', '3,11');
  await page.keyboard.press('s');
  await page.keyboard.press('ArrowLeft');
  await expect(lulu(page)).toHaveAttribute('data-lulu', '2,12'); // 빼기 배움터 문 앞
  await expect(page.getByText('Taking Away hall')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
});

test('풀밭을 누르면 걷기만 하고 들어가지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  const box = (await page.locator('[data-village]').boundingBox())!;
  // (8,5) 칸: 오른쪽 풀밭
  await page.mouse.click(box.x + (box.width / 10) * 8.5, box.y + (box.height / 14) * 5.5);
  await expect(lulu(page)).toHaveAttribute('data-lulu', '8,5');
  await expect(page.locator('[data-village]')).toBeVisible();
});

test('간식가게는 마을 안에서 들르고, 나오면 가게 문 앞', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  const before = await (async () => {
    await toVillage(page, /^도토리 마을/);
    return readSave(page);
  })();
  await page.getByRole('button', { name: '도토리 간식점' }).click();
  await expect(page.getByRole('heading', { name: '도토리 간식점' })).toBeVisible();
  await page.getByRole('button', { name: '길로 돌아가기' }).click();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '7,8');
  expect(await readSave(page)).toEqual(before);
});

test('위 출구: 잠긴 다음 마을은 여는 법을 알려 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.getByRole('button', { name: /^To Moonlight Forest, locked/ }).click();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,0');
  await expect(page.getByText('Finish 2 games in Acorn Village to open it.')).toBeVisible();
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible();
});

test('위 출구: 열리면 걸어서 다음 마을로, 아래 출구로 돌아온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale: 'en' });
  await toVillage(page, /^Acorn Village/);
  await page.getByRole('button', { name: /^To Moonlight Forest$/ }).click();
  await expect(page.locator('[data-village="moonlightForest"]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,12');
  await expect(page.getByRole('heading', { name: 'Moonlight Forest' })).toBeVisible();
  await page.getByRole('button', { name: /^To Acorn Village/ }).click();
  await expect(page.locator('[data-village="acornVillage"]')).toBeVisible();
  await expect(lulu(page)).toHaveAttribute('data-lulu', '4,1'); // 위 출구 바로 안쪽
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

test('움직임 줄이기면 걷지 않고 바로 도착한다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await context.addInitScript(() => {
    const cur = JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}');
    localStorage.setItem('mathTown.settings', JSON.stringify({ ...cur, reduceMotion: true }));
  });
  await toVillage(page, /^Acorn Village/);
  const box = (await page.locator('[data-village]').boundingBox())!;
  await page.mouse.click(box.x + (box.width / 10) * 8.5, box.y + (box.height / 14) * 1.5);
  await expect(lulu(page)).toHaveAttribute('data-lulu', '8,1', { timeout: 300 });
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
