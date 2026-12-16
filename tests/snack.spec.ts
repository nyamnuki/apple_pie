import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, collectProblems, startApp } from './helpers';

// 지도 길목: 이정표와 간식가게. 간식가게는 구경하고 접시에 담아 먹어 보는 곳 (저장·재료 변화 없음)

async function toMap(page: Page, locale: 'en' | 'ko') {
  await page.goto('/');
  await startApp(page); // 처음 하는 아이는 시작하기가 첫 놀이로 바로 가므로, 방까지 데려간다
  await page.getByRole('button', { name: locale === 'ko' ? '놀이하기' : 'Play' }).click();
}

const LAYOUT = async (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
    for (const el of document.querySelectorAll<HTMLElement>('button')) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 20);
      if (r.width < 47.5 || r.height < 47.5) found.push(`작은 버튼 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (el.scrollWidth > el.clientWidth + 1) found.push(`글자 잘림 ${name}`);
    }
    return found;
  });

test('처음 지도: 도토리 마을 위 길목에 간식가게, 아직 안 열린 길목의 가게는 없다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await toMap(page, 'ko');
  await expect(page.locator('[data-shop]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /도토리 간식점/ })).toBeVisible();
  // 이정표: 다음 마을 쪽을 가리킨다 (꾸밈이라 화면 읽기에는 숨김)
  await expect(page.getByText('달빛 숲 가는 길')).toBeVisible();
});

test('마을이 열리면 그 길목의 간식가게도 보인다', async ({ page, context }) => {
  const all = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
  await seed(context, { save: makeSave({ completedLessons: all }), locale: 'en' });
  await toMap(page, 'en');
  await expect(page.locator('[data-shop]')).toHaveCount(3);
});

test('간식가게: 담으면 번호가 붙고, 다섯 개면 가득, 먹으면 비고, 저장은 그대로', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 3 } }), locale: 'en' });
  const problems = collectProblems(page);
  await toMap(page, 'en');
  await page.getByRole('button', { name: /Acorn Snack Shop/ }).click();
  await expect(page.getByRole('heading', { name: 'Acorn Snack Shop' })).toBeVisible();
  await expect.poll(async () => Object.keys((await readSave(page))?.game ?? {}).length).toBeGreaterThan(3); // 앱이 저장을 한 번 쓴 뒤
  const before = await readSave(page);
  const plate = page.locator('[data-plate]');
  await expect(plate).toHaveAttribute('data-plate', '0');
  await expect(page.getByRole('button', { name: 'Eat' })).toBeDisabled();

  await page.locator('[data-snack="cookie"]').click();
  await expect(plate).toHaveAttribute('data-plate', '1');
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'There is 1 snack on the plate.' }).first()).toBeAttached();
  for (let i = 0; i < 5; i++) await page.locator('[data-snack="blueberry"]').click();
  await expect(plate).toHaveAttribute('data-plate', '5'); // 다섯 개까지
  await expect(page.getByText('The plate is full! Shall we eat?')).toBeVisible();

  await page.getByRole('button', { name: 'Eat' }).click();
  await expect(plate).toHaveAttribute('data-plate', '0');
  await expect(page.getByText(/That was tasty/)).toBeVisible();

  // 돈·재료·저장 변화 없음
  expect(await readSave(page)).toEqual(before);
  await page.getByRole('button', { name: 'Back to the road' }).click();
  await expect(page.getByRole('button', { name: /Acorn Snack Shop/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('휴대폰 뒤로 가기는 간식가게에서 지도로', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await toMap(page, 'ko');
  await page.getByRole('button', { name: /도토리 간식점/ }).click();
  await expect(page.getByRole('heading', { name: '도토리 간식점' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: /도토리 간식점/ })).toBeVisible();
});

test('놀이 고르기 화면 위에 마을 배움터 간판', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await toMap(page, 'ko');
  await page.getByRole('button', { name: /^도토리 마을/ }).click();
  await page.getByRole('button', { name: '놀이 목록으로 보기' }).click();
  await expect(page.locator('[data-hall="acornVillage"]')).toContainText('숲속 배움터');
});

test('움직임 줄이기면 접시에 올린 간식이 움직이지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'en' });
  await context.addInitScript(() => {
    const cur = JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}');
    localStorage.setItem('mathTown.settings', JSON.stringify({ ...cur, reduceMotion: true }));
  });
  await toMap(page, 'en');
  await page.getByRole('button', { name: /Acorn Snack Shop/ }).click();
  await page.locator('[data-snack="cookie"]').click();
  const duration = await page.locator('[data-plate] .animate-hop').first().evaluate((e) => getComputedStyle(e).animationDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
});

// 화면 배치: 지도(가게 3곳 모두 보이게)와 간식가게, 2개 언어 × 4개 화면 크기 + 아주 큰 글씨 320
const VIEWPORTS = [
  { width: 320, height: 640, xl: false },
  { width: 390, height: 844, xl: false },
  { width: 844, height: 390, xl: false },
  { width: 1024, height: 768, xl: false },
  { width: 320, height: 640, xl: true },
];
for (const locale of ['en', 'ko'] as const) {
  for (const vp of VIEWPORTS) {
    test(`길목·간식가게 화면 배치 ${locale} ${vp.width}x${vp.height}${vp.xl ? ' 아주 큰 글씨' : ''}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const all = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
      await seed(context, { save: makeSave({ completedLessons: all }), locale });
      if (vp.xl) await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ sound: false, music: false, voice: false, breakMinutes: 0, textSize: 'xlarge' })));
      const page = await context.newPage();
      await toMap(page, locale);
      expect(await LAYOUT(page), 'map').toEqual([]);
      for (const id of ['acornSnacks', 'honeyTea', 'pieStall']) {
        await page.locator(`[data-shop="${id}"]`).click();
        for (let i = 0; i < 5; i++) await page.locator('[data-snack]').nth(i % 3).click();
        expect(await LAYOUT(page), id).toEqual([]);
        await page.locator('header button').first().click();
      }
      await context.close();
    });
  }
}

// 접근성 자동 검사 (axe): 길목이 있는 지도와 간식가게 (담기 전·담은 뒤·먹은 뒤)
for (const locale of ['en', 'ko'] as const) {
  test(`길목·간식가게 접근성 (${locale})`, async ({ page, context }) => {
    await seed(context, { save: makeSave(), locale });
    await toMap(page, locale);
    const axe = async (where: string) => {
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(serious, where).toEqual([]);
    };
    await axe('map');
    await page.locator('[data-shop]').first().click();
    await axe('shop');
    await page.locator('[data-snack]').first().click();
    await axe('shop-picked');
    await page.locator('[data-snack]').nth(1).click();
    await page.getByRole('button', { name: locale === 'ko' ? '먹기' : 'Eat' }).click();
    await axe('shop-eaten');
  });
}
