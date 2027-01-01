import { expect, type Page } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { LESSONS, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

// 수업의 단계 줄을 여는 방법과 재는 방법 (stageRow.spec.ts)
// 잎과 이름이 다른 것에 덮이거나 화면 밖으로 나가는 곳
export const rowTrouble = (page: Page) =>
  page.evaluate(() => {
    const row = document.querySelector('[data-stage-row]') ?? document.querySelector('[data-opponent-lesson]')!.parentElement!;
    const leaves = [...row.querySelectorAll('[data-stage-leaf]')].map((e) => ({ what: '잎', r: e.getBoundingClientRect() }));
    const words = row.querySelector('p > [aria-hidden]')!;
    const range = document.createRange();
    range.selectNodeContents(words);
    const name = [...range.getClientRects()].map((r) => ({ what: '이름', r }));
    const friend = { what: '친구', r: row.querySelector('[data-opponent-lesson]')!.getBoundingClientRect() };
    const buttons = [...row.querySelectorAll('button')].map((b) => ({ what: `단추 ${b.getAttribute('aria-label')}`, r: b.getBoundingClientRect() }));
    const out: string[] = [];
    const cross = (a: { what: string; r: DOMRect }, b: { what: string; r: DOMRect }) => {
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 1 && y > 3) out.push(`${a.what} × ${b.what} ${Math.round(x)}x${Math.round(y)}`); // 글 상자에는 위아래로 빈틈이 있다
    };
    for (const a of [...leaves, ...name]) for (const b of [...buttons, friend]) cross(a, b);
    for (const a of leaves) for (const b of name) cross(a, b);
    for (const b of buttons) cross(b, friend);
    if (buttons.length > 1) cross(buttons[0], buttons[1]);
    for (const a of [...leaves, ...name, ...buttons]) if (a.r.left < -0.5 || a.r.right > innerWidth + 0.5) out.push(`화면 밖 ${a.what}`);
    if (name.length !== 1) out.push(`이름이 ${name.length}줄`);
    for (const b of buttons) if (Math.min(b.r.width, b.r.height) < 47.5) out.push(`작은 ${b.what}`);
    const small = Math.min(...leaves.map((l) => l.r.width));
    if (small < 11) out.push(`작은 잎 ${small}`);
    return out;
  });

// 예상하기부터 여는 놀이(도전 단계가 있는 끝낸 놀이)로 단추가 있는 네 단계를 차례로 연다
export async function eachStage(page: Page, locale: 'ko' | 'en', settings: object, look: (stage: string) => Promise<void>) {
  const lesson = LESSONS.find((l) => l.id === 'counting1')!;
  await seed(page.context(), { save: makeSave({ completedLessons: LESSONS.map((l) => l.id), lessonStats: { [lesson.id]: { plays: 2, firstTry: 2, hints: 0, lastPlayed: '2026-11-01T00:00:00Z', boost: 1 } } }), locale });
  await page.context().addInitScript((s) => localStorage.setItem('mathTown.settings', JSON.stringify(s)), { voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, ...settings });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: translate(locale, 'menu.play'), exact: true }).click();
  await goToRegion(page, new RegExp(`^${translate(locale, getRegion(lesson.region).nameKey)}`));
  await page.getByRole('button', { name: translate(locale, lessonKey(lesson.id, 'title')) }).first().click();
  const choices = page.locator('[role=group] button');
  const next = page.getByRole('button', { name: translate(locale, 'math.next'), exact: true });
  await expect(choices.first()).toBeVisible();
  await look('predict');
  await choices.first().click();
  await expect(next).toBeEnabled({ timeout: 25_000 });
  await look('verify');
  await next.click();
  await look('discover');
  await next.click();
  await expect(page.locator('[data-hint-button]')).toBeVisible();
  await look('apply');
}
