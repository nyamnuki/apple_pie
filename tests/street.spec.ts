import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, readSave } from './helpers';

// 1단계 숲속 학원가: 교실 사이 간식가게, 길 끝 이정표(다음 마을 · 수학대회 자리)

test('학원가: 간식가게에서 사 먹고, 맛본 간식은 공짜로 또 먹는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 3 } }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forest School Lane');
  await expect(page.locator('[data-stop="snack"]')).toHaveCount(1);

  await page.getByRole('button', { name: /Acorn Snack Stand/ }).click();
  const shop = page.getByRole('dialog', { name: 'Acorn Snack Stand' });
  await expect(shop).toBeVisible();
  await expect(shop.getByRole('button', { name: 'Buy Apple Muffin' })).toBeDisabled(); // 사과가 없다
  await shop.getByRole('button', { name: 'Buy Acorn Cookie' }).click();
  await expect(shop.getByRole('button', { name: 'Eat Acorn Cookie again' })).toBeEnabled();
  await expect(shop.locator('[data-snack-book]')).toHaveText('Snack book 1/14');

  await expect.poll(async () => (await readSave(page))?.game?.snacks).toEqual(['acornCookie']);
  expect((await readSave(page)).game.resources.acorn).toBe(1); // 도토리 2개를 썼다

  await shop.getByRole('button', { name: 'Eat Acorn Cookie again' }).click(); // 또 먹어도 그대로
  expect((await readSave(page)).game.resources.acorn).toBe(1);

  await shop.getByRole('button', { name: 'Close' }).click();
  await expect(shop).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Acorn Snack Stand/ })).toBeFocused();
});

test('이정표: 다음 마을은 앞 마을 놀이 2개 뒤에 열리고, 수학대회는 곧 열린다고 알린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);

  const sign = page.getByRole('region', { name: 'Signpost at the crossroads' });
  await expect(sign.locator('[data-next-locked="moonlightForest"]')).toContainText('(1/2)');
  await expect(sign.locator('[data-slot="grandContest"]')).toContainText('Grand Math Contest');
  await expect(sign.locator('[data-slot="grandContest"]')).not.toHaveAttribute('data-open', /.*/);
});

test('마을 그림 지도: 루루가 길을 걸어 다니고, 앞에 서면 말풍선으로 들어간다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 3 }, completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);

  const map = page.getByRole('application', { name: 'Village map' });
  await expect(map).toBeVisible();
  await expect(map).toHaveAttribute('data-village-map', 'acornVillage');
  await expect(map.locator('[data-map-class]')).toHaveCount(5);
  await expect(map.locator('[data-map-spot="counting1"] [data-map-played]')).toHaveCount(1);
  const lulu = map.locator('[data-map-lulu]');
  await expect(lulu).toHaveCount(1);

  // 처음에는 다음에 할 교실(두 번째) 앞에 서 있고, 말풍선이 떠 있다
  const second = await map.locator('[data-map-class]').nth(1).getAttribute('data-map-class');
  await expect(map.locator(`[data-map-bubble="class:${second}"]`)).toBeVisible();

  const leftOf = async () => parseFloat((await lulu.getAttribute('style'))!.match(/left: ([\d.]+)%/)![1]);
  const topOf = async () => parseFloat((await lulu.getAttribute('style'))!.match(/top: ([\d.]+)%/)![1]);

  // 길을 누르면 그 자리로 걸어간다 (아래쪽 큰길)
  const box = (await map.boundingBox())!;
  await map.click({ position: { x: box.width * 0.56, y: box.height * 0.77 } });
  await expect(lulu).not.toHaveAttribute('data-walking', '');
  await expect.poll(leftOf).toBeGreaterThan(50);
  await expect.poll(leftOf).toBeLessThan(62);
  await expect.poll(topOf).toBeGreaterThan(72);

  // 길 밖(왼쪽 위 나무)을 누르면 가장 가까운 길까지만 간다
  await map.click({ position: { x: box.width * 0.03, y: box.height * 0.03 } });
  await expect(lulu).not.toHaveAttribute('data-walking', '');
  await expect.poll(leftOf).toBeGreaterThan(20);

  // 방향키로 걷는다 (아래쪽으로, 길 폭 안에서만)
  await map.focus();
  const before = await topOf();
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowDown');
  await expect.poll(topOf).not.toBe(before);
  // W·A·S·D 도 된다 (오른쪽으로)
  const beforeD = await leftOf();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  await expect.poll(leftOf).toBeGreaterThan(beforeD);

  // 간식가게 자리를 누르면 그 앞까지 걸어가고, 말풍선 단추로 가게가 열린다
  await map.locator('[data-map-shop]').dispatchEvent('click');
  const shopBubble = map.locator('[data-map-bubble="shop"]');
  await expect(shopBubble).toBeVisible();
  await shopBubble.locator('[data-map-go]').click();
  const shop = page.getByRole('dialog', { name: 'Acorn Snack Stand' });
  await expect(shop).toBeVisible();
  await shop.getByRole('button', { name: 'Close' }).click();

  // 대회 천막: 아직 '곧 열려요' (들어가기 단추 없음)
  await map.locator('[data-map-contest]').dispatchEvent('click');
  const contest = map.locator('[data-map-bubble="contest"]');
  await expect(contest).toBeVisible();
  await expect(contest.locator('[data-map-go]')).toHaveCount(0);

  // 첫 교실까지 걸어가서, 키보드 엔터로 들어간다
  await map.locator('[data-map-class="counting1"]').dispatchEvent('click');
  await expect(map.locator('[data-map-bubble="class:counting1"]')).toBeVisible();
  await map.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-village-map]')).toHaveCount(0);
});

test('마을 그림 지도: 움직임 줄이기면 걷지 않고 바로 옮겨 간다', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(context, { save: makeSave({ resources: { acorn: 3 } }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Acorn Village/);

  const map = page.getByRole('application', { name: 'Village map' });
  await expect(map).toBeVisible();
  await map.locator('[data-map-shop]').dispatchEvent('click');
  // 걷는 모습 없이 바로 가게 앞 말풍선
  await expect(map.locator('[data-map-bubble="shop"]')).toBeVisible({ timeout: 1000 });
  await expect(map.locator('[data-map-lulu]')).not.toHaveAttribute('data-walking', '');
  // 그림 위 자리를 한 번 더 누르면 바로 들어간다
  await map.locator('[data-map-shop]').dispatchEvent('click');
  await expect(page.getByRole('dialog', { name: 'Acorn Snack Stand' })).toBeVisible();
});
