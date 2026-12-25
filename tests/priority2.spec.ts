import { readFileSync } from 'node:fs';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { seed, makeSave, startApp, goToRegion, answersFor, waitLastButtonEnabled, collectProblems } from './helpers';
import { friendGuess, friendOutcome } from '../src/features/math/friendGuess';
import { answerOf } from '../src/features/math/answers';
import { basketLessons, chooseBasket } from '../src/features/basket/basket';
import { LESSONS } from '../src/data/math/lessons';
import { en } from '../src/i18n/locales/en';

import type { LessonId } from '../src/types/math';

const enClips = JSON.parse(readFileSync(new URL('../src/data/voice/en.json', import.meta.url), 'utf8')) as Record<string, string>;

// 개선 프롬프트 2순위: 상대 친구가 같이 예상하기, 내가 할 수 있게 된 것 지도, 복습 바구니

// 읽어 주는 말을 모두 센다 (녹음 파일 주소와, 녹음이 없을 때의 기기 음성 글)
async function countSpeech(context: BrowserContext) {
  await context.addInitScript(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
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
        w.__said.push(this.src);
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    }
    window.Audio = FakeAudio as unknown as typeof Audio;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: SpeechSynthesisUtterance) => u.text && w.__said.push(`tts:${u.text}`), cancel: () => {}, getVoices: () => [{ lang: 'en-US' }, { lang: 'ko-KR' }] } });
  });
}
const said = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said);

const FOUR: LessonId[] = ['counting1', 'addition1', 'subtraction1', 'difference1'];
const FOUR_SAVE = makeSave({
  completedLessons: FOUR,
  lessonStats: Object.fromEntries(FOUR.map((id, i) => [id, { plays: 1, firstTry: 1, hints: 0, lastPlayed: `2026-12-1${i}T09:00:00Z` }])),
});

test('상대 친구도 몰래 예상하고, 확인하기에서 나란히 보고 한마디 (글만, 읽지 않음). 보상에서도 한마디', async ({ page, context }) => {
  await countSpeech(context);
  await seed(context, { save: makeSave(), locale: 'en' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  const { apply, lesson } = answersFor('counting1');
  const mine = lesson.predictChoices[0];
  const answer = answerOf(lesson.predict);
  const friend = friendGuess(lesson.predictChoices, answer, 'counting1:0:0');

  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const tap = page.getByRole('button', { name: 'Count this one' });
  while (await tap.count()) await tap.first().click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  // 예상하기: 친구도 하나 골랐다는 표시 (무엇을 골랐는지는 아직 안 보인다)
  await expect(page.locator('[data-friend-thinking]')).toBeVisible();
  await expect(page.locator('[data-friend-guess]')).toHaveCount(0);
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: String(mine), exact: true }).click();
  // 확인하기: 내 예상 옆에 친구 예상. 기다림 없이 바로 보인다
  await expect(page.locator('[data-friend-guess="tanu"]')).toHaveText(`Tanu's guess: ${friend}`);
  await waitLastButtonEnabled(page);
  const react = page.locator('[data-friend-react]');
  await expect(react).toHaveAttribute('data-friend-react', friendOutcome(mine, friend, answer));
  await expect(react).toHaveText(/^Tanu: /);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: apply, exact: true }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.locator('[data-friend-reward="tanu"]')).toContainText('Tanu: ');
  await page.waitForTimeout(500);
  // 친구 말은 소리로 읽지 않는다 (기기 음성도)
  expect((await said(page)).filter((s) => s.includes('Tanu'))).toEqual([]);
});

test('내가 할 수 있게 된 것: 스티커 도감 맨 위, 해 본 것은 불이 켜지고 누르면 읽어 준다', async ({ page, context }) => {
  await countSpeech(context);
  await seed(context, { save: FOUR_SAVE, locale: 'en' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  const map = page.locator('[data-growth]');
  await expect(map.getByRole('heading', { name: en.growth.title })).toBeVisible();
  await expect(map.locator('[data-skill="counting"]')).toHaveAttribute('data-skill-status', 'practicing');
  await expect(map.locator('[data-skill="subtraction"]')).toHaveAttribute('data-skill-status', 'done');
  await expect(map.locator('[data-skill="clock"]')).toHaveAttribute('data-skill-status', 'later');
  const before = (await said(page)).length;
  const line = en.growth.done.replace('{skill}', en.parent.skills.subtraction);
  await map.getByRole('button', { name: line }).click();
  // 녹음이 있으면 녹음 파일로, 없으면 기기 음성으로 읽는다 (2026-12-20 영어 녹음 추가)
  const clip = enClips[line];
  expect(clip).toBeTruthy();
  await expect.poll(async () => (await said(page)).slice(before).some((x) => x.endsWith(`/voice/en/${clip}`))).toBe(true);
  const serious = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
  expect(serious).toEqual([]);
});

test('지도: 마을 대문 옆에 끝낸 놀이 수(별), 대회 메달을 받은 마을에는 메달', async ({ page, context }) => {
  const save = makeSave({ completedLessons: ['counting1', 'comparing1'] });
  await seed(context, { save: { ...save, game: { ...save.game, festivalMedals: ['acornVillage'] } }, locale: 'en' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  const total = LESSONS.filter((l) => l.region === 'acornVillage').length;
  await expect(page.locator('[data-stars="acornVillage"]')).toHaveText(`2/${total}`);
  await expect(page.locator('[data-medal-for="acornVillage"]')).toBeVisible();
  await expect(page.locator('[data-stars="moonlightForest"]')).toHaveCount(0); // 아직 안 한 마을은 별 없음
  await expect(page.locator('[data-world]').getByRole('button', { name: /^Acorn Village/ })).toHaveAccessibleName(/Medal/i);
});

test('복습 바구니: 내 방에서 열고, 끝낸 놀이를 섞어 풀면 바구니가 찬다 (진행 기록은 그대로)', async ({ page, context }) => {
  await seed(context, { save: FOUR_SAVE, locale: 'en' });
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('[data-basket-open]')).toHaveCount(0); // 지도에는 없다 (2026-12-18 내 방으로 옮김)
  await page.locator('header button').first().click(); // 지도 → 내 방
  // 저장한 때(savedAt)는 앱을 다시 열 때 바뀌므로 빼고 견준다
  const saved = () => page.evaluate(() => JSON.stringify({ ...JSON.parse(localStorage.getItem('mathTown.save')!), savedAt: null }));
  const saveBefore = await saved();
  // 두 작은 단추는 저마다 제 색 (들어가면 보이는 길 표시 방울 색)
  const bg = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await bg('[data-daily]')).not.toBe(await bg('[data-basket-open]'));
  await page.locator('[data-basket-open]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.basket.title);
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>basket');
  const now = new Date();
  const stats = FOUR_SAVE.game.lessonStats as Parameters<typeof chooseBasket>[1];
  const lessons = basketLessons(chooseBasket(FOUR, stats, now), now);
  expect(lessons.length).toBe(4);
  for (let i = 0; i < lessons.length; i++) {
    await expect(page.locator(`[data-basket-progress="${i + 1}"]`)).toBeVisible();
    await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: String(answerOf(lessons[i].apply)), exact: true }).click();
    await page.getByRole('button', { name: i + 1 === lessons.length ? 'Finish' : 'Next' }).click();
    if (i !== 1) continue;
    // 두 문제를 풀고 나갔다 와도 셋째 문제부터 (앱을 다시 열어도)
    await expect(page.locator('[data-basket-progress="3"]')).toBeVisible();
    await page.getByRole('button', { name: 'Go back' }).click();
    await page.reload();
    await startApp(page);
    await page.locator('[data-basket-open]').click();
    await expect(page.locator('[data-basket-fruits="2"]')).toBeVisible();
  }
  await expect(page.getByText(en.basket.done)).toBeVisible();
  await expect(page.locator('[data-basket-fruits="4"]')).toBeVisible();
  const serious = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
  expect(serious).toEqual([]);
  await page.getByRole('button', { name: 'Finish' }).click();
  // 바구니에 섞인 4개 놀이가 오늘 한 놀이로 적혀 마무리 장면이 먼저 나온다. 더 하기 → 내 방
  await expect(page.locator('[data-wrap-games="4"]')).toBeVisible();
  await page.locator('[data-wrap-more]').click();
  // 오늘 바구니를 채웠으면 그 자리에 덤 놀이 하나
  await expect(page.locator('[data-basket-open]')).toHaveCount(0);
  await expect(page.locator('[data-room-bonus]')).toBeVisible();
  expect(await saved()).toBe(saveBefore);
  expect(problems).toEqual([]);
});

test('모두 해 본 아이: 오늘의 놀이는 복습 바구니 (한 번 눌러 첫 문제)', async ({ page, context }) => {
  const all = LESSONS.map((l) => l.id);
  await seed(context, {
    save: makeSave({ completedLessons: all, lessonStats: Object.fromEntries(all.map((id) => [id, { plays: 1, firstTry: 1, hints: 0, lastPlayed: '2026-12-01T09:00:00Z' }])) }),
    locale: 'en',
  });
  await page.goto('/');
  const today = page.locator('[data-today-basket]');
  await expect(today).toHaveAttribute('data-today-kind', 'review');
  await expect(today.locator('[data-today-region]')).toHaveCount(0); // 바구니는 여러 마을이 섞여서 마을 딱지 없음
  await today.getByRole('button', { name: `Today's game: ${en.basket.title}` }).click();
  await expect(page.locator('[data-basket-progress="1"]')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Answer choices' })).toBeVisible();
});

test('바구니 날: 큰 지도에는 마을 화살표가 없고, 내 방에는 오늘의 놀이 단추 하나로 바구니', async ({ page, context }) => {
  const all = LESSONS.map((l) => l.id);
  await seed(context, {
    save: makeSave({ completedLessons: all, lessonStats: Object.fromEntries(all.map((id) => [id, { plays: 1, firstTry: 1, hints: 0, lastPlayed: '2026-12-01T09:00:00Z' }])) }),
    locale: 'en',
  });
  await page.goto('/');
  await startApp(page);
  await expect(page.locator('[data-today-basket]')).toBeVisible();
  await expect(page.locator('[data-basket-open]')).toHaveCount(0); // 같은 바구니를 두 번 보이지 않는다
  // 빈 자리에는 덤 놀이 하나: 한 번 눌러 바로 시작하고, ← 는 그 마을의 놀이 목록으로
  const extra = page.locator('[data-room-bonus]');
  await expect(extra).toHaveAccessibleName(new RegExp(`^${en.quick.extra}: `));
  await extra.click();
  await expect(page.locator('[data-room-extras]')).toHaveCount(0);
  await page.getByRole('button', { name: en.quick.back, exact: true }).or(page.getByRole('button', { name: en.a11y.goBack, exact: true })).first().click();
  await expect(page.locator('[data-quick-open], [data-star-open], [data-balance-open], [data-ten-open], [data-board-open], [data-pond-open], [data-fill-open]')).toBeVisible();
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('[data-goal-bubble]')).toHaveCount(0);
  await expect(page.locator('[data-goal]')).toHaveCount(0);
});
