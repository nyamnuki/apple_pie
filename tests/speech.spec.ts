import { readFileSync } from 'node:fs';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { startApp, seed, makeSave, goToRegion, listBackToMap } from './helpers';

// 한국어·영어 모두 녹음된 mp3 (src/data/voice/ko.json, en.json). 녹음이 없는 문장만 기기 음성.
const koClips = JSON.parse(readFileSync(new URL('../src/data/voice/ko.json', import.meta.url), 'utf8')) as Record<string, string>;
const enClips = JSON.parse(readFileSync(new URL('../src/data/voice/en.json', import.meta.url), 'utf8')) as Record<string, string>;
const koFile = (text: string) => {
  const file = koClips[text];
  if (!file) throw new Error(`녹음 목록에 없음: ${text}`);
  return file;
};
// 영어는 짧은 말 끝에 '.' 을 붙여 녹음했다 (Acorn → Acorn.)
const enFile = (text: string) => {
  const file = enClips[text] ?? enClips[`${text}.`];
  if (!file) throw new Error(`영어 녹음 목록에 없음: ${text}`);
  return file;
};

// 말풍선 읽어 주기: 브라우저 음성을 흉내 내어 무엇을 어떤 언어로 읽었는지 기록한다
async function mockSpeech(context: BrowserContext) {
  await context.addInitScript(() => {
    const w = window as unknown as { __spoken: { text: string; lang: string }[] };
    w.__spoken = [];
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: (u: SpeechSynthesisUtterance) => {
          if (!u.text) return; // 첫 누름에 기기 음성을 깨우는 빈 말
          w.__spoken.push({ text: u.text, lang: u.lang });
          (window as unknown as { __rates: number[] }).__rates = [...((window as unknown as { __rates?: number[] }).__rates ?? []), u.rate];
        },
        cancel: () => {},
        getVoices: () => [{ lang: 'en-US' }, { lang: 'ko-KR' }],
      },
    });
  });
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: { text: string; lang: string }[] }).__spoken);

// 녹음 재생을 흉내 내어 어떤 파일을 어떤 빠르기로 틀었는지 기록한다
async function mockClips(context: BrowserContext) {
  await context.addInitScript(() => {
    const w = window as unknown as { __clips: { src: string; rate: number }[] };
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
        w.__clips.push({ src: this.src, rate: this.playbackRate });
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    }
    window.Audio = FakeAudio as unknown as typeof Audio;
  });
}
const clips = (page: Page) => page.evaluate(() => (window as unknown as { __clips: { src: string; rate: number }[] }).__clips);

async function openLesson(page: Page) {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^Play$|^놀이하기$/ }).click();
  await page.getByRole('button', { name: /^Acorn Village|^도토리 마을/ }).click();
  await page.getByRole('button', { name: /Counting Apples|사과 세기/ }).click();
}

test('말이 바뀌면 자동으로 읽어 주고, 스피커 버튼으로 다시 읽는다 (영어 녹음)', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  await seed(context, { save: makeSave() });
  await openLesson(page);
  await expect.poll(async () => (await clips(page)).map((c) => c.src)).toContainEqual(expect.stringContaining(enFile("Look at the apples. Let's count them together!")));
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(enFile('Tap each apple to count it. Say the number out loud!'));
  const before = (await clips(page)).length;
  await page.getByRole('button', { name: 'Read it aloud' }).click();
  await expect.poll(async () => (await clips(page)).length).toBe(before + 1);
  expect(await spoken(page)).toEqual([]);
});

test('설정에서 읽어 주기를 끄면 자동으로 읽지 않고, 스피커 버튼만 녹음을 튼다 (한국어)', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  await seed(context, { save: makeSave(), locale: 'ko' });
  await page.goto('/');
  await page.getByRole('button', { name: '설정 열기' }).click();
  await page.getByRole('switch', { name: /읽어 주기/ }).click();
  await expect(page.getByText('스피커를 누를 때만 읽어 줘요')).toBeVisible();
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.settings')))!)).toMatchObject({ voice: false });
  await page.getByRole('button', { name: '뒤로 가기' }).click();
  await openLesson(page);
  await page.waitForTimeout(400);
  expect(await spoken(page)).toEqual([]);
  expect(await clips(page)).toEqual([]);
  await page.getByRole('button', { name: '소리 내어 읽기' }).click();
  const file = koFile('사과를 살펴봐요. 같이 세어 볼까요?');
  await expect.poll(async () => (await clips(page)).map((c) => c.src)).toEqual([expect.stringContaining(file)]);
});

test('기기 음성이 없어도 녹음이 있으면 스피커 버튼으로 녹음을 튼다', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined });
  });
  await mockClips(context);
  await seed(context, { save: makeSave() });
  await openLesson(page);
  await expect(page.getByText('Look at the apples', { exact: false })).toBeVisible();
  const before = (await clips(page)).length;
  await page.getByRole('button', { name: 'Read it aloud' }).click();
  await expect.poll(async () => (await clips(page)).length).toBe(before + 1);
});

test('녹음 파일을 받지 못하면 (인터넷이 끊겼을 때) 기기 음성으로 읽는다', async ({ page, context }) => {
  await mockSpeech(context);
  await page.route('**/voice/**', (route) => route.abort());
  await seed(context, { locale: 'ko', save: makeSave() });
  await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false })));
  await openLesson(page);
  await page.getByRole('button', { name: '소리 내어 읽기' }).click();
  await expect.poll(() => spoken(page)).toEqual([{ text: '사과를 살펴봐요. 같이 세어 볼까요?', lang: 'ko-KR' }]);
});

test('답을 누르기 전에 맞았을 때와 다시 해 볼 때 할 말의 녹음을 미리 받아 둔다', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context); // 소리를 트는 것은 흉내 내므로, 받아 온 파일은 모두 미리 받기다
  const asked: string[] = [];
  page.on('request', (r) => r.url().includes('/voice/ko/') && asked.push(r.url().split('/').at(-1)!));
  await seed(context, { locale: 'ko', save: makeSave({ completedLessons: ['counting1', 'comparing1', 'patterns1', 'shapes1', 'skipCount1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  await page.getByRole('button', { name: /^수정 동굴/ }).click();
  await page.locator('[data-balance-open] button').first().click();
  await expect(page.locator('[data-balance-choice]').first()).toBeVisible();
  for (const line of ['맞아요!', '양쪽이 똑같아요!', '왼쪽이 더 무거워요. 더 큰 수를 골라 봐요.', '같이 찾았어요!']) await expect.poll(() => asked).toContain(koFile(line));
  expect(new Set(asked).size).toBe(asked.length); // 같은 파일을 두 번 받지 않는다
});

test('진짜 재생기로도 하나만 만들어 문장을 끝까지 읽고, 다음 말도 같은 재생기로 읽는다', async ({ page, context }) => {
  await context.addInitScript(() => {
    const w = window as unknown as { __players: number; __ended: string[] };
    w.__players = 0;
    w.__ended = [];
    const Real = window.Audio;
    window.Audio = function () {
      const a = new Real();
      w.__players += 1;
      a.addEventListener('ended', () => w.__ended.push(a.currentSrc));
      return a;
    } as unknown as typeof Audio;
  });
  await seed(context, { save: makeSave() });
  await openLesson(page);
  const ended = () => page.evaluate(() => (window as unknown as { __ended: string[] }).__ended);
  const intro = enFile("Look at the apples. Let's count them together!");
  await expect.poll(async () => (await ended()).filter((x) => x.endsWith(intro)).length, { timeout: 20_000 }).toBe(1);
  await page.getByRole('button', { name: 'Read it aloud' }).click();
  await expect.poll(async () => (await ended()).filter((x) => x.endsWith(intro)).length, { timeout: 20_000 }).toBe(2);
  expect(await page.evaluate(() => (window as unknown as { __players: number }).__players)).toBe(1);
});

test('화면을 끄거나 다른 앱으로 가면 읽던 말이 멈춘다', async ({ page, context }) => {
  await context.addInitScript(() => {
    const w = window as unknown as { __voice?: HTMLAudioElement };
    const Real = window.Audio;
    window.Audio = function () {
      return (w.__voice = new Real());
    } as unknown as typeof Audio;
  });
  await seed(context, { save: makeSave() });
  await openLesson(page);
  const paused = () => page.evaluate(() => (window as unknown as { __voice?: HTMLAudioElement }).__voice?.paused);
  await page.getByRole('button', { name: 'Read it aloud' }).click();
  await expect.poll(paused).toBe(false);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await paused()).toBe(true);
});

test('스티커 크게 보기: 이름을 읽어 주고, 화살표로 넘기고, Esc 로 닫으면 그 스티커로 돌아간다', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  const save = makeSave();
  await seed(context, { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn', 'moon'] } } });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Sticker Book' }).click();
  await page.getByRole('button', { name: 'Look closely: Acorn' }).click();

  const dialog = page.getByRole('dialog', { name: 'Acorn' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('From Acorn Village')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(enFile('Acorn'));

  await dialog.getByRole('button', { name: 'Next sticker' }).click();
  await expect(page.getByRole('dialog', { name: 'Moon' })).toBeVisible();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(enFile('Moon'));
  await page.keyboard.press('ArrowRight'); // 끝에서 처음으로
  await expect(page.getByRole('dialog', { name: 'Apple' })).toBeVisible();
  const before = (await clips(page)).length;
  await page.getByRole('button', { name: 'Hear the name' }).click();
  await expect.poll(async () => (await clips(page)).length).toBe(before + 1);
  expect((await clips(page)).at(-1)?.src).toContain(enFile('Apple'));

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Look closely: Apple' })).toBeFocused();
});

test('세기 놀이: 물건을 누를 때마다 센 수 녹음을 튼다 (한국어는 하나·둘·셋)', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  await seed(context, { save: makeSave(), locale: 'ko' });
  await openLesson(page);
  await page.getByRole('button', { name: '다음' }).click();
  await expect(page.getByText('하나씩 눌러 세어 봐요')).toBeVisible();
  const items = page.getByRole('button', { name: '이것 세기' });
  await items.first().click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(koFile('하나'));
  await items.nth(1).click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(koFile('둘'));
  expect(await spoken(page)).toEqual([]);
});

test('이름 듣기: 놀이 고르기 카드와 공방 가구 이름을 소리로', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await page.getByRole('listitem').filter({ hasText: 'Which Has More?' }).getByRole('button', { name: 'Hear the name' }).click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(enFile('Which Has More?'));
  await listBackToMap(page);
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('tab', { name: 'Shelves', exact: true }).click();
  await page.getByRole('listitem').filter({ hasText: 'Forest Bookshelf' }).getByRole('button', { name: 'Hear the name' }).click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(enFile('Forest Bookshelf'));
});

test('방 친구를 누르면 이름 녹음을 틀어 준다', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  const save = makeSave();
  await seed(context, { save: { ...save, game: { ...save.game, stickers: ['apple', 'acorn', 'flower'] } }, locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /아기 오리 두두/ }).click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(koFile('아기 오리 두두, 안녕!'));
  expect(await spoken(page)).toEqual([]);
});

test('읽어 주는 빠르기는 설정에 없고, 천천히로 저장된 폰도 다른 설정은 그대로 둔 채 보통 빠르기로 읽는다', async ({ page, context }) => {
  await mockSpeech(context);
  await mockClips(context);
  await seed(context, { save: makeSave() });
  await context.addInitScript(() => {
    if (sessionStorage.getItem('__oldSettings')) return;
    sessionStorage.setItem('__oldSettings', '1');
    localStorage.setItem('mathTown.settings', JSON.stringify({ sound: true, music: false, voice: true, slowVoice: true, leftHand: true }));
  });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.settings')!));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.getByRole('switch', { name: /music/i })).toBeVisible();
  await expect(page.getByRole('switch', { name: /Reading speed/ })).toHaveCount(0);
  // 설정 하나를 바꾸면 없앤 칸은 저장에서 사라지고 나머지는 남는다
  await page.getByRole('switch', { name: /music/i }).click();
  await expect.poll(async () => (await saved()).music).toBe(true);
  expect(await saved()).toMatchObject({ sound: true, voice: true, leftHand: true });
  expect(await saved()).not.toHaveProperty('slowVoice');
  await openLesson(page);
  await expect.poll(async () => (await clips(page)).length).toBeGreaterThan(0);
  expect((await clips(page)).every((c) => c.rate === 1)).toBe(true);
});

test('내 방 작은 단추 세 개(오늘의 문제·마음껏 풀기·골고루 바구니): 한 줄에 셋, 키 큰 화면은 단추 안에 이름 듣기', async ({ page, context }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await mockSpeech(context);
  await mockClips(context);
  const four = ['counting1', 'addition1', 'subtraction1', 'difference1'];
  await seed(context, {
    save: makeSave({ completedLessons: four, lessonStats: Object.fromEntries(four.map((id, i) => [id, { plays: 1, firstTry: 1, hints: 0, lastPlayed: `2026-12-1${i}T09:00:00Z` }])) }),
    locale: 'ko',
  });
  await page.goto('/');
  await startApp(page);
  const extras = page.locator('[data-room-extras]');
  await expect(extras.locator('[data-daily]')).toBeVisible();
  await expect(extras.locator('[data-basket-open]')).toBeVisible();
  // 키 큰 세로 화면: 한 줄에 나란히, 저마다 안에 이름 듣기
  const dailyBox = (await extras.locator('[data-daily]').boundingBox())!;
  const basketBox = (await extras.locator('[data-basket-open]').boundingBox())!;
  expect(Math.abs(basketBox.y - dailyBox.y)).toBeLessThan(2);
  expect(basketBox.x).toBeGreaterThan(dailyBox.x + dailyBox.width);
  const hear = extras.getByRole('button', { name: '이름 듣기' });
  await expect(hear).toHaveCount(3);
  await hear.last().click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(koFile('골고루 바구니'));
  await hear.first().click();
  await expect.poll(async () => (await clips(page)).at(-1)?.src ?? '').toContain(koFile('오늘의 문제'));
  // 낮은 화면: 한 줄에 셋, 이름 듣기 없음 (자리 아끼기)
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(extras.getByRole('button', { name: '이름 듣기' })).toHaveCount(0);
  const d2 = (await extras.locator('[data-daily]').boundingBox())!;
  const b2 = (await extras.locator('[data-basket-open]').boundingBox())!;
  expect(Math.abs(d2.y - b2.y)).toBeLessThan(2);
  const p2 = (await extras.locator('[data-practice-open]').boundingBox())!;
  expect(Math.abs(d2.y - p2.y)).toBeLessThan(2);
});

// 네이선의 아이폰: 390×844 에서 위 상태 막대를 뺀 797 (홈 화면에 추가한 앱). 여기서 작은 단추가 한 줄씩이라 길고, 아래 메뉴가 화면 밖으로 밀렸다
const EXTRA_TWO = ['counting1', 'comparing1'];
const EXTRA_THREE = ['counting1', 'addition1', 'subtraction1', 'difference1'];
for (const locale of ['ko', 'en'] as const)
  for (const done of [EXTRA_TWO, EXTRA_THREE])
    for (const textSize of ['normal', 'large', 'xlarge'] as const)
      test(`홈 화면 앱 크기의 내 방: 작은 단추 ${done === EXTRA_TWO ? '둘' : '셋'}이 나란하고 이름 듣기가 글을 가리지 않는다 (${locale}, 글씨 ${textSize})`, async ({ page, context }) => {
        await mockSpeech(context);
        await mockClips(context);
        await context.addInitScript((size) => localStorage.setItem('mathTown.settings', JSON.stringify({ sound: false, music: false, voice: true, breakMinutes: 0, reduceMotion: true, textSize: size })), textSize);
        await seed(context, { save: makeSave({ resources: { acorn: 9, apple: 9 }, completedLessons: done }), locale });
        await page.goto('/');
        await startApp(page);
        // 홈 화면 앱은 아래에 홈 막대 자리(34px)가 더 있다. 검사용 브라우저에는 없어서 넣어 준다
        await page.addStyleTag({ content: '.safe-pad { padding-bottom: calc(34px + 1rem) !important; }' });
        const small = page.locator('[data-room-extras] [data-small]');
        await expect(small).toHaveCount(done === EXTRA_TWO ? 2 : 3);
        const pairs = done === EXTRA_THREE && textSize === 'xlarge'; // 앞의 둘만 나란히, 셋째는 그 아래 한 줄
        for (const [width, height] of [[360, 760], [375, 768], [390, 797], [393, 793], [430, 873], [768, 1000]] as const) {
          await page.setViewportSize({ width, height });
          const where = `${width}×${height}`;
          const items = await page.locator('[data-room-extras] > div').evaluateAll((els) =>
            els.map((el) => {
              const r = (e: Element) => (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(e.getBoundingClientRect());
              const button = el.querySelector('[data-small]')!;
              const [icon, label] = [...button.children];
              const range = document.createRange();
              range.selectNodeContents(label);
              const over = (e: Element) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2;
              return { button: r(button), icon: r(icon), label: (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(range.getBoundingClientRect()), hear: r(el.querySelector('button:not([data-small])')!), cut: over(button) || over(label), name: (label as HTMLElement).innerText };
            }),
          );
          for (const it of items) {
            expect(it.cut, `${where} 잘린 글 ${it.name}`).toBe(false);
            expect(it.hear.right, `${where} 이름 듣기가 단추 안에 ${it.name}`).toBeLessThanOrEqual(it.button.right + 1);
            for (const part of [it.icon, it.label]) expect(part.right <= it.hear.left + 1 || part.top >= it.hear.bottom - 2, `${where} 이름 듣기가 가림 ${it.name} ${JSON.stringify(it)}`).toBe(true);
            // 단추 한가운데(아이가 가장 많이 누르는 자리)는 이름 듣기에서 적어도 3px 떨어져 있다
            const [x, y] = [(it.button.left + it.button.right) / 2, (it.button.top + it.button.bottom) / 2];
            expect(Math.max(it.hear.left - x, y - it.hear.bottom, it.hear.top - y), `${where} 이름 듣기가 단추 가운데를 덮음 ${it.name} ${JSON.stringify(it)}`).toBeGreaterThanOrEqual(3);
            expect(it.hear.right - it.hear.left, `${where} 이름 듣기 크기`).toBeGreaterThanOrEqual(47.5);
            if (!pairs || it !== items[2]) {
              expect(Math.abs(it.button.top - items[0].button.top), `${where} 한 줄 ${it.name}`).toBeLessThan(2);
              expect(Math.abs(it.button.right - it.button.left - (items[0].button.right - items[0].button.left)), `${where} 같은 너비 ${it.name}`).toBeLessThan(2);
            }
          }
          // 한국어 보통 글씨: 맨 아래 메뉴까지 밀지 않고 다 보인다 (영어는 안내가 길어 좁은 폰에서 조금 밀 수 있다)
          if (textSize === 'normal' && locale === 'ko') expect(await page.locator('nav.grid button').last().evaluate((e) => e.getBoundingClientRect().bottom), `${where} 메뉴 아래 끝`).toBeLessThanOrEqual(height - 34);
        }
      });
