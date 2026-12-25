import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, readSave, playCountingApples, goToRegion, listBackToMap } from './helpers';

// 스티커 도감: 놀이를 끝내면 마을 스티커를 받고, 도감에 붙는다
test('놀이를 끝내면 새 스티커를 받고 도감에 붙는다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await expect(page.getByText('You have 0 of 42.')).toBeVisible();
  await expect(page.locator('[data-owned="true"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go back' }).click();

  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await expect(page.getByText('New sticker: Apple!')).toBeVisible();
  await expect(page.locator('[data-gift-left]')).toHaveText('Collect 2 more for the next present'); // 첫 친구(3장)까지
  await page.waitForTimeout(300);
  expect((await readSave(page)).game.stickers).toEqual(['apple']);

  // 방 → 도감
  await page.getByRole('button', { name: 'More games' }).click();
  await listBackToMap(page);
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await expect(page.getByText('You have 1 of 42.')).toBeVisible();
  await expect(page.locator('[data-sticker="apple"]')).toHaveAttribute('data-owned', 'true');
  await expect(page.locator('[data-sticker="apple"]')).toHaveAccessibleName('Apple');
  // 다음에 받을 칸은 그림자와 '?', 그 뒤 칸은 그냥 '?'
  await expect(page.locator('[data-sticker="acorn"]')).toHaveAttribute('data-next-sticker', 'true');
  await expect(page.locator('[data-sticker="acorn"]')).toHaveAccessibleName('Next sticker to get. Finish a game here to get it');
  await expect(page.locator('[data-sticker="flower"]')).toHaveAccessibleName('Sticker not found yet');
  await expect(page.locator('[data-next-sticker]')).toHaveCount(1); // 아직 못 가는 마을에는 없다
});

test('한국어 도감: 마을별 개수와 이름', async ({ page, context }) => {
  await seed(context, { save: { ...makeSave(), game: { ...makeSave().game, stickers: ['apple', 'moon', 'gem'] } }, locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '스티커 도감' }).click();
  await expect(page.getByText('지금 42장 중 3장 모았어요.')).toBeVisible();
  await expect(page.getByRole('heading', { name: /수정 동굴/ })).toContainText('1/6');
  await expect(page.locator('[data-sticker="moon"]')).toHaveAccessibleName('달');
});

test('보상 화면에서 새 스티커를 누르면 크게 보인다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await page.getByRole('button', { name: 'Look closely: Apple' }).click();
  const dialog = page.getByRole('dialog', { name: 'Apple' });
  await expect(dialog).toContainText('From Acorn Village');
  await expect(dialog.getByRole('button', { name: 'Next sticker' })).toHaveCount(0); // 한 장뿐
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Look closely: Apple' })).toBeFocused();
});

test('마을 스티커 6장을 다 모으면 금테두리와 "다 모았어요"', async ({ page, context }) => {
  await seed(context, { save: { ...makeSave(), game: { ...makeSave().game, stickers: ['apple', 'acorn', 'flower', 'ladybug', 'butterfly', 'frog', 'moon'] } } });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await expect(page.locator('[data-complete]')).toHaveCount(1);
  await expect(page.getByRole('region', { name: /Acorn Village/ })).toContainText('All found!');
  await expect(page.getByRole('region', { name: /Moonlight Forest/ })).not.toContainText('All found!');
});

// 새로 받은 스티커: 도감에서 아직 못 본 스티커는 내 방 도감 단추에 수, 도감 칸에 '새로'. 도감을 열면 사라진다
async function seedSeen(context: import('@playwright/test').BrowserContext, seen: string[]) {
  await context.addInitScript((ids) => {
    if (sessionStorage.getItem('__seenSeeded')) return;
    sessionStorage.setItem('__seenSeeded', '1');
    localStorage.setItem('mathTown.stickersSeen', JSON.stringify(ids));
  }, seen);
}

test('새로 받은 스티커는 도감 단추에 수, 도감 칸에 새로 표시가 붙고 열어 보면 사라진다', async ({ page, context }) => {
  await seed(context, { save: { ...makeSave(), game: { ...makeSave().game, stickers: ['apple', 'acorn', 'moon'] } } });
  await seedSeen(context, ['apple']);
  await page.goto('/');
  await startApp(page);
  const book = page.getByRole('button', { name: /^Sticker Book/ });
  await expect(book).toHaveAccessibleName('Sticker Book, 2 new');
  await expect(page.locator('[data-new-badge]')).toHaveText('2');

  await book.click();
  await expect(page.locator('[data-new-sticker]')).toHaveCount(2);
  await expect(page.locator('[data-sticker="apple"]')).not.toHaveAttribute('data-new-sticker');
  await expect(page.getByRole('button', { name: 'Look closely: Acorn (new sticker)' })).toBeVisible();
  await expect(page.locator('[data-sticker="moon"]').getByText('New')).toBeVisible();

  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('button', { name: /^Sticker Book/ })).toHaveAccessibleName('Sticker Book');
  await expect(page.locator('[data-new-badge]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await expect(page.locator('[data-sticker="acorn"]')).toHaveAttribute('data-owned', 'true');
  await expect(page.locator('[data-new-sticker]')).toHaveCount(0);
});

test('이 기능 전부터 모은 스티커에는 새로 표시가 쏟아지지 않는다 (한국어 읽기 이름)', async ({ page, context }) => {
  await seed(context, { save: { ...makeSave(), game: { ...makeSave().game, stickers: ['apple', 'moon'] } }, locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await expect(page.getByRole('button', { name: /^스티커 도감/ })).toHaveAccessibleName('스티커 도감');
  await expect(page.locator('[data-new-badge]')).toHaveCount(0);
  // 그 뒤 하나를 더 받으면 그것만 새로. 앱이 닫힐 때 저장을 다시 쓰므로, 다시 열 때 앱이 뜨기 전에 저장을 바꾼다
  await context.addInitScript(() => {
    if (sessionStorage.getItem('__addGem') !== '1') return;
    sessionStorage.setItem('__addGem', 'done');
    const s = JSON.parse(localStorage.getItem('mathTown.save')!);
    s.game.stickers.push('gem');
    localStorage.setItem('mathTown.save', JSON.stringify(s));
  });
  await page.evaluate(() => sessionStorage.setItem('__addGem', '1'));
  await page.reload();
  await startApp(page);
  await expect(page.getByRole('button', { name: /^스티커 도감/ })).toHaveAccessibleName('스티커 도감, 새 스티커 1장');
  await page.getByRole('button', { name: /^스티커 도감/ }).click();
  await expect(page.locator('[data-new-sticker]')).toHaveCount(1);
  await expect(page.locator('[data-sticker="gem"]')).toHaveAttribute('data-new-sticker', 'true');
});

test('도감 위 칸 막대: 다음 선물까지 남은 스티커', async ({ page, context }) => {
  // 스티커 5장: 4장 도토리 모자 뒤로 1장, 7장 산딸기 스카프까지 3칸
  await seed(context, { save: { ...makeSave(), game: { ...makeSave().game, stickers: ['apple', 'acorn', 'flower', 'ladybug', 'moon'] } } });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  const bar = page.getByRole('progressbar', { name: 'Next present' });
  await expect(bar).toHaveAttribute('aria-valuenow', '1');
  await expect(bar).toHaveAttribute('aria-valuemax', '3');
  await expect(bar).toHaveAttribute('aria-valuetext', 'Collect 2 more for the next present');
  await expect(bar).toHaveAttribute('data-gift', 'berryScarf');
  await expect(bar.locator('[data-filled]')).toHaveCount(1);
});

test('마을 스티커를 다 모았으면 보상 화면이 스티커가 남은 마을을 알려 준다', async ({ page, context }) => {
  const save = makeSave({ completedLessons: ['counting1', 'comparing1'] }); // 달빛 숲이 열려 있다
  await seed(context, { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn', 'flower', 'ladybug', 'butterfly', 'frog'] } } });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await expect(page.locator('[data-sticker-elsewhere]')).toHaveText('You have every sticker here. Moonlight Forest has new ones!');
  await expect(page.getByText(/^New sticker:/)).toHaveCount(0);
});

test('도감: 아직 못 가는 마을에는 여는 법을 적어 둔다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await expect(page.getByRole('region', { name: /Moonlight Forest/ }).locator('[data-locked-hint]')).toHaveText('Finish 2 games in Acorn Village to open it. (1/2)');
  await expect(page.getByRole('region', { name: /Acorn Village/ }).locator('[data-locked-hint]')).toHaveCount(0);
});

test('옷장에서 아직 못 본 새 옷도 도감 단추의 수에 더한다', async ({ page, context }) => {
  // 스티커 4장(다 본 것): 도토리 모자가 열렸는데 옷장에서는 아직 못 봤다
  await seed(context, { save: { ...makeSave(), game: { ...makeSave().game, stickers: ['apple', 'acorn', 'flower', 'moon'] } } });
  await seedSeen(context, ['apple', 'acorn', 'flower', 'moon']);
  await context.addInitScript(() => {
    if (sessionStorage.getItem('__outfitsSeeded')) return;
    sessionStorage.setItem('__outfitsSeeded', '1');
    localStorage.setItem('mathTown.outfitsSeen', '[]');
  });
  await page.goto('/');
  await startApp(page);
  const book = page.getByRole('button', { name: /^Sticker Book/ });
  await expect(book).toHaveAccessibleName('Sticker Book, 1 new to wear');
  await expect(page.locator('[data-new-badge]')).toHaveText('1');
  await book.click();
  await expect(page.locator('[data-new-outfit-tag]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('button', { name: /^Sticker Book/ })).toHaveAccessibleName('Sticker Book');
});

test('보너스 놀이 도장: 끝까지 해 본 놀이만 도장이 찍히고, 좁은 폰의 아주 큰 글씨에서도 넘치지 않는다', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await seed(context, { save: makeSave({ completedLessons: ['counting1'], stickers: ['apple'] }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: 'xlarge' }));
    localStorage.setItem('mathTown.cover', JSON.stringify({ stage: 0 }));
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '스티커 도감' }).click();
  await expect(page.locator('[data-bonus-stamps]')).toHaveCount(7);
  await expect(page.locator('[data-bonus-stamp="cover"]')).toHaveAttribute('data-stamped', 'true');
  await expect(page.locator('[data-bonus-stamp="cover"]')).toHaveAccessibleName('바구니 속 도토리: 도장을 받았어요');
  await expect(page.locator('[data-bonus-stamp="sizes"]')).toHaveAccessibleName('크기대로 차례차례: 끝까지 하면 도장을 받아요');
  await expect(page.locator('[data-stamped="true"]')).toHaveCount(1);
  await expect(page.locator('[data-bonus-stamps="1/4"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
