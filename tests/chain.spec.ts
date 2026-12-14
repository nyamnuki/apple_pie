import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, readSave, goToRegion } from './helpers';
import { nextLedgerBlock } from '../src/features/ledger/necklace';

async function shot(page: Page, name: string) {
  const dir = process.env.SHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}.png` });
}

test('구슬 목걸이(바람 언덕): 앞 상자를 바꾸면 그 뒤 목걸이가 점선이 되고, 되돌리면 다시 맞다. 저장된 상자는 그때까지 그대로다', async ({ page, context }) => {
  test.setTimeout(90_000);
  const prior = nextLedgerBlock([], { date: '2026-10-01', lessonId: 'counting1', materials: { acorn: 1 } });
  // 바람 언덕이 열리는 기록 (tests/windy.spec.ts 와 같다)
  const base = makeSave({ completedLessons: ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1'] });
  await seed(context, { save: { ...base, game: { ...base.game, ledger: [prior] } } });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ sound: false, music: false, voice: false, bigText: false, breakMinutes: 0 }));
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Windy Hill/);
  await page.getByRole('button', { name: /Bead Necklace/ }).click();

  await expect(page.getByText(/This is box 3\./)).toBeVisible();
  // 3번 상자 목걸이에는 구슬이 3개 있다 (앞 상자 구슬을 이어 받는다)
  await expect(page.locator('[data-demo-box="3"] [data-bead]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Box 2', exact: true }).click();
  await expect(page.locator('[data-demo-box="2"] [data-material="goldenAcorn"]')).toBeVisible();
  await expect(page.locator('[data-demo-box="1"] [data-material="acorn"]')).toBeVisible();
  const mid = await readSave(page);
  expect(mid.game.ledger).toEqual([prior]);

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: '2', exact: true }).click();
  await expect(page.getByText(/necklaces after it don.t match/)).toBeVisible();
  await expect(page.locator('[data-mismatch="1"]')).toHaveCount(5);
  await expect(page.locator('[data-demo-box="1"] [data-mismatch="1"]')).toHaveCount(0);
  await expect(page.locator('[data-demo-box="2"] [data-mismatch="1"]')).toHaveCount(1);
  // 바꾼 상자의 구슬은 뒤 목걸이마다 점선으로 보인다 (2~6번 상자)
  await expect(page.locator('[data-bead-wrong="1"]')).toHaveCount(5);

  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, 'chain_mismatch_phone');
  await page.setViewportSize({ width: 1024, height: 768 });
  await shot(page, 'chain_mismatch_ipad');
  await page.setViewportSize({ width: 390, height: 844 });

  const next = page.getByRole('button', { name: 'Next', exact: true });
  await expect(next).toBeEnabled();
  await next.click();
  await next.click();
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: '1', exact: true }).click();
  await expect(page.getByText('Count the necklaces with a dotted outline.')).toBeVisible();
  await choices.getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(page.locator('[data-chain-demo]')).toHaveAttribute('data-restored', '1');
  await expect(page.locator('[data-mismatch="1"]')).toHaveCount(0);
  await expect(page.locator('[data-demo-box="2"] [data-material="apple"]')).toBeVisible();
  await expect(page.getByText('The necklaces match again. You looked carefully!')).toBeVisible();

  await shot(page, 'chain_restored_phone');
  await page.setViewportSize({ width: 1024, height: 768 });
  await shot(page, 'chain_restored_ipad');

  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect.poll(async () => (await readSave(page))?.game?.ledger?.length ?? 0).toBe(2);
  const saved = await readSave(page);
  expect(saved.game.ledger[0]).toEqual(prior);
  expect(saved.game.ledger[1].lessonId).toBe('chain1');
  expect((await page.locator('main').innerText()).toLowerCase()).not.toContain('blockchain');
});
