import { test, expect } from '@playwright/test';
import { goToRegion, makeSave, seed, startApp } from './helpers';
import { mash } from './mash';
import { LESSONS, getLesson, lessonKey } from '../src/data/math/lessons';
import { getRegion } from '../src/data/regions/regions';
import { translate } from '../src/i18n/translate';

// 수업의 마지막 문제를 맞히면 답 단추 아래에 '끝내기'가 생긴다. 어느 폰에서도 밀지 않고 온전히 보이고, 아이가 누를 만큼 크다.
// (2026-12-31: 시계 놀이 두 개는 주소창이 있는 아이폰 SE 에서 6~10px, 더하기·빼기·규칙·순서는 옆으로 돌린 폰에서 4~19px 잘려 있었다)
const ALL = LESSONS.map((l) => l.id);
const SIZES = [[320, 568], [375, 553], [375, 667], [360, 640], [390, 664], [390, 844], [667, 331], [750, 340], [844, 390], [820, 1180]] as const;
const WAYS = [
  { locale: 'ko', text: 'normal' },
  { locale: 'ko', text: 'large' },
  { locale: 'ko', text: 'xlarge' },
  { locale: 'en', text: 'normal' },
  { locale: 'en', text: 'xlarge' },
] as const;
for (const { locale, text } of WAYS)
  for (const id of ['clock1', 'clock2', 'addition1', 'subtraction1', 'patterns1', 'ordinal1'] as const)
    test(`맞힌 뒤 끝내기가 다 보인다: ${id} ${locale} 글씨 ${text}`, async ({ page, context }) => {
      test.setTimeout(150_000);
      const w = (key: Parameters<typeof translate>[1]) => translate(locale, key);
      await seed(context, { save: makeSave({ completedLessons: ALL.filter((x) => x !== id) }), locale });
      await context.addInitScript((textSize) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize })), text);
      await page.setViewportSize({ width: 390, height: 664 });
      await page.goto('/');
      await startApp(page);
      await page.getByRole('button', { name: w('menu.play'), exact: true }).click();
      await goToRegion(page, new RegExp(`^${translate(locale, getRegion(getLesson(id).region).nameKey)}`));
      await page.getByRole('button', { name: w(lessonKey(id, 'title')) }).first().click();
      await mash(page, { presses: 1500, ms: 90_000, leave: [w('a11y.goBack'), w('a11y.readAloud'), w('math.watchAgain')], stop: w('math.finish') });
      const finish = page.getByRole('button', { name: w('math.finish'), exact: true });
      await expect(finish).toBeVisible();
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        const where = `${width}x${height}`;
        await expect(async () => {
          const r = await finish.evaluate((el) => {
            const box = (e: Element) => e.getBoundingClientRect();
            const f = box(el);
            const others = [...document.querySelectorAll('main button, [data-play-board], [data-equation]')].filter((e) => e !== el && box(e).width > 0);
            const over = others.filter((e) => { const b = box(e); return b.left < f.right - 1 && b.right > f.left + 1 && b.top < f.bottom - 1 && b.bottom > f.top + 1; });
            const small = [...document.querySelectorAll('main button')].filter((b) => box(b).width > 0 && !b.closest('[data-play-board]') && (box(b).width < 47.5 || box(b).height < 47.5));
            return { bottom: f.bottom - innerHeight, width: f.width, height: f.height, cut: el.scrollWidth - el.clientWidth, over: over.map((e) => e.textContent), small: small.map((e) => e.textContent) };
          });
          expect(r.bottom, `${where} 끝내기 아래 끝`).toBeLessThanOrEqual(0.5);
          expect(r.width, `${where} 끝내기 너비`).toBeGreaterThanOrEqual(110);
          expect(r.height, `${where} 끝내기 높이`).toBeGreaterThanOrEqual(47.5);
          expect(r.cut, `${where} 끝내기 글자`).toBeLessThanOrEqual(1);
          expect(r.over, `${where} 겹친 것`).toEqual([]);
          expect(r.small, `${where} 작은 단추`).toEqual([]);
        }).toPass({ timeout: 5000 });
      }
    });
