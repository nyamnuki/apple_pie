import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';
import { deviceText } from '../src/services/speech/deviceText';

// 안내 문장의 녹음이 아직 없는 덤 놀이: 저절로는 녹음된 말만 나오고, 스피커나 힌트를 누르거나, 푸는 모습을 볼 때나, 묻는 것이 바뀌면 보이는 글을 기기 음성으로 읽는다
const OPEN = ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1', 'tens1', 'numberLine1', 'evenOdd1', 'clock1', 'clock2', 'share1', 'double1'];
const GAMES = [
  { id: 'trace', region: /^도토리 마을/ },
  { id: 'cover', region: /^달빛 숲/ },
  { id: 'coins', region: /^수정 동굴/ },
  { id: 'frog', region: /^햇살 들판/ },
  { id: 'dots', region: /^바람 언덕/ },
  { id: 'setClock', region: /^무지개 호수/ },
  { id: 'graph', region: /^사과 과수원/ },
  { id: 'sizes', region: /^달빛 숲/ },
  { id: 'blocks', region: /^수정 동굴/ },
  { id: 'cubes', region: /^햇살 들판/ },
  { id: 'solids', region: /^도토리 마을/ },
  { id: 'piece', region: /^수정 동굴/ },
  { id: 'cards', region: /^햇살 들판/ },
  { id: 'train', region: /^사과 과수원/ },
  { id: 'ruler', region: /^바람 언덕/ },
  { id: 'pie', region: /^무지개 호수/ },
  { id: 'table', region: /^도토리 마을/ },
  { id: 'butterfly', region: /^달빛 숲/ },
  { id: 'duckWalk', region: /^무지개 호수/ },
] as const;

async function village(page: Page, region: RegExp, voices: string[]) {
  await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await page.context().addInitScript((langs) => {
    localStorage.setItem('mathTown.settings', JSON.stringify({ voice: true, music: false, sound: false, breakMinutes: 0, reduceMotion: true }));
    const w = window as unknown as { __tts: string[]; __woke?: boolean };
    w.__tts = [];
    // 녹음은 늘 잘 나오는 것으로 (받지 못해서 기기 음성으로 넘어가는 일이 섞이지 않게)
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
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    }
    window.Audio = FakeAudio as unknown as typeof Audio;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: SpeechSynthesisUtterance) => (u.text ? w.__tts.push(u.text) : (w.__woke = navigator.userActivation?.isActive ?? true)), cancel: () => {}, getVoices: () => langs.map((lang) => ({ lang })) } });
  }, voices);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, region);
}
// 기기 음성은 수와 기호를 말로 풀어 읽는다 (5개 → 다섯 개)
const said = (text: string) => deviceText(text, 'ko');
const tts = (page: Page) => page.evaluate(() => (window as unknown as { __tts: string[] }).__tts);
const reader = (page: Page) => page.getByRole('button', { name: ko.a11y.readAloud });

for (const game of GAMES)
  test(`${game.id}: 스피커를 누르면 보이는 안내를 모두 읽는다`, async ({ page }) => {
    await village(page, game.region, ['en-US', 'ko-KR']);
    const card = page.locator(`[data-${game.id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}-open]`);
    await card.getByRole('button', { name: ko.a11y.hear }).click();
    expect(await tts(page)).toEqual([said(ko[game.id].title)]);
    await card.locator('button').first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ko[game.id].title);
    await expect(reader(page)).toBeVisible();
    const shown = said((await page.locator('p[aria-live="polite"]').first().textContent())!.trim());
    // 처음 하는 아이의 푸는 모습과, 푸는 모습 없이 시작하는 숫자 따라 그리기의 첫 안내는 무엇을 하는 놀이인지 저절로 들려준다
    const heard = game.id === 'trace' || (await page.locator('[data-example]').count()) ? [shown] : [];
    await expect.poll(async () => (await tts(page)).slice(1)).toEqual(heard);
    await reader(page).click();
    await expect.poll(async () => (await tts(page)).slice(1)).toEqual([...heard, shown]);
  });

test('한국어 기기 음성이 없으면 눌러도 소리 없는 스피커를 두지 않는다', async ({ page }) => {
  await village(page, /^햇살 들판/, ['en-US']);
  const card = page.locator('[data-frog-open]');
  await expect(card.getByRole('button', { name: ko.a11y.hear })).toHaveCount(0);
  await expect(page.locator('[data-ten-open]').getByRole('button', { name: ko.a11y.hear })).toBeVisible(); // 녹음된 이름은 그대로
  await card.locator('button').first().click();
  await expect(page.locator('[data-example]')).toBeVisible();
  await expect(reader(page)).toHaveCount(0);
});

test('힌트를 본 뒤에도 한동안 가만히 있으면 보이는 안내를 한 번만 더 읽는다', async ({ page }) => {
  await page.clock.install();
  await village(page, /^수정 동굴/, ['ko-KR']);
  await page.evaluate(() => localStorage.setItem('mathTown.coins', JSON.stringify({ stage: 0 }))); // 푸는 모습은 건너뛴다
  await page.locator('[data-coins-open] button').first().click();
  await expect(page.locator('[data-coins-board]')).toBeVisible();
  const guide = page.locator('p[aria-live="polite"]').first();
  const shown = async () => (await guide.textContent())!.trim();
  const first = await shown();
  expect(await tts(page)).toEqual([]);
  await page.clock.runFor(21_000);
  expect(await tts(page)).toEqual([said(first)]);
  await page.clock.runFor(60_000);
  expect(await tts(page)).toHaveLength(1);
  // 힌트를 보면 단추는 사라지지만, 바뀐 안내도 기다렸다가 한 번 더 들려준다
  await page.locator('[data-hint-button]').click();
  await expect(page.locator('[data-hint-button]')).toHaveCount(0);
  const next = await shown();
  expect(next).not.toBe(first);
  await expect.poll(async () => (await tts(page)).slice(1)).toEqual([said(next)]); // 힌트는 누르자마자 읽는다
  await page.clock.runFor(21_000);
  expect((await tts(page)).slice(1)).toEqual([said(next), said(next)]);
  await page.clock.runFor(60_000);
  expect(await tts(page)).toHaveLength(3);
});

// 글을 못 읽는 아이도 힌트를 쓸 수 있게: 힌트를 누르면 녹음이 없어도 바로 읽어 준다.
// asks: 문제마다 묻는 것이 바뀌는 놀이는 새로 묻는 말도 저절로 읽는다
for (const [id, region, asks] of [
  ['cubes', /^햇살 들판/, true],
  ['pie', /^무지개 호수/, true],
  ['ruler', /^바람 언덕/, true],
  ['train', /^사과 과수원/, true],
  ['cards', /^햇살 들판/, true],
  ['sizes', /^달빛 숲/, true],
  ['solids', /^도토리 마을/, true],
  ['blocks', /^수정 동굴/, false],
  ['table', /^도토리 마을/, false],
  ['graph', /^사과 과수원/, false],
] as const)
  test(`${id}: 힌트를 누르면 스피커를 누르지 않아도 힌트를 읽어 준다`, async ({ page }) => {
    await village(page, region, ['ko-KR']);
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ stage: 0 })), `mathTown.${id}`); // 푸는 모습은 건너뛴다
    await page.locator(`[data-${id}-open] button`).first().click();
    await expect(page.locator('[data-hint-button]')).toBeVisible();
    const shown = async () => said((await page.locator('p[aria-live="polite"]').first().textContent())!.trim());
    const heard: string[] = asks ? [await shown()] : [];
    await expect.poll(() => tts(page)).toEqual(heard);
    await page.locator('[data-hint-button]').click();
    await expect(page.locator('[data-hint-button]')).toHaveCount(0);
    heard.push(await shown());
    await expect.poll(() => tts(page)).toEqual(heard);
  });

test('틀리면 다시 어떻게 하는지, 맞히면 왜 맞았는지까지 이어서 읽어 준다', async ({ page }) => {
  await village(page, /^바람 언덕/, ['ko-KR']);
  await page.evaluate(() => localStorage.setItem('mathTown.ruler', JSON.stringify({ stage: 0 }))); // 푸는 모습은 건너뛴다
  await page.locator('[data-ruler-open] button').first().click();
  const board = page.locator('[data-ruler-board]');
  await expect(board).toBeVisible();
  const { len, picks } = JSON.parse((await board.getAttribute('data-ruler-board'))!) as { len: number; picks: number[] };
  const last = async () => (await tts(page)).at(-1);
  await expect.poll(() => tts(page)).toHaveLength(1); // 묻는 말
  // '다시 해 봐요'는 녹음, 그다음 말은 기기 음성
  await page.locator(`[data-ruler-pick="${picks.find((n) => n !== len)}"]`).click();
  await expect.poll(last).toBe(said(ko.ruler.hint));
  await page.locator(`[data-ruler-pick="${len}"]`).click();
  await expect.poll(last).toBe(said(ko.ruler.exact.replaceAll('{n}', String(len))));
  expect(await tts(page)).toHaveLength(3);
});

test('처음 해 볼 때 보는 보기는 안내를 바로 읽고, 한동안 가만히 있으면 한 번 더 읽어 준다', async ({ page }) => {
  await page.clock.install();
  await village(page, /^햇살 들판/, ['ko-KR']);
  await page.locator('[data-frog-open] button').first().click();
  await expect(page.locator('[data-example]')).toBeVisible();
  await expect.poll(() => tts(page)).toEqual([said(ko.frog.example)]);
  await page.clock.runFor(21_000);
  expect(await tts(page)).toEqual([said(ko.frog.example), said(ko.frog.example)]);
  // 아이폰은 누른 순간에 한 번 시킨 뒤에야 저절로 읽기를 허락한다: 첫 누름에 빈 말로 깨웠는지
  expect(await page.evaluate(() => (window as unknown as { __woke?: boolean }).__woke)).toBe(true);
});

test('이야기 셈은 들어야 풀 수 있어서 이야기를 저절로 읽고, 옆의 스피커로 다시 듣는다', async ({ page }) => {
  await village(page, /^바람 언덕/, ['en-US', 'ko-KR']);
  await page.locator('[data-story-open] button').first().click();
  await page.locator('[data-example-start]').click();
  const story = said((await page.locator('[data-story-text]').textContent())!.trim());
  expect(story).not.toMatch(/\d(?:개|마리|송이)/);
  await expect.poll(async () => (await tts(page)).filter((s) => s.startsWith(story)).length).toBe(1);
  await page.locator('[data-story-board]').getByRole('button', { name: ko.a11y.hear }).click();
  await expect.poll(async () => (await tts(page)).filter((s) => s.startsWith(story)).length).toBe(2);
});
