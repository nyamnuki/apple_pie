import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, startApp, collectProblems } from './helpers';
import { en } from '../src/i18n/locales/en';

// 개선 프롬프트 1순위: 오늘의 놀이(한 번에 시작), 다음에 갈 곳 표시, 하루 한 번 안내 읽기, 큰 버튼

// 도토리 마을 2개를 끝낸 아이: 달빛 숲이 열렸지만 오늘의 놀이는 도토리 마을의 '더하기'
const RETURNING = makeSave({
  completedLessons: ['counting1', 'comparing1'],
  lessonStats: {
    counting1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: '2026-12-15T09:00:00Z' },
    comparing1: { plays: 1, firstTry: 1, hints: 0, lastPlayed: '2026-12-16T09:00:00Z' },
  },
});

async function toWorld(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
}

test('다시 온 아이: 타이틀에서 한 번 눌러 첫 문제 (2번 안에)', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'en' });
  const problems = collectProblems(page);
  await page.goto('/');
  const today = page.locator('[data-today="addition1"]');
  await expect(today).toHaveAttribute('data-today-kind', 'new');
  await today.getByRole('button', { name: `Today's game: ${en.lessons.addition1.title}` }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.lessons.addition1.title);
  expect(problems).toEqual([]);
});

test('오늘의 놀이로 들어간 놀이: 길 표시로 지금 있는 곳을 보여 주고, ← 는 한 칸씩 마을 → 지도 → 내 방 → 처음 화면', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'en' });
  await page.goto('/');
  const today = page.locator('[data-today="addition1"]');
  const open = () => today.getByRole('button', { name: `Today's game: ${en.lessons.addition1.title}` }).click();
  const heading = page.getByRole('heading', { level: 1 });
  const trail = page.locator('[data-trail]:visible');
  const back = () => page.getByRole('button', { name: 'Go back' }).click();
  // 처음 화면에는 길 표시가 없다 (여기가 시작)
  await expect(trail).toHaveCount(0);
  // 오늘의 놀이 버튼에 어느 마을 놀이인지 작은 마을 딱지 (눌렀을 때 그 마을 안으로 간다는 걸 미리)
  await expect(today.locator('[data-today-region="acornVillage"]')).toHaveText(en.regions.acornVillage);
  await expect(today.getByRole('button', { name: `Today's game: ${en.lessons.addition1.title}, in ${en.regions.acornVillage}` })).toBeVisible();
  // 처음 화면 → 오늘의 놀이: 길 표시에 처음 화면 → 내 방 → 지도 → 도토리 마을 → 놀이, 지금 있는 곳은 놀이
  await open();
  await expect(heading).toHaveText(en.lessons.addition1.title);
  await expect(trail).toHaveAttribute('data-trail', 'title>room>map>village>lesson');
  await expect(trail.locator('li')).toHaveCount(5);
  // 놀이 단계 잎 6개: 단계마다 다른 색, 지금 단계(첫 단계)는 크게
  const leafColors = await page.locator('[data-stage-leaf] path:first-child').evaluateAll((els) => els.map((el) => getComputedStyle(el).fill));
  expect(leafColors).toHaveLength(6);
  expect(new Set(leafColors).size).toBe(6);
  await expect(page.locator('[data-leaf-state="now"]')).toHaveCount(1);
  await expect(trail.locator('li').first()).toHaveAttribute('aria-label', en.trail.start);
  await expect(trail.locator('li').nth(3)).toHaveAttribute('aria-label', en.regions.acornVillage);
  await expect(trail.locator('li[aria-current="location"]')).toHaveAttribute('aria-label', en.lessons.addition1.title);
  // ← 한 칸: 도토리 마을 놀이 목록
  await back();
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible({ timeout: 15_000 });
  await expect(trail).toHaveAttribute('data-trail', 'title>room>map>village');
  // ← 한 칸: 큰 지도
  await back();
  await expect(page.locator('[data-world]')).toBeVisible();
  await expect(trail).toHaveAttribute('data-trail', 'title>room>map');
  // ← 한 칸: 내 방
  await back();
  await expect(page.getByRole('button', { name: /^(Play|놀이하기)$/ })).toBeVisible();
  await expect(trail).toHaveAttribute('data-trail', 'title>room');
  // ← 한 칸: 처음 화면
  await back();
  await expect(today).toBeVisible();
  await expect(trail).toHaveCount(0);
  // 내 방 → 오늘의 놀이 → 휴대폰 뒤로 가기 : 같은 길로 한 칸 (도토리 마을 놀이 목록)
  await page.locator('main button:has(svg[data-icon="play"])').click(); // 시작하기 → 내 방
  await expect(page.getByRole('button', { name: /^(Play|놀이하기)$/ })).toBeVisible();
  await open();
  await expect(heading).toHaveText(en.lessons.addition1.title);
  await page.goBack();
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible({ timeout: 15_000 });
});

test('길 표시: 낮은 가로 화면에서는 머리말 줄 안에 작게, 방 메뉴는 갈 곳마다 다른 색', async ({ browser }) => {
  for (const vp of [{ width: 360, height: 740 }, { width: 844, height: 390 }]) {
    const context = await browser.newContext({ viewport: vp });
    await seed(context, { save: RETURNING, locale: 'ko' });
    const page = await context.newPage();
    await page.goto('/');
    await startApp(page);
    const trail = page.locator('[data-trail]:visible');
    await expect(trail).toHaveCount(1);
    await expect(trail).toHaveAttribute('data-trail', 'title>room');
    // 낮은 가로 화면: 길 표시가 머리말(header) 안에. 세로 화면: 머리말 아래 따로 한 줄
    expect(await trail.evaluate((el) => Boolean(el.closest('header')))).toBe(vp.height < 500);
    // 방 메뉴 버튼 6개의 바탕색이 모두 다르다
    const colors = await page.locator('nav button').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
    expect(colors).toHaveLength(6);
    expect(new Set(colors).size).toBe(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await context.close();
  }
});

test('다음에 갈 곳: 지도에서 그 마을 대문에 화살표, 루루 위에 말풍선, 마을 목록에 여기부터', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'en' });
  await toWorld(page);
  // 루루가 도토리 마을 대문 앞이면 화살표는 숨고, 다른 곳으로 가면 보인다
  await page.getByRole('button', { name: /^Moonlight Forest/ }).click();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-start-here]')).toHaveCount(0); // 오늘의 놀이는 이 마을 놀이가 아니다
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('[data-goal="acornVillage"]')).toBeVisible();
  // 화살표는 그림이라 읽지 않으므로, 마을 단추 이름에 '다음에 갈 곳'
  await expect(page.getByRole('button', { name: /^Acorn Village/ })).toHaveAccessibleName(/, next place to go$/);
  await expect(page.getByRole('button', { name: /^Moonlight Forest/ })).not.toHaveAccessibleName(/next place to go/);
  await page.getByRole('button', { name: /^Acorn Village/ }).click();
  await expect(page.locator('[data-hall="acornVillage"]')).toBeVisible({ timeout: 15_000 });
  // 마을 간판: 놀이 수만큼 동그라미 (RETURNING 은 도토리 마을에서 2개 해 봤다)
  const hallProgress = page.locator('[data-hall-progress]');
  await expect(hallProgress.locator('span')).toHaveCount(5);
  await expect(hallProgress).toHaveAttribute('aria-label', 'Played 2 of 5 games here');
  await expect(hallProgress).toHaveAttribute('data-hall-progress', '2/5');
  // 마을 목록: 놀이 5개의 그림 칸 색이 모두 다르다 (같은 색만 줄줄이 있지 않게)
  const tiles = await page.locator('[data-tile]').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
  expect(tiles).toHaveLength(5);
  expect(new Set(tiles).size).toBe(5);
  const card = page.locator('li[data-start-here]');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(en.today.startHere);
  await expect(card).toContainText(en.lessons.addition1.title);
});

test('움직임 줄이기: 화살표는 움직이지 않고 그대로 보인다', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'en' });
  await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ reduceMotion: true })));
  await toWorld(page);
  await page.getByRole('button', { name: /^Moonlight Forest/ }).click();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Go back' }).click();
  const arrow = page.locator('[data-goal="acornVillage"]');
  await expect(arrow).toBeVisible();
  expect(await arrow.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});

test('방 메뉴와 오늘의 놀이 버튼은 64px 이상, 두 언어 · 좁은 화면 · 큰 글씨', async ({ browser }) => {
  for (const locale of ['en', 'ko'] as const) {
    for (const vp of [{ width: 320, height: 640 }, { width: 844, height: 390 }]) {
      const context = await browser.newContext({ viewport: vp });
      await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ textSize: 'xlarge' })));
      await seed(context, { save: RETURNING, locale });
      const page = await context.newPage();
      await page.goto('/');
      await startApp(page);
      const sizes = await page.locator('nav button, [data-today] > button:first-child').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { name: (el.getAttribute('aria-label') || (el as HTMLElement).innerText).trim().slice(0, 20), h: Math.round(r.height), clipped: el.scrollWidth > el.clientWidth + 1 };
        }),
      );
      expect(sizes.length, `${locale} ${vp.width}`).toBe(7);
      for (const s of sizes) {
        expect(s.h, `${locale} ${vp.width}x${vp.height} ${s.name}`).toBeGreaterThanOrEqual(63.5);
        expect(s.clipped, `${locale} ${vp.width}x${vp.height} ${s.name}`).toBe(false);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await context.close();
    }
  }
});

test('오늘의 놀이가 있는 타이틀·방·마을 목록: 접근성 검사 (심각 0)', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'ko' });
  await page.goto('/');
  const serious = async () => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
  expect(await serious()).toEqual([]);
  await startApp(page);
  expect(await serious()).toEqual([]);
});

test('화면 안내는 하루에 한 번만 저절로: 같은 날 방에 다시 오면 조용히', async ({ page, context }) => {
  await context.addInitScript(() => {
    const w = window as unknown as { __clips: string[] };
    w.__clips = [];
    class FakeAudio {
      src: string;
      playbackRate = 1;
      preservesPitch = true;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(src?: string) {
        this.src = src ?? '';
      }
      play() {
        w.__clips.push(this.src);
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    }
    window.Audio = FakeAudio as unknown as typeof Audio;
    // 녹음이 없는 말은 기기 음성으로: 그것도 같이 센다
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: SpeechSynthesisUtterance) => u.text && w.__clips.push(`tts:${u.text}`), cancel: () => {}, getVoices: () => [{ lang: 'en-US' }] } });
  });
  await seed(context, { save: RETURNING, locale: 'en' });
  const clips = () => page.evaluate(() => (window as unknown as { __clips: string[] }).__clips.length);
  await page.goto('/');
  await startApp(page);
  await expect.poll(clips).toBeGreaterThan(0); // 처음 들어온 방: 안내를 읽는다
  await page.getByRole('button', { name: /^Play$/ }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click(); // 지도 → 방
  await expect(page.locator('nav:has(button)')).toBeVisible();
  const before = await clips();
  await page.waitForTimeout(600);
  expect(await clips()).toBe(before); // 같은 날 다시 온 방: 조용히 (스피커 버튼은 그대로)
  await page.getByRole('button', { name: 'Read it aloud' }).first().click();
  await expect.poll(clips).toBe(before + 1);
});

test('오늘 목표 알맹이: 오늘 끝낸 놀이만큼 채워지고 3개면 다 참, 이름에도 몇 개 했는지', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'en' });
  // 오늘 놀이 하나와 덤 놀이 하나를 이미 끝낸 기록 (따로 된 칸: mathTown.dayLog)
  await context.addInitScript(() => {
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!localStorage.getItem('test.dayLogSet')) {
      localStorage.setItem('mathTown.dayLog', JSON.stringify({ date: key, lessons: ['counting1'], bonus: ['pie'], stickers: [], shownAt: 1, restAt: null }));
      localStorage.setItem('test.dayLogSet', '1');
    }
  });
  await page.goto('/');
  const today = page.locator('[data-today="addition1"]');
  await expect(today.locator('[data-today-goal]')).toHaveAttribute('data-today-goal', '2');
  await expect(today.locator('[data-goal-dot="done"]')).toHaveCount(2);
  await expect(today.locator('[data-goal-dot="todo"]')).toHaveCount(1);
  await expect(today.getByRole('button', { name: `Today's game: ${en.lessons.addition1.title}, in ${en.regions.acornVillage}. Done today: 2 of 3` })).toBeVisible();

  // 하나 더 끝낸 날: 3개 다 참 (기록이 넘쳐도 3개까지만)
  await page.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('mathTown.dayLog')!);
    v.lessons.push('counting1', 'comparing1');
    localStorage.setItem('mathTown.dayLog', JSON.stringify(v));
  });
  await page.reload();
  await expect(today.locator('[data-goal-dot="done"]')).toHaveCount(3);
  await expect(today.locator('[data-goal-dot="todo"]')).toHaveCount(0);
});

test('오늘 목표 알맹이: 오늘 아무것도 안 했으면 모두 빈 칸 (어제 기록은 세지 않음)', async ({ page, context }) => {
  await seed(context, { save: RETURNING, locale: 'ko' });
  await context.addInitScript(() => localStorage.setItem('mathTown.dayLog', JSON.stringify({ date: '2020-01-01', lessons: ['counting1'], stickers: [], shownAt: 0, restAt: null })));
  await page.goto('/');
  const today = page.locator('[data-today="addition1"]');
  await expect(today.locator('[data-goal-dot="todo"]')).toHaveCount(3);
  await expect(today.getByRole('button', { name: /오늘 3개 가운데 0개 했어요$/ })).toBeVisible();
});
