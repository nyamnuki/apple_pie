import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave } from './helpers';

// 노는 동안에는 화면이 저절로 꺼지지 않고, 3분 동안 안 누르면 놓아 준다
test('누르면 화면 켜 두기를 부탁하고, 3분 뒤에 놓아 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await context.addInitScript(() => {
    const log: string[] = [];
    (window as unknown as { __awake: string[] }).__awake = log;
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: () => {
          log.push('on');
          return Promise.resolve({ addEventListener: () => {}, release: () => (log.push('off'), Promise.resolve()) });
        },
      },
    });
  });
  const log = () => page.evaluate(() => (window as unknown as { __awake: string[] }).__awake);
  await page.clock.install();
  await page.goto('/');
  expect(await log()).toEqual([]); // 누르기 전에는 부탁하지 않는다
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  expect(await log()).toEqual(['on']);
  await page.clock.runFor(3 * 60_000 + 1000);
  expect(await log()).toEqual(['on', 'off']);
});
