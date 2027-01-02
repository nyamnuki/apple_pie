import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';

// 톡톡 연달아 눌러도, 누른 자리에 새로 나온 단추는 잠깐 쉬었다가 눌린다 (src/app/tapRest.ts)
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
type Rest = { text: string; hit: boolean };

test('확인 자리에 나온 다음 단추와 다음 자리에 나온 단추는 잠깐 쉬고, 원래 있던 단추는 빠르게 눌러도 모두 눌린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    localStorage.setItem('mathTown.setClock', JSON.stringify({ stage: 0 }));
    // 쉬게 된 단추를 적어 둔다. hit: 그때 그 자리를 누르면 그 단추가 눌리는지
    const rests: Rest[] = [];
    (window as unknown as { __rests: Rest[] }).__rests = rests;
    new MutationObserver((list) => {
      for (const { target } of list) {
        const b = target as HTMLElement;
        if (!b.hasAttribute('data-tap-rest')) continue;
        const r = b.getBoundingClientRect();
        rests.push({ text: b.textContent ?? '', hit: b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-tap-rest'] });
  });
  const rests = () => page.evaluate(() => (window as unknown as { __rests: Rest[] }).__rests.splice(0));

  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Rainbow Lake/);
  await page.locator('[data-set-clock-open] button').first().click();
  const face = page.locator('[data-clock-now]');
  await expect(face).toBeVisible();
  const hour = Number((await page.locator('[data-clock-want]').getAttribute('data-clock-want'))!.split(':')[0]);
  await page.waitForTimeout(400);
  await rests();
  for (let i = 0; i < hour; i++) await page.locator('[data-clock-turn="hour+"]').click();
  await expect(face).toHaveAttribute('data-clock-now', `${hour}:0`);
  expect(await rests()).toEqual([]);

  await page.locator('[data-clock-check]').click();
  await expect.poll(rests).toEqual([{ text: 'Next', hit: false }]);
  // 쉬고 나면 그대로 눌린다
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('[data-set-clock-progress="2"]')).toBeVisible();
  await expect(page.locator('[data-tap-rest]')).toHaveCount(0);
});

test('이미 손가락이 내려간 단추는 쉬게 하지 않는다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // 누른 자리에 새 단추가 나온다. 하나는 그냥, 하나는 이미 눌린 채로 (눌린 표시는 :active 와 똑같이 다룬다)
  const rested = (pressed: boolean) =>
    page.evaluate(async (pressed) => {
      const at = { clientX: 60, clientY: 60 };
      document.elementFromPoint(at.clientX, at.clientY)!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, ...at }));
      const b = document.createElement('button');
      b.style.cssText = 'position:fixed;left:20px;top:20px;width:80px;height:80px;z-index:999';
      if (pressed) b.setAttribute('data-pressed', '');
      // 쉬게 하는 일은 화면을 그릴 때마다 본다. 시험 기계의 사파리 엔진은 한 번 그리는 데 오래 걸리기도 해서, 시간 대신 그린 횟수로 기다린다
      let rest = false;
      new MutationObserver(() => (rest ||= b.hasAttribute('data-tap-rest'))).observe(b, { attributes: true });
      document.body.append(b);
      for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => setTimeout(r));
      b.remove();
      return rest;
    }, pressed);
  expect(await rested(false)).toBe(true);
  expect(await rested(true)).toBe(false);
});
