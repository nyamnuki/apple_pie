import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, guide } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 보너스 놀이 찾기: 방에서 루루가 알려 주고, 놀이 목록의 카드에 '새로'
const quiet = (context: import('@playwright/test').BrowserContext, done: string[] = []) =>
  context.addInitScript((keys) => {
    if (!localStorage.getItem('mathTown.settings')) localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0 }));
    for (const k of keys) if (!localStorage.getItem(k)) localStorage.setItem(k, '{"stage":0}');
  }, done);

const played = (plays: number) => ({ counting1: { plays, firstTry: 0, hints: 0, lastPlayed: new Date().toISOString() } });

test('안 해 본 보너스 놀이를 방에서 알려 주고, 카드에 새로 표시가 있다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'], lessonStats: played(2) }), locale: 'ko' });
  await quiet(context);
  await page.goto('/');
  await startApp(page);
  await expect(guide(page)).toHaveText(ko.room.tips.bonus.replace('{region}', ko.regions.acornVillage));
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^도토리 마을/);
  await expect(page.locator('[data-quick-open] [data-bonus-new]')).toBeVisible();
  await expect(page.locator('[data-bonus-played]')).toHaveCount(0);
});

test('해 본 보너스 놀이는 더 알리지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'], lessonStats: played(2) }), locale: 'ko' });
  await quiet(context, ['mathTown.quickLook', 'mathTown.trace', 'mathTown.solids', 'mathTown.table']);
  await page.goto('/');
  await startApp(page);
  await expect(guide(page)).toHaveText(ko.room.tips.cozy3);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^도토리 마을/);
  await expect(page.locator('[data-quick-open] [data-bonus-played]')).toBeVisible();
  await expect(page.locator('[data-quick-open] [data-bonus-new]')).toHaveCount(0);
  await expect(page.locator('[data-trace-open] [data-bonus-played]')).toBeVisible();
});

test('마을의 두 덤 놀이 가운데 하나만 해 봤으면 남은 놀이를 계속 알려 준다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'], lessonStats: played(2) }), locale: 'ko' });
  await quiet(context, ['mathTown.quickLook']);
  await page.goto('/');
  await startApp(page);
  await expect(guide(page)).toHaveText(ko.room.tips.bonus.replace('{region}', ko.regions.acornVillage));
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^도토리 마을/);
  await expect(page.locator('[data-quick-open] [data-bonus-played]')).toBeVisible();
  await expect(page.locator('[data-trace-open] [data-bonus-new]')).toBeVisible(); // 숫자 따라 그리기는 아직
});
