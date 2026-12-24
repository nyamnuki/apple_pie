import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, answersFor, waitLastButtonEnabled } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 녹음 재생을 흉내 내어 튼 파일을 적는다
// speakMs: 한 문장을 읽는 데 걸리는 시간
const mockVoice = (context: BrowserContext, voice: boolean, { speakMs = 0, breakMinutes = 0 } = {}) =>
  context.addInitScript(([on, ms, rest]) => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: on, music: false, sound: false, breakMinutes: rest }));
    localStorage.setItem('mathTown.balance', JSON.stringify({ stage: 1 }));
    const w = window as unknown as { __clips: string[] };
    w.__clips = [];
    (window as unknown as { Audio: unknown }).Audio = class {
      src = '';
      onended: (() => void) | null = null;
      play() {
        w.__clips.push(this.src);
        if (ms) setTimeout(() => this.onended?.(), ms as number);
        else queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    };
  }, [voice, speakMs, breakMinutes] as const);

// 문제 앞에서 한동안 가만히 있으면: 안내를 한 번만 더 말해 주고 힌트 단추를 알려 준다
async function openBalance(page: Page, context: BrowserContext, voice: boolean, breakMinutes = 0) {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1'] }), locale: 'ko' });
  await mockVoice(context, voice, { breakMinutes });
  await page.clock.install();
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^수정 동굴/);
  await page.locator('[data-balance-open] button').first().click();
  await expect(page.locator('[data-balance-progress="1"]')).toBeVisible();
}
const clips = (page: Page) => page.evaluate(() => (window as unknown as { __clips: string[] }).__clips);
const hint = (page: Page) => page.getByRole('button', { name: ko.math.a11y.hint });

test('20초 동안 가만히 있으면 안내를 한 번 더 말하고 힌트 단추가 알려 준다. 누르면 그친다', async ({ page, context }, info) => {
  await openBalance(page, context, true);
  await expect.poll(async () => (await clips(page)).length).toBeGreaterThan(0);
  const before = (await clips(page)).length;
  const line = (await clips(page)).at(-1);
  await page.clock.runFor(12_000);
  await expect(hint(page)).toHaveAttribute('data-hint-button', '');
  expect(await clips(page)).toHaveLength(before);
  await page.clock.runFor(12_000);
  await expect(hint(page)).toHaveAttribute('data-hint-button', 'still');
  const after = await clips(page);
  expect(after.length).toBeGreaterThan(before);
  expect(after.at(-1)).toBe(line);
  await page.screenshot({ path: info.outputPath('still.png') });

  // 화면을 누르면 그치고, 또 가만히 있어도 같은 말은 되풀이하지 않는다
  await page.locator('[data-balance-progress="1"]').click();
  await expect(hint(page)).toHaveAttribute('data-hint-button', '');
  await page.clock.runFor(23_000);
  await expect(hint(page)).toHaveAttribute('data-hint-button', 'still');
  expect(await clips(page)).toHaveLength(after.length);
});

test('읽어 주기를 꺼 두면 말없이 힌트 단추만 알려 준다', async ({ page, context }) => {
  await openBalance(page, context, false);
  await page.clock.runFor(23_000);
  await expect(hint(page)).toHaveAttribute('data-hint-button', 'still');
  expect(await clips(page)).toHaveLength(0);
});

test('놀이의 만져 보기에서도: 가만히 있으면 안내를 한 번 더, 사과를 세는 동안에는 말하지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave(), locale: 'ko' });
  await mockVoice(context, true);
  await page.clock.install();
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^도토리 마을/);
  await page.getByRole('button', { name: /사과 세기/ }).first().click();
  await page.locator('main button:has(svg[data-icon="arrow-right"])').click(); // 만져 보기
  const apple = page.getByRole('button', { name: ko.math.a11y.countItem });
  await expect(apple.first()).toBeVisible();
  const line = (await clips(page)).at(-1);
  const start = (await clips(page)).length;
  await page.clock.runFor(12_000);
  await apple.first().click(); // 누르면 처음부터 다시 기다린다
  await page.clock.runFor(12_000);
  expect((await clips(page)).slice(start).filter((c) => c === line)).toHaveLength(0);
  await page.clock.runFor(12_000);
  expect((await clips(page)).slice(start).filter((c) => c === line)).toHaveLength(1);
});

test('쉬어 가기 알림 뒤에는 쉬자는 말이 아니라 하던 문제를 한 번 더 말한다', async ({ page, context }) => {
  await openBalance(page, context, true, 15);
  await expect.poll(async () => (await clips(page)).length).toBeGreaterThan(0);
  const line = (await clips(page)).at(-1);
  await page.clock.runFor(15 * 60_000 + 2000);
  await expect(page.getByRole('dialog')).toBeVisible();
  const rest = (await clips(page)).at(-1);
  expect(rest).not.toBe(line);
  await page.clock.runFor(22_000); // 쉬는 동안에는 문제를 말하지 않는다
  expect((await clips(page)).at(-1)).toBe(rest);
  await page.getByRole('dialog').getByRole('button').click();
  await page.clock.runFor(24_000);
  const all = await clips(page);
  expect(all.at(-1)).toBe(line);
  expect(all.filter((c) => c === rest)).toHaveLength(1);
});

test('해 보기: 안내를 다시 말하는 순간에 힌트 단추도 함께 알려 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await mockVoice(context, true, { speakMs: 3000 });
  await page.clock.install();
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  const next = page.getByRole('button', { name: 'Next' });
  await next.click();
  const apple = page.getByRole('button', { name: 'Count this one' });
  while (await apple.count()) await apple.first().click();
  await page.clock.runFor(10_000);
  await waitLastButtonEnabled(page);
  await next.click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: answersFor('counting1').firstPredict, exact: true }).click();
  await page.clock.runFor(60_000); // 확인하기 시범
  await waitLastButtonEnabled(page);
  await next.click();
  await next.click(); // 해 보기
  const button = page.locator('[data-hint-button]');
  await expect(button).toHaveAttribute('data-hint-button', '');
  const before = (await clips(page)).length;
  await page.clock.runFor(12_000);
  await expect(button).toHaveAttribute('data-hint-button', '');
  await page.clock.runFor(12_000);
  await expect(button).toHaveAttribute('data-hint-button', 'still');
  expect((await clips(page)).length).toBeGreaterThan(before);
});
