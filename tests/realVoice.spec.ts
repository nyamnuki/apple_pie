import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';

// 녹음 파일을 흉내 내지 않고 진짜로 튼다: 이 브라우저가 우리 mp3 를 끝까지 읽고, 이어지는 문장도 막히지 않는지.
// (아이폰의 '누른 뒤에만 소리' 규칙은 자동 검사에서 똑같이 만들 수 없다)
test('진짜 녹음이 끝까지 나오고, 두 문장을 이어서 읽는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1'] }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: true, music: false, sound: false, breakMinutes: 0 }));
    const w = window as unknown as { __voice: string[] };
    w.__voice = [];
    const Real = window.Audio;
    (window as unknown as { Audio: unknown }).Audio = function (src?: string) {
      const a = new Real(src);
      const name = () => a.currentSrc.split('/').pop();
      a.addEventListener('playing', () => w.__voice.push(`start ${name()}`));
      a.addEventListener('ended', () => w.__voice.push(`end ${name()} ${a.currentTime > 0.5 ? 'ok' : 'short'}`));
      a.addEventListener('error', () => w.__voice.push(`error ${a.error?.code} ${a.getAttribute('src')}`));
      return a;
    };
  });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, /^수정 동굴/);
  await page.locator('[data-balance-open] button').first().click();
  await expect(page.locator('[data-balance-progress="1"]')).toBeVisible();
  const voice = () => page.evaluate(() => (window as unknown as { __voice: string[] }).__voice);
  // 틀리면 두 조각('무거워요/가벼워요' 뒤에 이어지는 말)이나 다음 안내가 이어진다
  const [l, r] = (await page.locator('[data-balance-equation]').textContent())!.split('=');
  const answer = l.split('+').reduce((n, x) => n + Number(x), 0) - Number(r.split('+')[0]);
  await expect.poll(async () => (await voice()).filter((v) => v.startsWith('end')).length, { timeout: 20_000 }).toBeGreaterThan(0);
  const before = (await voice()).length;
  await page.locator(`[data-balance-choice="${answer}"]`).click();
  await expect(page.getByText(ko.math.rightPrefix).first()).toBeVisible();
  // '맞아요!' 다음에 '양쪽이 똑같아요' 가 이어서 끝까지
  await expect.poll(async () => (await voice()).slice(before).filter((v) => v.startsWith('end') && v.endsWith('ok')).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  expect((await voice()).filter((v) => v.startsWith('error'))).toEqual([]);
});
