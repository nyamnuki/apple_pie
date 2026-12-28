import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion } from './helpers';
import { ko } from '../src/i18n/locales/ko';
import { deviceText, koNumberName } from '../src/services/speech/deviceText';

// 덤 놀이의 안내: 문장마다 녹음이 있으면 녹음으로, 녹음이 없는 것만 기기 음성으로 읽는다.
// 무엇이 들렸는지는 녹음(파일 → 문장)과 기기 음성을 나온 차례대로 이어 붙인 글로 본다
const koClips = JSON.parse(readFileSync(new URL('../src/data/voice/ko.json', import.meta.url), 'utf8')) as Record<string, string>;
const lineOf = new Map(Object.entries(koClips).map(([line, file]) => [file, line]));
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
    const w = window as unknown as { __heard: string[]; __woke?: boolean };
    w.__heard = [];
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
        w.__heard.push(this.src);
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    }
    window.Audio = FakeAudio as unknown as typeof Audio;
    const speak = (u: SpeechSynthesisUtterance) => {
      if (!u.text) {
        w.__woke = navigator.userActivation?.isActive ?? true;
        return;
      }
      w.__heard.push(`tts:${u.text}`);
      queueMicrotask(() => u.onend?.(new Event('end') as SpeechSynthesisEvent));
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak, cancel: () => {}, getVoices: () => langs.map((lang) => ({ lang })) } });
  }, voices);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await goToRegion(page, region);
  // 지도와 마을의 인사가 끝나기를 기다렸다가 지운다: 여기서부터 들린 말만 본다
  let before = -1;
  await expect
    .poll(
      async () => {
        const now = (await log(page)).length;
        const quiet = now > 0 && now === before;
        before = now;
        return quiet;
      },
      { intervals: [400] },
    )
    .toBe(true);
  await page.evaluate(() => (window as unknown as { __heard: string[] }).__heard.splice(0));
}
// 기기 음성은 수와 기호를 말로 풀어 읽는다 (5개 → 다섯 개)
// 수만 있는 문장('7!')은 세는 수의 녹음('일곱')으로 들린다
const said = (text: string) => deviceText(text, 'ko').replace(/(^| )(\d+)[.!](?= |$)/g, (_m, lead: string, n: string) => lead + koNumberName(Number(n)));
const log = (page: Page) => page.evaluate(() => (window as unknown as { __heard: string[] }).__heard);
const heard = async (page: Page) =>
  (await log(page)).map((e) => (e.startsWith('tts:') ? e.slice(4) : said(lineOf.get(e.split('/').at(-1)!) ?? `모르는 녹음 ${e}`))).join(' ');
const times = async (page: Page, text: string) => (await heard(page)).split(text).length - 1;
const reader = (page: Page) => page.getByRole('button', { name: ko.a11y.readAloud });

for (const game of GAMES)
  test(`${game.id}: 스피커를 누르면 보이는 안내를 모두 읽는다`, async ({ page }) => {
    await village(page, game.region, ['en-US', 'ko-KR']);
    const card = page.locator(`[data-${game.id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}-open]`);
    await card.getByRole('button', { name: ko.a11y.hear }).click();
    await expect.poll(() => heard(page)).toBe(said(ko[game.id].title));
    await card.locator('button').first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ko[game.id].title);
    await expect(reader(page)).toBeVisible();
    const shown = said((await page.locator('p[aria-live="polite"]').first().textContent())!.trim());
    // 첫 안내는 무엇을 하는 놀이인지 저절로 들려준다
    await expect.poll(async () => (await heard(page)).endsWith(shown)).toBe(true);
    expect(await times(page, shown)).toBe(1);
    await reader(page).click();
    await expect.poll(async () => (await heard(page)).endsWith(`${shown} ${shown}`)).toBe(true);
  });

test('한국어 기기 음성이 없어도 녹음된 이름과 안내, 이야기 셈의 이야기까지 모두 녹음으로 들린다', async ({ page }) => {
  await village(page, /^바람 언덕/, ['en-US']);
  const card = page.locator('[data-story-open]');
  await card.getByRole('button', { name: ko.a11y.hear }).click();
  await expect.poll(() => heard(page)).toBe(said(ko.story.title));
  await card.locator('button').first().click();
  await page.locator('[data-example-start]').click();
  await expect(page.locator('[data-story-board]')).toBeVisible();
  const story = said((await page.locator('[data-story-text]').textContent())!.trim());
  await expect.poll(() => times(page, story)).toBe(1);
  await expect.poll(() => times(page, said(ko.story.ask))).toBe(1);
  await page.locator('[data-story-board]').getByRole('button', { name: ko.a11y.hear }).click();
  await expect.poll(() => times(page, story)).toBe(2);
  await expect(reader(page)).toBeVisible();
  expect((await log(page)).filter((e) => e.startsWith('tts:'))).toEqual([]);
});

test('힌트를 본 뒤에도 한동안 가만히 있으면 보이는 안내를 한 번만 더 읽는다', async ({ page }) => {
  await page.clock.install();
  await village(page, /^수정 동굴/, ['ko-KR']);
  await page.evaluate(() => localStorage.setItem('mathTown.coins', JSON.stringify({ stage: 0 }))); // 푸는 모습은 건너뛴다
  await page.locator('[data-coins-open] button').first().click();
  await expect(page.locator('[data-coins-board]')).toBeVisible();
  const guide = page.locator('p[aria-live="polite"]').first();
  const shown = async () => said((await guide.textContent())!.trim());
  const first = await shown();
  await expect.poll(() => heard(page)).toBe(first); // 첫 문제는 무엇을 하는지 바로 읽는다
  await page.clock.runFor(21_000);
  await expect.poll(() => heard(page)).toBe(`${first} ${first}`);
  await page.clock.runFor(60_000);
  expect(await times(page, first)).toBe(2);
  // 힌트를 보면 단추는 사라지지만, 바뀐 안내도 기다렸다가 한 번 더 들려준다
  await page.locator('[data-hint-button]').click();
  await expect(page.locator('[data-hint-button]')).toHaveCount(0);
  const next = await shown();
  expect(next).not.toBe(first);
  await expect.poll(() => heard(page)).toBe(`${first} ${first} ${next}`); // 힌트는 누르자마자 읽는다
  await page.clock.runFor(21_000);
  await expect.poll(() => heard(page)).toBe(`${first} ${first} ${next} ${next}`);
  await page.clock.runFor(60_000);
  expect(await times(page, next)).toBe(2);
});

// 글을 못 읽는 아이도 힌트를 쓸 수 있게: 첫 문제에서 묻는 말도, 누른 힌트도 바로 읽어 준다
for (const [id, region] of [
  ['cubes', /^햇살 들판/],
  ['pie', /^무지개 호수/],
  ['ruler', /^바람 언덕/],
  ['train', /^사과 과수원/],
  ['cards', /^햇살 들판/],
  ['sizes', /^달빛 숲/],
  ['solids', /^도토리 마을/],
  ['blocks', /^수정 동굴/],
  ['table', /^도토리 마을/],
  ['graph', /^사과 과수원/],
] as const)
  test(`${id}: 힌트를 누르면 스피커를 누르지 않아도 힌트를 읽어 준다`, async ({ page }) => {
    await village(page, region, ['ko-KR']);
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ stage: 0 })), `mathTown.${id}`); // 푸는 모습은 건너뛴다
    await page.locator(`[data-${id}-open] button`).first().click();
    await expect(page.locator('[data-hint-button]')).toBeVisible();
    const shown = async () => said((await page.locator('p[aria-live="polite"]').first().textContent())!.trim());
    const ask = await shown();
    await expect.poll(() => heard(page)).toBe(ask);
    await page.locator('[data-hint-button]').click();
    await expect(page.locator('[data-hint-button]')).toHaveCount(0);
    const hint = await shown();
    await expect.poll(() => heard(page)).toBe(`${ask} ${hint}`);
  });

test('틀리면 다시 어떻게 하는지, 맞히면 왜 맞았는지까지 이어서 읽어 준다', async ({ page }) => {
  await village(page, /^바람 언덕/, ['ko-KR']);
  await page.evaluate(() => localStorage.setItem('mathTown.ruler', JSON.stringify({ stage: 0 }))); // 푸는 모습은 건너뛴다
  await page.locator('[data-ruler-open] button').first().click();
  const board = page.locator('[data-ruler-board]');
  await expect(board).toBeVisible();
  const { len, picks } = JSON.parse((await board.getAttribute('data-ruler-board'))!) as { len: number; picks: number[] };
  const ends = async (text: string) => (await heard(page)).endsWith(said(text));
  const ask = (await page.locator('p[aria-live="polite"]').first().textContent())!.trim();
  await expect.poll(() => heard(page)).toBe(said(ask));
  await page.locator(`[data-ruler-pick="${picks.find((n) => n !== len)}"]`).click();
  await expect.poll(() => ends(`${ko.math.tryAgain} ${ko.ruler.hint}`)).toBe(true);
  await page.locator(`[data-ruler-pick="${len}"]`).click();
  // 수가 바뀌는 문장도 조각마다 녹음되어 있어 기기 음성이 섞이지 않는다
  await expect.poll(() => ends(`${ko.math.rightPrefix} ${ko.ruler.exact.replaceAll('{n}', String(len))}`)).toBe(true);
  expect((await log(page)).filter((e) => e.startsWith('tts:'))).toEqual([]);
  expect(await times(page, said(ko.ruler.hint))).toBe(1);
});

test('처음 해 볼 때 보는 보기는 안내를 바로 읽고, 한동안 가만히 있으면 한 번 더 읽어 준다', async ({ page }) => {
  await page.clock.install();
  await village(page, /^햇살 들판/, ['ko-KR']);
  await page.locator('[data-frog-open] button').first().click();
  await expect(page.locator('[data-example]')).toBeVisible();
  await expect.poll(() => heard(page)).toBe(said(ko.frog.example));
  await page.clock.runFor(21_000);
  await expect.poll(() => heard(page)).toBe(`${said(ko.frog.example)} ${said(ko.frog.example)}`);
  // 아이폰은 누른 순간에 한 번 시킨 뒤에야 저절로 읽기를 허락한다: 첫 누름에 빈 말로 깨웠는지
  expect(await page.evaluate(() => (window as unknown as { __woke?: boolean }).__woke)).toBe(true);
});

test('이야기 셈은 들어야 풀 수 있어서 이야기를 저절로 읽고, 옆의 스피커로 다시 듣는다', async ({ page }) => {
  await village(page, /^바람 언덕/, ['en-US', 'ko-KR']);
  await page.locator('[data-story-open] button').first().click();
  await page.locator('[data-example-start]').click();
  const story = said((await page.locator('[data-story-text]').textContent())!.trim());
  expect(story).not.toMatch(/\d(?:개|마리|송이)/);
  await expect.poll(() => times(page, story)).toBe(1);
  await page.locator('[data-story-board]').getByRole('button', { name: ko.a11y.hear }).click();
  await expect.poll(() => times(page, story)).toBe(2);
});

// 번호 사과 따기는 화면 글(10이 몇 개, 낱개가 몇 개) 대신 수를 다시 들려주고 막대 그림 보는 법을 읽는다. 기기 음성이 없어도 모두 녹음으로
test('hearNumber: 힌트를 누르거나 틀리면 수를 다시 들려주고 도움말까지 녹음으로 읽는다', async ({ page }) => {
  await village(page, /^사과 과수원/, ['en-US']);
  await page.evaluate(() => localStorage.setItem('mathTown.hearNumber', JSON.stringify({ stage: 0 }))); // 푸는 모습은 건너뛴다
  await page.locator('[data-hear-number-open] button').first().click();
  const board = page.locator('[data-hear-board]');
  await expect(board).toBeVisible();
  const n = Number(await board.getAttribute('data-hear-board'));
  const word = koNumberName(n);
  await expect.poll(() => heard(page)).toBe(word);
  await page.locator('[data-hint-button]').click();
  const help = said(ko.hearNumber.hintSay);
  await expect.poll(() => heard(page)).toBe(`${word} ${word} ${help}`);
  const wrong = (await page.locator('[data-hear-pick]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-hear-pick'))))).find((x) => x !== n)!;
  await page.locator(`[data-hear-pick="${wrong}"]`).click();
  await expect.poll(() => heard(page)).toBe(`${word} ${word} ${help} ${said(ko.math.tryAgain)} ${word} ${help}`);
  expect((await log(page)).filter((e) => e.startsWith('tts:'))).toEqual([]);
});
