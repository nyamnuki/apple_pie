import { test, expect } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 글씨 '아주 크게'의 내 방: 글자는 크게 그대로 두고, 아래 메뉴까지 조금만 밀면 닿는다.
// (2027-01-01: 390×797 에서 436px, 좁은 폰은 900px 넘게 밀어야 했다. 그림·둥근 단추·틈이 글씨를 따라 1.4배가 되어서)
const SETS = { 둘: ['counting1', 'comparing1'], 셋: ['counting1', 'addition1', 'subtraction1', 'difference1'], 모두: LESSONS.map((l) => l.id) };
const SIZES = [[320, 760], [360, 640], [360, 760], [375, 553], [375, 667], [390, 664], [390, 797], [390, 844], [412, 839], [430, 932], [768, 1024]] as const;
// 밀어도 되는 거리(px): 고치기 전에는 한국어 929, 영어 1421 까지 갔다
const LIMIT = { ko: (w: number) => (w < 360 ? 300 : 250), en: () => 260 }; // 영어는 2027-01-01 에 한 번 더 줄였다 (roomEnglish.spec.ts)
for (const locale of ['ko', 'en'] as const)
  for (const [set, done] of Object.entries(SETS))
    test(`아주 큰 글씨의 내 방: 아래 메뉴가 가깝고 겹치거나 잘린 것이 없다 (${locale}, 끝낸 놀이 ${set})`, async ({ page, context }) => {
      test.setTimeout(120_000);
      await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
      await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: done }), locale });
      await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: 'xlarge' })));
      await page.goto('/');
      await startApp(page);
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        const where = `${width}×${height}`;
        await expect(async () => {
          const r = await page.evaluate(() => {
            const box = (e: Element) => (({ left, right, top, bottom, width, height }) => ({ left, right, top, bottom, width, height }))(e.getBoundingClientRect());
            const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => box(e).width > 0);
            const pic = all('[data-room-pic] button').map(box);
            const main = document.querySelector('main')!;
            return {
              scroll: main.parentElement!.scrollHeight - main.parentElement!.clientHeight,
              side: main.parentElement!.scrollWidth - main.parentElement!.clientWidth,
              cut: all('[data-room-menu] button, [data-room-extras] .line-clamp-2').filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).map((e) => e.innerText),
              over: pic.some((a, i) => pic.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)),
              // 단추 이름이 단추 끝에 닿지 않는다 (영어 'Workshop')
              tight: all('nav.grid button').filter((e) => { const range = document.createRange(); range.selectNodeContents([...e.childNodes].find((c) => c.nodeType === 3)!); const [t, b] = [range.getBoundingClientRect(), box(e)]; return t.right > b.right - 4 || t.left < b.left + 4; }).map((e) => e.innerText),
              small: all('main button').filter((e) => Math.min(box(e).width, box(e).height) < 47.5).map((e) => e.innerText || e.ariaLabel),
              extras: all('[data-room-extras] [data-small]').map(box),
              nav: all('nav.grid button').map(box),
              font: parseFloat(getComputedStyle(all('nav.grid button')[1]).fontSize),
            };
          });
          // 영어는 낱말이 길어 더 민다. 가장 좁은 폰(320)과 가장 긴 안내가 상한을 정한다
          expect(r.scroll, `${where} 미는 거리`).toBeLessThanOrEqual(width === 768 ? 0 : LIMIT[locale](width));
          expect(r.side, `${where} 옆으로 넘침`).toBeLessThanOrEqual(0);
          expect(r.cut, `${where} 잘린 글`).toEqual([]);
          expect(r.tight, `${where} 단추 끝에 닿은 이름`).toEqual([]);
          expect(r.over, `${where} 방 위 단추끼리 겹침`).toBe(false);
          expect(r.small, `${where} 작은 단추`).toEqual([]);
          // 오늘의 문제와 마음껏 풀기는 반씩 나란히 (2026-12-28 의견)
          expect(Math.abs(r.extras[0].top - r.extras[1].top), `${where} 나란히`).toBeLessThan(2);
          expect(Math.abs(r.extras[0].width - r.extras[1].width), `${where} 같은 너비`).toBeLessThan(2);
          // 놀이하기는 한 줄을 다 쓰고, 나머지 넷은 둘씩
          expect(r.nav[0].width, `${where} 놀이하기`).toBeGreaterThan(r.nav[1].width * 1.9);
          expect(Math.abs(r.nav[1].width - r.nav[2].width)).toBeLessThan(2);
          expect(Math.abs(r.nav[1].top - r.nav[2].top)).toBeLessThan(2);
          // 글자는 줄이지 않는다 (보통 글씨는 14~18px)
          expect(r.font, `${where} 글자 크기`).toBeGreaterThanOrEqual(height === 553 ? 18.5 : 22);
        }).toPass({ timeout: 5000 });
      }
    });
