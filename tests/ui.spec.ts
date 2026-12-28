import { test, expect, type Page } from '@playwright/test';
import { en } from '../src/i18n/locales/en';
import { startApp, seed, makeSave, goToRegion, guide } from './helpers';

// 그래픽·화면 다듬기 점검: 없는 그림 요청 없음, 목록 그림, 권하는 자리 화면 배치, 상태 표시, 글자 선택, 움직임 줄이기

const SAVE = makeSave({ furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1, leafFrame: 1, woodlandWallpaper: 1 } });

// 그림을 넣기 전(요청 0건)과 넣은 뒤(요청 전부 200) 모두 지켜야 하는 규칙:
// 없는 그림은 아예 요청하지 않고, 요청한 그림은 반드시 성공한다. (404 가 생기면 실패)
test('그림 요청은 모두 성공한다 (없는 그림은 요청하지 않는다)', async ({ page, context }) => {
  await seed(context, { save: SAVE });
  const IMAGE = /\/assets\/.+\.(png|webp|svg|jpe?g)$/;
  const asked: string[] = [];
  const broken: string[] = [];
  page.on('request', (r) => {
    if (IMAGE.test(r.url())) asked.push(r.url());
  });
  page.on('response', (r) => {
    if (IMAGE.test(r.url()) && r.status() !== 200) broken.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    if (IMAGE.test(r.url())) broken.push(`요청 실패 ${r.url()}`);
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'My Bag' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Acorn Village/ }).click();
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  expect(broken).toEqual([]);
  console.info(`그림 요청 ${asked.length}건 (모두 성공)`);
});

test('꾸미기 목록의 그림은 방에 그려지는 것과 같은 그림이다 (그림 문자가 아님)', async ({ page, context }) => {
  await seed(context, { save: SAVE });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  const cards = page.getByRole('list', { name: 'Things you can put in your room' }).getByRole('button');
  await expect(cards).toHaveCount(7);
  for (let i = 0; i < 7; i++) await expect(cards.nth(i).locator('svg[aria-hidden="true"] > *').first()).toBeAttached();
  expect(await cards.first().innerText()).not.toMatch(/🛏️/);
});

// 가로 넘침·작은 버튼·글자 잘림
async function check(page: Page, where: string) {
  const issues = await page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) found.push('가로 넘침');
    for (const el of document.querySelectorAll<HTMLElement>('button')) {
      if (el.closest('svg')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 20);
      if (r.width < 47.5 || r.height < 47.5) found.push(`작은 버튼 ${name}`);
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) found.push(`글자 잘림 ${name}`);
    }
    return found;
  });
  expect(issues, where).toEqual([]);
}

for (const vp of [{ width: 320, height: 640 }, { width: 844, height: 390 }]) {
  test(`권하는 자리 화면 배치 (한국어, ${vp.width}x${vp.height})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: vp });
    await seed(context, { save: SAVE, locale: 'ko' });
    const page = await context.newPage();
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: '방 꾸미기' }).click();
    await page.getByRole('button', { name: /장난감 상자/ }).click();
    await page.getByRole('button', { name: '바닥 3번째 줄 1번째 칸' }).click({ force: true });
    await expect(page.getByRole('button', { name: '여기에 놓기' })).toBeVisible();
    // 버튼이 톡 나타나는 효과가 끝난 뒤 크기를 잰다 (느린 기계에서는 0.4초로 모자라 커지는 중에 재기도 했다)
    await page.getByRole('button', { name: '여기에 놓기' }).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await page.waitForTimeout(100);
    await check(page, 'suggest');
    // 버튼이 화면 안에 다 보인다 (가로 화면에서 아래로 잘리지 않음)
    const box = await page.getByRole('button', { name: '그만두기' }).boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
    await context.close();
  });
}

test('누를 수 없는 버튼은 색만이 아니라 점선 테두리와 그림자 없음으로도 구분된다', async ({ page, context }) => {
  await seed(context, { save: SAVE });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Acorn Village/ }).click();
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const next = page.getByRole('button', { name: 'Next' });
  await expect(next).toBeDisabled();
  const style = await next.evaluate((b) => {
    const s = getComputedStyle(b);
    return { outline: s.outlineStyle, shadow: s.boxShadow };
  });
  expect(style.outline).toBe('dashed');
  expect(style.shadow).not.toMatch(/\d+px [1-9]/); // 입체 그림자(아래로 5px)가 없다
});

test('어른 화면의 안내 글은 선택할 수 있고, 놀이 화면의 글은 선택되지 않는다', async ({ page, context }) => {
  await seed(context, { save: SAVE });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  const saveInfo = page.getByText('Your progress is saved on this device.');
  expect(await saveInfo.evaluate((e) => getComputedStyle(e).getPropertyValue('user-select') || getComputedStyle(e).getPropertyValue('-webkit-user-select'))).toBe('text');
  expect(await page.getByRole('button', { name: 'For grown-ups' }).evaluate((e) => getComputedStyle(e).getPropertyValue('user-select') || getComputedStyle(e).getPropertyValue('-webkit-user-select'))).toBe('none');
  await page.getByRole('button', { name: 'Go back' }).click();
  expect(await page.getByRole('heading', { level: 1 }).evaluate((e) => getComputedStyle(e).getPropertyValue('user-select') || getComputedStyle(e).getPropertyValue('-webkit-user-select'))).toBe('none');
});

test('움직임 줄이기를 켠 기기에서는 애니메이션이 사실상 멈춘다', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  const duration = await page.locator('.animate-bob').first().evaluate((e) => getComputedStyle(e).animationDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
  await context.close();
});

test('주요 화면에 그림 문자(이모지)가 남아 있지 않다 (물건·재료·마을은 그린 그림)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 5, apple: 2, goldenAcorn: 1 }, furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1 }, completedLessons: ['counting1', 'comparing1'] }) });
  const emoji = () => page.evaluate(() => document.body.innerText.match(/\p{Extended_Pictographic}/gu));
  await page.goto('/');
  expect(await emoji(), 'title').toBeNull();
  await startApp(page);
  await page.getByRole('button', { name: 'Workshop' }).click();
  expect(await emoji(), 'workshop').toBeNull();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'My Bag' }).click();
  expect(await emoji(), 'bag').toBeNull();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  expect(await emoji(), 'map').toBeNull();
  await page.getByRole('button', { name: /^Acorn Village/ }).click();
  expect(await emoji(), 'menu').toBeNull();
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  expect(await emoji(), 'lesson').toBeNull();
  // 사과는 그림: 그림 파일(public/assets/items/apple.webp)이 있으면 그 그림, 없으면 코드로 그린 그림(SVG → 구운 사진)
  await expect(page.getByRole('button', { name: 'Count this one' }).first().locator('img[src*="apple"], svg, [data-baked]').first()).toBeVisible();
});

test('그림 모아 보기(#gallery)에 캐릭터 15장, 가구, 물건·재료가 모두 그려진다', async ({ page }) => {
  await page.goto('/#gallery');
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Lulu|Doto|Momo/ })).toHaveCount(15);
  expect(await page.evaluate(() => document.body.innerText.match(/\p{Extended_Pictographic}/gu))).toBeNull();
});

test('놀이 메뉴: 해 본 놀이는 체크, 한 번에 맞힌 적이 있으면 별', async ({ page, context }) => {
  await seed(context, {
    save: makeSave({
      completedLessons: ['counting1', 'addition1'],
      lessonStats: {
        counting1: { plays: 2, firstTry: 1, hints: 1, lastPlayed: '2026-10-26T09:00:00Z' },
        addition1: { plays: 1, firstTry: 0, hints: 2, lastPlayed: '2026-10-26T09:00:00Z' },
      },
    }),
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await expect(page.getByRole('button', { name: /Counting Apples/ })).toContainText('PlayedFirst-try star');
  await expect(page.getByRole('button', { name: /Adding/ })).toContainText('Played');
  await expect(page.locator('[data-star]')).toHaveCount(1);
  await expect(guide(page)).toHaveText('Welcome to Acorn Village! Here we count, compare, add and take away. Choose a game to play!');
  await expect(page.getByRole('button', { name: /Taking Away/ })).not.toContainText('Played');
});

test('놀이 중 다시 보기: 살펴보기 시범을 다시 보고 닫으면 하던 단계 그대로', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await expect(page.getByRole('button', { name: 'Watch again' })).toHaveCount(0); // 살펴보기 중에는 없음
  await page.getByRole('button', { name: 'Next' }).click();
  const tap = page.getByRole('button', { name: 'Count this one' });
  while (await tap.count()) await tap.first().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Watch again' }).click();
  const dialog = page.getByRole('dialog', { name: "Let's watch how it works" });
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(dialog.getByRole('status', { name: /^Count: [1-9]/ })).toBeVisible({ timeout: 10_000 }); // 하나씩 자동으로 센다
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Answer choices' })).toBeVisible(); // 예상하기 그대로
});

test('오늘의 놀이: 다시 온 아이는 타이틀에서 한 번 눌러 바로 첫 장면 (지금 마을의 안 한 놀이)', async ({ page, context }) => {
  await seed(context, {
    save: makeSave({
      completedLessons: ['counting1', 'addition1'],
      lessonStats: {
        counting1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: '2026-10-25T09:00:00Z' },
        addition1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: '2026-10-26T09:00:00Z' },
      },
    }),
  });
  await page.goto('/');
  const title = en.lessons.comparing1.title;
  await page.getByRole('button', { name: `Today's game: ${title}` }).click(); // 한 번
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  // 하루 동안 같은 놀이: 다시 열어도, 방에서도 같은 놀이
  await page.reload();
  await expect(page.locator('[data-today="comparing1"]')).toBeVisible();
  await page.locator('main button:has(svg[data-icon="play"])').click(); // 시작하기 → 내 방
  await expect(page.locator('[data-today="comparing1"]')).toBeVisible();
});

test('처음 하는 아이의 타이틀에는 오늘의 놀이가 없다 (시작하기가 바로 첫 놀이)', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.locator('[data-today]')).toHaveCount(0);
});

// 수의 크기는 아이 첫 화면이 아니라 어른 설정에 있다. 처음 값은 보통.
test('수의 크기는 어른 설정에서 고르고, 바로 저장된다', async ({ page, context }) => {
  await seed(context, { save: SAVE });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: /Normal|Harder/ })).toHaveCount(0);

  await page.getByRole('button', { name: /Rest every 20 min/ }).click();
  for (let i = 0; i < 2; i++) {
    const q = await page.locator('[aria-live="polite"]').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Grown-up settings');

  const normal = page.getByRole('radio', { name: /Normal/ });
  const harder = page.getByRole('radio', { name: /Harder/ });
  await expect(normal).toHaveAttribute('aria-checked', 'true');
  await expect(harder).toHaveAttribute('aria-checked', 'false');

  await harder.click();
  await expect(harder).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}').mathLevel)).toBe('hard');

  // 새로 열어도 고른 단계가 남아 있다 (화면은 타이틀로 돌아오므로 어른 설정을 다시 연다)
  await page.reload();
  await expect(page.getByRole('radio', { name: /Harder/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Rest every 20 min/ }).click();
  for (let i = 0; i < 2; i++) {
    const q = await page.locator('[aria-live="polite"]').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
  }
  await expect(page.getByRole('radio', { name: /Harder/ })).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('radio', { name: /Normal/ }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.settings') ?? '{}').mathLevel)).toBe('normal');
});

test('타이틀의 쉬어 가기 표시: 지금 상태가 보이고, 누르면 어른 설정으로 간다', async ({ page, context }) => {
  await seed(context, { save: SAVE });
  await page.goto('/');
  // 기본 20분이 타이틀에 그대로 보인다 (어른 설정 안에서 찾지 않아도 된다)
  const rest = page.getByRole('button', { name: /Rest every 20 min/ });
  await expect(rest).toBeVisible();

  await rest.click();
  // 어른 확인(곱셈 2문제)을 지나면 어른 설정
  for (let i = 0; i < 2; i++) {
    const q = await page.locator('[aria-live="polite"]').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Grown-up settings');

  // 15분으로 바꾸고 뒤로 가면 타이틀로 돌아오고, 표시도 함께 바뀐다
  await page.getByRole('radio', { name: '15 min' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('button', { name: /Rest every 15 min/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});
