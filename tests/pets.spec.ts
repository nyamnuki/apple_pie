import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, playCountingApples, goToRegion } from './helpers';

// 반려 친구: 스티커를 모으면 방에 찾아오고, 누르면 인사한다
const withStickers = (stickers: string[]) => {
  const s = makeSave();
  return { ...s, game: { ...s.game, stickers } };
};

test('스티커 3장이면 아기 오리가 방에 있고, 누르면 폴짝 뛴다', async ({ page, context }) => {
  await seed(context, { save: withStickers(['apple', 'acorn', 'flower']) });
  await page.goto('/');
  await startApp(page);
  const duck = page.getByRole('button', { name: 'Dudu the duckling: tap to say hi' });
  await expect(duck).toBeVisible();
  await expect(page.locator('[data-pet]')).toHaveCount(1);
  await duck.click();
  await expect(duck.locator('.animate-hop')).toHaveCount(1);
  // 꾸미기 화면에는 나오지 않는다 (가구 놓기를 방해하지 않게)
  await page.getByRole('button', { name: 'Decorate' }).click();
  await expect(page.locator('[data-pet]')).toHaveCount(0);
});

test('친구는 가구가 없는 칸에서 돌아다닌다', async ({ page, context }) => {
  await page.clock.install();
  await seed(context, { save: withStickers(['apple', 'acorn', 'flower', 'ladybug', 'butterfly', 'frog', 'moon', 'star', 'owl']) });
  await page.goto('/');
  await startApp(page);
  await expect(page.locator('[data-pet]')).toHaveCount(2);
  const where = () => page.locator('[data-pet]').evaluateAll((els) => els.map((e) => e.getAttribute('data-spot')).join(' '));
  // 걸음은 무작위라 제자리로 돌아올 수도 있으므로, 중간중간 본 자리 가운데 하나라도 달라졌는지 본다
  const before = await where();
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    await page.clock.runFor(3_500);
    seen.push(await where());
  }
  expect(seen.some((w) => w !== before)).toBe(true);
  // 침대(0,0~1,2)·화분(5,0)·버섯 조명(2,0) 칸에는 서지 않는다
  for (const spot of seen.join(' ').split(' ')) expect(['0,0', '0,1', '0,2', '1,0', '1,1', '1,2', '5,0', '2,0']).not.toContain(spot);
});

test('놀이로 3번째 스티커를 받으면 새 친구가 왔다고 알려 준다 + 도감에 다음 친구까지 남은 수', async ({ page, context }) => {
  await seed(context, { save: withStickers(['moon', 'gem']) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await expect(page.getByText('Collect 1 more and a new friend will visit your room!')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await expect(page.getByText('A new friend came to your room: Dudu the duckling!')).toBeVisible();
});

test('방 친구는 손가락으로 누르기 쉬운 크기 (44px 이상)', async ({ page, context }) => {
  await seed(context, { save: withStickers(['apple', 'acorn', 'flower']) });
  await page.goto('/');
  await startApp(page);
  const pet = page.getByRole('button', { name: /Dudu the duckling/ });
  const size = async () => { const box = (await pet.boundingBox())!; return Math.min(box.width, box.height); };
  await expect.poll(size).toBeGreaterThanOrEqual(44);
  // 주소창이 있는 아이폰 사파리처럼 낮은 화면: 방이 작아져도 누르는 자리는 그대로
  await page.setViewportSize({ width: 390, height: 664 });
  await expect.poll(size).toBeGreaterThanOrEqual(44);
});

test('놀이로 4번째 스티커를 받으면 루루 옷장에 새 옷이 생겼다고 알려 준다', async ({ page, context }) => {
  await seed(context, { save: withStickers(['moon', 'gem', 'star']) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await expect(page.getByText("New in Lulu's closet: Acorn Cap! Try it on in the Sticker Book.")).toBeVisible();
  await expect(page.locator('[data-new-outfit="acornCap"]')).toBeVisible();
  // 3번째 스티커가 아니니 새 친구 알림은 없다
  await expect(page.getByText(/A new friend came to your room/)).toHaveCount(0);
});
