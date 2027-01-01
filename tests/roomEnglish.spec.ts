import { test, expect } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { LESSONS } from '../src/data/math/lessons';

// 좁은 폰의 영어 내 방: 낱말이 길어 줄이 늘어도 아래 메뉴까지 조금만 밀면 닿는다.
// (2027-01-01 에 잰 것: '아주 크게' 429px, '조금 크게' 424px, '보통' 262px. 글자 크기는 줄이지 않고 놓는 자리만 바꿨다)
const SIZES = [[320, 760], [344, 882], [360, 640], [360, 740], [360, 800], [375, 667], [390, 664], [390, 797], [412, 839], [430, 932]] as const;
const LIMIT = { normal: 90, large: 130, xlarge: 260 };
const FONT = { normal: 20, large: 22.5, xlarge: 28 }; // 오늘의 놀이 이름의 글자 크기(px): 그대로

// 글이 단추 밑에 깔린 곳 (글자 줄마다 본다)
const under = () => {
  const main = document.querySelector('main')!;
  main.style.display = 'none'; // 화면 크기를 바꾼 뒤 사파리가 앞 크기의 줄바꿈을 기억하지 않게
  void main.offsetHeight;
  main.style.display = '';
  const out: string[] = [];
  for (const [words, over] of [['[data-room-tip] p', '[data-room-tip] [data-read-aloud]'], ['[data-today-words]', '[data-today] > button:last-child'], ['[data-today-words]', '[data-today-goal]']]) {
    const [el, b] = [document.querySelector(words), document.querySelector(over)?.getBoundingClientRect()];
    if (!el || !b) continue;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      for (const r of range.getClientRects()) if (r.left < b.right - 1 && b.left < r.right - 1 && r.top < b.bottom - 1 && b.top < r.bottom - 1) out.push(`${over}: ${walk.currentNode.textContent}`);
    }
  }
  return out;
};

for (const textSize of ['normal', 'large', 'xlarge'] as const)
  test(`영어 내 방 (${textSize}): 아래 메뉴가 가깝고 글이 단추에 가리지 않는다`, async ({ page, context }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'en-US' }] } }));
    await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: LESSONS.map((l) => l.id) }), locale: 'en' });
    await context.addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size })), textSize);
    await page.goto('/');
    await startApp(page);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const where = `${width}×${height}`;
      await expect(async () => {
        expect(await page.evaluate(under), `${where} 단추에 가린 글`).toEqual([]);
        const r = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const sc = document.querySelector('main')!.parentElement!;
          const [card, hear, lulu, gear] = [box('[data-today] > button:first-child'), box('[data-today] > button:last-child'), box('[data-room-tip] [role=img]'), box('main header button:last-of-type')];
          return {
            scroll: sc.scrollHeight - sc.clientHeight,
            side: sc.scrollWidth - sc.clientWidth,
            // 단추 한가운데를 누르면 이름 듣기가 아니라 놀이가 열린다
            center: hear.left > card.left + card.width / 2 + 3,
            lulu: lulu.top >= gear.bottom - 2 || lulu.right < gear.left,
            hear: Math.min(hear.width, hear.height),
            font: parseFloat(getComputedStyle(document.querySelector('[data-today-words] > :last-child')!).fontSize),
          };
        });
        expect(r.scroll, `${where} 미는 거리`).toBeLessThanOrEqual(LIMIT[textSize]);
        expect(r.side, `${where} 옆으로 넘침`).toBeLessThanOrEqual(0);
        expect(r.center, `${where} 오늘의 놀이 가운데`).toBe(true);
        expect(r.lulu, `${where} 루루가 설정 단추를 가리지 않음`).toBe(true);
        expect(r.hear, `${where} 이름 듣기 크기`).toBeGreaterThanOrEqual(48);
        expect(r.font, `${where} 글자 크기`).toBeGreaterThanOrEqual(FONT[textSize] - 0.1);
      }).toPass({ timeout: 5000 });
    }
  });

// 아주 큰 글씨에서 루루의 질문을 열면 글의 첫 줄이 스피커 밑에 깔렸다 (2027-01-01)
for (const locale of ['ko', 'en'] as const)
  test(`아주 큰 글씨: 루루의 질문이 스피커에 가리지 않는다 (${locale})`, async ({ page, context }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {}, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] } }));
    await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale });
    await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: 'xlarge' })));
    await page.goto('/');
    await startApp(page);
    await page.setViewportSize({ width: 390, height: 797 });
    await page.getByRole('button', { name: locale === 'ko' ? '루루의 질문' : "Lulu's question" }).click();
    for (const [width, height] of [[320, 760], [360, 640], [390, 664], [390, 797], [430, 932]] as const) {
      await page.setViewportSize({ width, height });
      await expect(async () => expect(await page.evaluate(under), `${width}×${height}`).toEqual([])).toPass({ timeout: 5000 });
    }
  });
