import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, readSave, playCountingApples, goToRegion } from './helpers';
import { GENESIS_STAMP, nextLedgerBlock, type LedgerBlock } from '../src/features/ledger/stamp';

function sampleLedger(): LedgerBlock[] {
  let blocks: LedgerBlock[] = [];
  blocks = [...blocks, nextLedgerBlock(blocks, { date: '2026-10-26', lessonId: 'counting1', materials: { acorn: 3, apple: 1, goldenAcorn: 1 } })];
  blocks = [...blocks, nextLedgerBlock(blocks, { date: '2026-10-26', lessonId: 'addition1', materials: { acorn: 2 } })];
  blocks = [...blocks, nextLedgerBlock(blocks, { date: '2026-10-27', lessonId: 'patterns1', materials: { glowBranch: 2, moonDew: 1 } })];
  return blocks;
}

function saveWith(ledger: LedgerBlock[]) {
  const base = makeSave({
    resources: { acorn: 5, apple: 1, goldenAcorn: 1, glowBranch: 2, moonDew: 1 },
    completedLessons: ['counting1', 'addition1', 'patterns1'],
  });
  return { ...base, schemaVersion: 3, game: { ...base.game, ledger } };
}

async function fits(page: Page, where: string) {
  const issues = await page.evaluate(() => {
    const found: string[] = [];
    const scroller = document.querySelector('main')?.parentElement;
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 1) found.push('가로 넘침');
    if (document.documentElement.scrollWidth > innerWidth + 1) found.push('문서 넘침');
    for (const el of document.querySelectorAll<HTMLElement>('button')) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const name = (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 24);
      if (r.width < 47.5 || r.height < 47.5) found.push(`작은 버튼 ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return found;
  });
  expect(issues, where).toEqual([]);
}

async function shot(page: Page, name: string) {
  const dir = process.env.SHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}.png`, animations: 'disabled' });
}

test('도토리 장부: 있는 상자만 날짜별 사슬로 보여주고, 휴대폰·아이패드에서 넘치지 않는다', async ({ page, context }) => {
  test.setTimeout(90_000);
  await seed(context, { save: saveWith(sampleLedger()) });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Acorn Ledger' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Acorn Chain Ledger');
  await expect(page.getByText('Treasure boxes: 3')).toBeVisible();
  await expect(page.locator('[data-ledger-date]')).toHaveCount(2);
  await expect(page.locator('[data-ledger-date="2026-10-26"] [data-ledger-block]')).toHaveCount(2);
  await expect(page.locator('[data-ledger-date="2026-10-27"] [data-ledger-block]')).toHaveCount(1);
  const first = page.locator('[data-ledger-block="1"]');
  await expect(first).toContainText('Box number 1');
  await expect(first).toContainText('Treasure box block');
  await expect(first).toContainText('Counting Apples');
  await expect(first).toContainText('Starting stamp');
  await expect(first).toContainText('Box stamp');
  await expect(first.getByRole('img', { name: 'Acorn 3' })).toBeVisible();
  await expect(first.getByRole('img', { name: 'Sweet Apple 1' })).toBeVisible();
  await expect(page.locator('[data-ledger-block="2"]')).toContainText('Adding More');
  await expect(page.locator('[data-ledger-block="2"]')).toContainText('Previous stamp');
  await expect(page.locator('[data-ledger-block="3"]')).toContainText('What Comes Next?');
  await expect(page.locator('[data-ledger-block="3"]').getByRole('img', { name: 'Glow Branch 2' })).toBeVisible();
  await expect(page.locator(`[data-stamp="${GENESIS_STAMP}"]`).first()).toBeVisible();
  const kid = await page.locator('main').innerText();
  expect(kid.toLowerCase()).not.toContain('blockchain');
  expect(kid).not.toContain('블록체인');

  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
  expect(serious).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await fits(page, 'phone');
  await shot(page, 'ledger_phone');
  await page.setViewportSize({ width: 1024, height: 768 });
  await fits(page, 'ipad');
  await shot(page, 'ledger_ipad');

  // 가방에서도 같은 장부로 들어간다
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'My Bag' }).click();
  await page.getByRole('button', { name: 'Acorn Ledger' }).click();
  await expect(page.locator('[data-ledger-block="3"]')).toContainText('Box number 3');
});

test('보상 화면에서 새 보물 상자가 앞 도장을 달고 사슬 끝에 붙는다', async ({ page, context }) => {
  test.setTimeout(90_000);
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  const chain = page.locator('[data-chain-attach]');
  await expect(chain).toBeVisible();
  await expect(chain).toContainText('Solve to open the box');
  await expect(chain).toContainText('A new treasure box joined the chain!');
  await expect(chain).toContainText('Starting stamp');
  const stamps = await chain.locator('[data-stamp]').evaluateAll((els) => els.map((e) => e.getAttribute('data-stamp')));
  expect(stamps).toContain(GENESIS_STAMP);
  expect(stamps.some((s) => s && s !== GENESIS_STAMP)).toBe(true);
  expect((await page.locator('main').innerText()).toLowerCase()).not.toContain('blockchain');

  if (process.env.SHOT_DIR) {
    await chain.locator('.animate-join').evaluate((el) => {
      const node = el as HTMLElement;
      node.style.animationDelay = '-0.82s';
      node.style.animationPlayState = 'paused';
    });
    const client = await page.context().newCDPSession(page);
    const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(`${process.env.SHOT_DIR}/reward_chain_phone.png`, Buffer.from(data, 'base64'));
  }

  await expect.poll(async () => (await readSave(page))?.game?.ledger?.length ?? 0).toBe(1);
  const save = await readSave(page);
  expect(save.schemaVersion).toBe(3);
  expect(save.game.ledger[0].lessonId).toBe('counting1');
  expect(save.game.ledger[0].prevStamp).toBe(GENESIS_STAMP);
  expect(save.game.ledger[0].materials).toMatchObject({ acorn: 3, apple: 1, goldenAcorn: 1 });
  expect(save.game.ledger[0].stamp).not.toBe(GENESIS_STAMP);
});

async function answer(page: Page, correct: boolean, submit: string) {
  const q = await page.locator('[aria-live="polite"]').textContent();
  const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
  for (const d of String(correct ? a * b : a * b + 1)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: submit }).click();
}

test('빈 장부는 빈 날을 그리지 않고, 블록체인이라는 말은 어른 화면에만 있다', async ({ page, context }) => {
  test.setTimeout(90_000);
  await seed(context, { save: makeSave(), locale: 'ko' });
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기' }).click();
  await page.getByRole('button', { name: '도토리 장부' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('도토리 사슬 장부');
  await expect(page.getByText('아직 보물 상자가 없어요.')).toBeVisible();
  await expect(page.getByText('문제 풀어 상자 열기')).toBeVisible();
  await expect(page.locator('[data-ledger-date]')).toHaveCount(0);
  await expect(page.locator('[data-ledger-block]')).toHaveCount(0);
  const kid = await page.locator('main').innerText();
  expect(kid).not.toContain('블록체인');
  expect(kid.toLowerCase()).not.toContain('blockchain');

  await page.getByRole('button', { name: '뒤로' }).click();
  await page.getByRole('button', { name: '설정 열기' }).click();
  await page.getByRole('button', { name: '어른 전용' }).click();
  await answer(page, true, '답 확인');
  await answer(page, true, '답 확인');
  await expect(page.getByRole('heading', { name: '도토리 사슬 장부' })).toBeVisible();
  await expect(page.getByText('블록체인', { exact: false })).toBeVisible();
  await expect(page.getByText('사고파는 것이 아니에요.')).toBeVisible();
});
