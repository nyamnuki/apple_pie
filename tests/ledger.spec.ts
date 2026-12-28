import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, readSave, playCountingApples, goToRegion } from './helpers';
import { nextLedgerBlock, type LedgerBlock } from '../src/features/ledger/necklace';

// 보물 상자 화면을 뺀 뒤 (2026-12-28): 상자가 든 예전 기록은 그대로 남고, 화면에는 보이지 않는다.
function sampleLedger(): LedgerBlock[] {
  let blocks: LedgerBlock[] = [];
  blocks = [...blocks, nextLedgerBlock(blocks, { date: '2026-10-26', lessonId: 'counting1', materials: { acorn: 3, apple: 1, goldenAcorn: 1 } })];
  blocks = [...blocks, nextLedgerBlock(blocks, { date: '2026-10-26', lessonId: 'addition1', materials: { acorn: 2 } })];
  blocks = [...blocks, nextLedgerBlock(blocks, { date: '2026-10-27', lessonId: 'patterns1', materials: { glowBranch: 2, moonDew: 1 } })];
  return blocks;
}

// 보물 상자가 있던 때(버전 5)의 저장본: 재료, 가구, 스티커, 끝낸 놀이, 상자 셋
function oldSave() {
  const base = makeSave({
    resources: { acorn: 5, apple: 1, goldenAcorn: 1, glowBranch: 2, moonDew: 1 },
    furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1 },
    completedLessons: ['counting1', 'addition1', 'patterns1'],
  });
  return { ...base, schemaVersion: 5, game: { ...base.game, stickers: ['apple', 'acorn'], ledger: sampleLedger() } };
}

const BOX = /보물 ?상자|treasure box/i;
const noBox = async (page: Page, where: string) => {
  const words = await page.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' '));
  expect(words, where).not.toMatch(BOX);
};

async function passGate(page: Page, submit: string) {
  for (let i = 0; i < 2; i++) {
    const q = await page.locator('[aria-live="polite"]').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    for (const d of String(a * b)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: submit }).click();
  }
}

test('상자가 든 예전 기록: 화면에는 보물 상자가 없고, 놀이를 더 해도 재료·가구·스티커·끝낸 놀이·장부가 그대로 남는다', async ({ page, context }) => {
  test.setTimeout(90_000);
  const old = oldSave();
  await seed(context, { save: old });
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveCount(0); // '새로 시작' 안내가 없다
  await startApp(page);
  await noBox(page, '내 방');
  await page.getByRole('button', { name: 'My Bag' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Bag');
  await expect(page.locator('[data-from="acorn"]')).toBeVisible();
  await noBox(page, '내 가방');
  await page.getByRole('button', { name: 'Go back' }).click();

  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  // 보상 화면: 받은 재료는 그대로 보이고 상자와 목걸이는 없다
  await expect(page.locator('[aria-labelledby="reward-got"]')).toBeVisible();
  await expect(page.locator('[data-necklace]')).toHaveCount(0);
  await noBox(page, '보상 화면');

  await expect.poll(async () => (await readSave(page))?.game?.ledger?.length ?? 0).toBe(4);
  const { game } = await readSave(page);
  expect(game.ledger.slice(0, 3)).toEqual(old.game.ledger);
  expect(game.ledger[3]).toMatchObject({ index: 4, lessonId: 'counting1' });
  expect(game.furniture).toEqual(old.game.furniture);
  expect(game.stickers.slice(0, 2)).toEqual(['apple', 'acorn']);
  expect(game.completedLessons).toEqual(['counting1', 'addition1', 'patterns1']);
  for (const [id, n] of Object.entries(old.game.resources)) expect(game.resources[id], id).toBeGreaterThanOrEqual(n as number);
});

test('상자가 든 백업 파일을 되살려도 모두 그대로이고, 어른 설정에도 보물 상자가 없다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await page.goto('/');
  await page.getByRole('button', { name: '설정 열기' }).click();
  await page.getByRole('button', { name: '어른 전용' }).click();
  await passGate(page, '답 확인');
  const file = { ...oldSave(), app: 'math-town' };
  await page.getByTestId('restore-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await page.getByRole('button', { name: '네, 되살릴게요' }).click();
  await expect(page.getByText('파일에서 진행 상황을 되살렸어요.')).toBeVisible();
  await noBox(page, '어른 설정');
  await expect.poll(async () => (await readSave(page))?.game?.ledger?.length ?? 0).toBe(3);
  const { game } = await readSave(page);
  const { resources, furniture, stickers, completedLessons, ledger } = file.game;
  expect(game).toMatchObject({ resources, furniture, stickers, completedLessons, ledger });
});

// 다섯 단추: '놀이하기'가 첫 줄을 다 쓰고, 나머지 네 개는 그 아래 같은 크기로 (한 줄에 넷 또는 둘씩 두 줄)
const SIZES = [[320, 568], [390, 797], [360, 640], [360, 740], [375, 553], [390, 664], [390, 844], [430, 932], [568, 320], [750, 340], [844, 390], [932, 430], [768, 1024], [1024, 768]] as const;
for (const locale of ['ko', 'en'] as const)
  for (const textSize of ['normal', 'large', 'xlarge'] as const)
    test(`내 방 단추: 놀이하기는 한 줄, 나머지 넷은 같은 크기 (${locale}, 글씨 ${textSize})`, async ({ page, context }) => {
      await context.addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size })), textSize);
      await seed(context, { save: oldSave(), locale });
      await page.goto('/');
      await startApp(page);
      const menu = page.locator('nav.grid');
      await expect(menu.locator('button')).toHaveCount(5);
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        const where = `${width}×${height}`;
        const { nav, boxes } = await menu.evaluate((el) => {
          const rect = (e: Element) => (({ left, right, top, width: w, height: h }) => ({ left, right, top, width: w, height: h }))(e.getBoundingClientRect());
          return { nav: rect(el), boxes: [...el.querySelectorAll('button')].map((b) => ({ ...rect(b), name: b.innerText.trim(), cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 })) };
        });
        const rows = new Map<number, typeof boxes>();
        for (const b of boxes) rows.set(Math.round(b.top), [...(rows.get(Math.round(b.top)) ?? []), b]);
        for (const row of rows.values()) {
          expect(Math.abs(row[0].left - nav.left), `${where} 왼쪽 끝 ${row[0].name}`).toBeLessThan(2);
          expect(Math.abs(row[row.length - 1].right - nav.right), `${where} 오른쪽 끝 ${row[row.length - 1].name}`).toBeLessThan(2);
          for (const b of row) expect(Math.abs(b.height - row[0].height), `${where} 줄 높이 ${b.name}`).toBeLessThan(2);
        }
        expect([[1, 2, 2], [1, 4]], where).toContainEqual([...rows.values()].map((r) => r.length));
        for (const b of boxes.slice(1)) {
          expect(Math.abs(b.width - boxes[1].width), `${where} 너비 ${b.name}`).toBeLessThan(2);
          expect(Math.abs(b.height - boxes[1].height), `${where} 높이 ${b.name}`).toBeLessThan(2);
        }
        for (const b of boxes) {
          expect(b.cut, `${where} 잘린 글 ${b.name}`).toBe(false);
          expect(Math.min(b.width, b.height), `${where} 누르는 크기 ${b.name}`).toBeGreaterThanOrEqual(47.5);
        }
      }
    });
