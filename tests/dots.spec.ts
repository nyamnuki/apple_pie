import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';
import { PICTURES, type PictureId } from '../src/features/dots/dots';

// 점 이어 그림 그리기: 바람 언덕 놀이 목록 맨 아래의 덤 놀이
type Context = import('@playwright/test').BrowserContext;
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const setup = (context: Context, stage: number | null = null) =>
  context.addInitScript((s) => {
    if (localStorage.getItem('mathTown.settings')) return;
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    if (s !== null) localStorage.setItem('mathTown.dots', JSON.stringify({ stage: s }));
  }, stage);

async function openDots(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Windy Hill/);
  await page.locator('[data-dots-open]').getByRole('button', { name: new RegExp(en.dots.title) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.dots.title);
}
const board = (page: Page) => page.locator('[data-dots-board]');
const dot = (page: Page, n: number) => page.locator(`[data-dot="${n}"]`);

// 이 판의 처음 수와 뛰는 수는 안내 문장에서 읽는다
async function rule(page: Page) {
  const text = (await page.getByText(/^\d+! Start here/).first().textContent())!;
  const picture = (await board(page).getAttribute('data-dots-board')) as PictureId;
  return { start: Number(/^(\d+)!/.exec(text)![1]), step: Number(/add (\d+) each time/.exec(text)?.[1] ?? 1), length: PICTURES[picture].length };
}
async function finishPicture(page: Page) {
  const { start, step, length } = await rule(page);
  for (let i = 0; i < length; i++) await dot(page, start + step * i).click();
  await expect(board(page)).toHaveAttribute('data-dots-state', 'done');
  await expect(page.locator('[data-dots-picture]')).toBeVisible();
}

test('세 그림을 이으면 끝나고, 단계가 기억되며 게임 저장은 그대로다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  const problems = collectProblems(page);
  await openDots(page);
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>dots');
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.stickers]);
  };
  const before = await progress();
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  for (let i = 0; i < 3; i++) {
    expect((await rule(page)).start).toBe(1);
    await expect(dot(page, 1)).toHaveAttribute('data-dot-glow', ''); // 시작할 점은 반짝인다
    await finishPicture(page);
    await page.getByRole('button', { name: i === 2 ? 'Finish' : 'Next', exact: true }).click();
  }
  await expect(page.locator('[data-dots-summary] li')).toHaveCount(3);
  expect(await page.evaluate(() => localStorage.getItem('mathTown.dots'))).toBe('{"stage":1}');
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-dots-open] [data-bonus-played]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('5씩 뛰어 센다. 차례가 아닌 수는 이어지지 않고, 두 번 틀리거나 힌트를 누르면 다음 점이 반짝인다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context, 3);
  await openDots(page);
  const { start, step, length } = await rule(page);
  expect([start, step]).toEqual([5, 5]);
  await dot(page, 5).click();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '1');
  await expect(page.locator('[data-dot-glow]')).toHaveCount(0);
  // 차례에 없는 수 (5의 배수가 아닌 점)
  const numbers = await page.locator('[data-dot]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-dot'))));
  const stranger = numbers.find((n) => n % 5 !== 0)!;
  expect(stranger).toBeTruthy();
  await dot(page, stranger).click();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '1');
  await expect(page.getByText('5! Find the number that is 5 more.')).toBeVisible();
  await dot(page, 20).click();
  await expect(dot(page, 10)).toHaveAttribute('data-dot-glow', '');
  await dot(page, 5).click(); // 이미 이은 점은 눌러도 그대로
  await dot(page, 10).click();
  await expect(page.locator('[data-dot-glow]')).toHaveCount(0);
  await page.locator('[data-hint-button]').click();
  await expect(dot(page, 15)).toHaveAttribute('data-dot-glow', '');
  for (let i = 2; i < length; i++) await dot(page, 5 + 5 * i).click();
  await expect(board(page)).toHaveAttribute('data-dots-state', 'done');
});

test('손가락을 떼지 않고 그어도 이어지고, 처음부터 다시 할 수 있다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await setup(context);
  await openDots(page);
  const center = async (n: number) => {
    const r = (await dot(page, n).boundingBox())!;
    return [r.x + r.width / 2, r.y + r.height / 2] as const;
  };
  await page.mouse.move(...(await center(1)));
  await page.mouse.down();
  for (const n of [2, 3, 4]) await page.mouse.move(...(await center(n)), { steps: 6 });
  await page.mouse.up();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '4');
  await page.locator('[data-dots-clear]').click();
  await expect(board(page)).toHaveAttribute('data-dots-linked', '0');
});

// 작은 폰에서도 점 단추가 서로 덮지 않고 판 안에 있다
for (const [width, height] of [
  [320, 640],
  [375, 553],
  [390, 664],
  [667, 331],
] as const)
  test(`점의 자리 ${width}x${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }) });
    await setup(context, 3);
    await openDots(page);
    const found = await page.evaluate(() => {
      const box = document.querySelector('[data-dots-board]')!.closest('section')!.getBoundingClientRect();
      const dots = [...document.querySelectorAll('[data-dot]')].map((e) => ({ n: e.getAttribute('data-dot'), r: e.querySelector('[data-dot-face]')!.getBoundingClientRect() }));
      const out: string[] = [];
      for (const [i, a] of dots.entries()) {
        if (a.r.left < box.left - 1 || a.r.right > box.right + 1 || a.r.top < box.top - 1 || a.r.bottom > box.bottom + 1) out.push(`판 밖 ${a.n}`);
        // 보이는 동그라미(40px)끼리 겹치지 않는다
        if (a.r.width < 38) out.push(`작은 동그라미 ${a.n} ${a.r.width}`);
        for (const b of dots.slice(i + 1)) if (Math.hypot(a.r.x - b.r.x, a.r.y - b.r.y) < 40.5) out.push(`겹침 ${a.n} ${b.n} ${Math.round(Math.hypot(a.r.x - b.r.x, a.r.y - b.r.y))}`);
      }
      return out;
    });
    expect(found).toEqual([]);
    await finishPicture(page);
  });

// ===== 누르려던 점이 눌리는지 (2026-12-29) =====
// 그림 아홉 개를 폰 화면 크기마다 모두 열어, 놀이판 곳곳을 짚어 본다: 언제나 손가락에서 가장 가까운 점이 받는다.
// 섞는 난수를 이 값으로 묶어 두면 첫 그림과 둘째 그림이 정해진다. 둘째 그림은 첫 그림을 다 이어야 나온다
const ORDER: { rand: number; pictures: PictureId[] }[] = [
  { rand: 0.05, pictures: ['house', 'fish'] },
  { rand: 0.12, pictures: ['crown'] },
  { rand: 0.2, pictures: ['heart'] },
  { rand: 0.25, pictures: ['boat', 'apple'] },
  { rand: 0.3, pictures: ['boat', 'cat'] },
  { rand: 0.35, pictures: ['mushroom'] },
  { rand: 0.6, pictures: ['star'] },
];

const wrongTaps = (page: Page) =>
  page.evaluate(() => {
    const dots = [...document.querySelectorAll('[data-dot]')].map((e) => {
      const r = e.querySelector('[data-dot-face]')!.getBoundingClientRect();
      return { n: e.getAttribute('data-dot')!, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
    });
    const field = document.querySelector('[data-dots-board]')!.closest('section')!;
    const sheet = document.querySelector('[data-dots-board] [role="group"]')!.getBoundingClientRect();
    const out: string[] = [];
    for (const [i, a] of dots.entries()) for (const b of dots.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < (a.w + b.w) / 2) out.push(`동그라미가 겹침 ${a.n} ${b.n}`);
    for (let x = sheet.left + 1; x < sheet.right; x += 4)
      for (let y = sheet.top + 1; y < sheet.bottom; y += 4) {
        const el = document.elementFromPoint(x, y);
        if (!el || !field.contains(el)) continue; // 놀이판의 둥근 모서리 밖
        const [first, second] = dots.map((d) => ({ n: d.n, d: Math.hypot(d.x - x, d.y - y) })).sort((a, b) => a.d - b.d);
        if (second.d - first.d < 2) continue; // 두 점의 한가운데
        const hit = el.closest('[data-dot]')?.getAttribute('data-dot') ?? null;
        if (first.d < 30 ? hit !== first.n : first.d > 33 && hit !== null) out.push(`${first.n}에서 ${Math.round(first.d)}px, 다음은 ${second.n}(${Math.round(second.d)}px): ${hit}`);
      }
    return out;
  });

// 잰 값: 그림 칸의 너비, 가장 가까운 두 점의 거리, 48px 동그라미였다면 겹쳤을 짝의 수
const crowd = (page: Page) =>
  page.evaluate(() => {
    const at = [...document.querySelectorAll('[data-dot-face]')].map((e) => e.getBoundingClientRect()).map((r) => [r.x + r.width / 2, r.y + r.height / 2]);
    const gaps = at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
    return `칸 ${Math.round(document.querySelector('[data-dots-board] [role="group"]')!.getBoundingClientRect().width)} 거리 ${Math.min(...gaps).toFixed(1)} 겹침 ${gaps.filter((g) => g < 48).length}`;
  });

for (const [width, height, textSize] of [
  [320, 640, 'normal'],
  [320, 640, 'xlarge'],
  [375, 553, 'normal'],
  [390, 664, 'normal'],
  [390, 797, 'normal'],
  [667, 331, 'normal'],
] as const)
  test(`누르려던 점이 눌린다 ${width}x${height} ${textSize}`, async ({ page, context }) => {
    test.slow(); // 그림 아홉 개
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }) });
    await context.addInitScript((size) => {
      localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, textSize: size }));
      localStorage.setItem('mathTown.dots', JSON.stringify({ stage: 3 }));
      const real = Math.random;
      Math.random = () => (window as { fixedRandom?: number }).fixedRandom ?? real();
    }, textSize);
    await page.goto('/');
    await startApp(page);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await goToRegion(page, /^Windy Hill/);
    const seen = new Set<string>();
    for (const { rand, pictures } of ORDER) {
      const open = page.locator('[data-dots-open]').getByRole('button', { name: new RegExp(en.dots.title) });
      await expect(open).toBeVisible();
      await page.evaluate((r) => ((window as { fixedRandom?: number }).fixedRandom = r), rand);
      await open.click();
      await expect(board(page)).toBeVisible();
      await page.evaluate(() => delete (window as { fixedRandom?: number }).fixedRandom);
      for (const [i, picture] of pictures.entries()) {
        await expect(board(page)).toHaveAttribute('data-dots-board', picture);
        if (!seen.has(picture)) {
          seen.add(picture);
          await expect.poll(() => wrongTaps(page), { message: picture }).toEqual([]);
          console.log(`[점 자리] ${width}x${height} ${textSize} ${picture} ${await crowd(page)}`);
          // 시작할 점을 가장 가까운 이웃 쪽으로 치우쳐 눌러도 그 점이 이어진다
          const { start } = await rule(page);
          const at = await page.evaluate((n) => {
            const mid = (e: Element) => {
              const r = e.querySelector('[data-dot-face]')!.getBoundingClientRect();
              return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
            };
            const me = mid(document.querySelector(`[data-dot="${n}"]`)!);
            const [near] = [...document.querySelectorAll(`[data-dot]:not([data-dot="${n}"])`)].map(mid).map((q) => ({ x: q.x - me.x, y: q.y - me.y, d: Math.hypot(q.x - me.x, q.y - me.y) })).sort((a, b) => a.d - b.d);
            const far = Math.min(29, near.d / 2 - 2) / near.d;
            return { x: me.x + near.x * far, y: me.y + near.y * far };
          }, start);
          await page.mouse.click(at.x, at.y);
          await expect(board(page)).toHaveAttribute('data-dots-linked', '1');
          await page.locator('[data-dots-clear]').click();
          await expect(board(page)).toHaveAttribute('data-dots-linked', '0');
        }
        if (i + 1 < pictures.length) {
          await finishPicture(page);
          await page.getByRole('button', { name: 'Next', exact: true }).click();
        }
      }
      await page.getByRole('button', { name: 'Go back' }).click();
    }
    expect([...seen].sort()).toEqual(Object.keys(PICTURES).sort());
  });
