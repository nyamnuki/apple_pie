import { test, expect, type Page } from '@playwright/test';
import { startApp, seed, makeSave, readSave, playCountingApples, goToRegion } from './helpers';

// 어른 확인(곱셈 2문제) → 어른 설정 → 진행 상황 지우기
async function answer(page: Page, correct: boolean, submit: string) {
  const q = await page.locator('[aria-live="polite"]').textContent();
  const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
  for (const d of String(correct ? a * b : a * b + 1)) await page.locator('.grid-cols-3').getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: submit }).click();
}

const hasCopy = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<boolean>((done, fail) => {
        const req = indexedDB.open('mathTown', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('copy');
        req.onerror = () => fail(req.error);
        req.onsuccess = () => {
          const get = req.result.transaction('copy').objectStore('copy').get('latest');
          get.onsuccess = () => {
            req.result.close();
            done(get.result !== undefined);
          };
          get.onerror = () => fail(get.error);
        };
      }),
  );

test('어른 확인과 진행 상황 지우기 (언어는 유지)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 9 }, furniture: { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1, toyChest: 1 }, completedLessons: ['counting1', 'addition1'] }) });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // 화면이 바뀌면 제목으로 초점
  await page.getByRole('button', { name: 'For grown-ups' }).click();

  await answer(page, true, 'Check answer');
  await expect(page.getByText('Question 2 of 2')).toBeVisible();
  await answer(page, false, 'Check answer');
  await expect(page.getByText('Question 1 of 2')).toBeVisible();
  await expect(page.getByText("That's not right. Here is a new question.")).toBeVisible();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Grown-up settings');
  await expect(page.getByText('Math games finished: 2 of 23')).toBeVisible();

  await page.getByRole('button', { name: 'Erase all progress' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Math games finished: 2 of 23')).toBeVisible();

  // 한국어로 바꾼 뒤 지우기
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('radio', { name: /한국어/ }).click();
  await page.getByRole('button', { name: '어른 전용' }).click();
  await answer(page, true, '답 확인');
  await answer(page, true, '답 확인');
  await page.evaluate(() => localStorage.setItem('mathTown.quickLook', '{"stage":2}')); // 보너스 놀이 단계도 함께 지워진다
  // 오늘의 기록(마무리 장면·'오늘은 여기까지'·바구니)도
  const TODAY_KEYS = ['mathTown.dayLog', 'mathTown.wrapStop', 'mathTown.basket', 'mathTown.basketDone', 'mathTown.bonusDays', 'mathTown.bonusScore', 'mathTown.bonusGift', 'mathTown.bonusMissed', 'mathTown.mistakes'];
  await page.evaluate((keys) => keys.forEach((k) => localStorage.setItem(k, 'x')), TODAY_KEYS);
  await expect.poll(() => hasCopy(page)).toBe(true); // 지우기 전에는 사본이 있다
  await page.getByRole('button', { name: '진행 상황 모두 지우기' }).click();
  await page.getByRole('button', { name: '네, 지울게요' }).click();
  await expect(page.getByText('진행 상황을 모두 지웠어요.')).toBeVisible();
  await page.waitForTimeout(2500); // 저장(0.3초)과 사본(1.5초)이 다시 적힐 만큼 기다려도
  expect(await hasCopy(page)).toBe(false);
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('mathTown.quickLook'))).toBeNull();
  expect(await page.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null), TODAY_KEYS)).toEqual([]);
  const s = await readSave(page);
  expect(s.game.resources).toEqual({});
  expect(s.game.furniture).not.toHaveProperty('toyChest');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('셈셈마을');
  // 기기 안의 두 번째 사본(safeCopy.ts)도 지워진다: 게임 저장이 나중에 비어도 지운 기록이 되살아나지 않는다
  // 새 탭에서 본다: seed 가 처음 기록을 다시 심지만 게임 저장은 바로 비우므로, 사본이 남아 있었다면 놀이 두 개가 되살아난다
  await context.addInitScript(() => localStorage.removeItem('mathTown.save'));
  const again = await context.newPage();
  await again.goto('/');
  await expect(again.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(async () => (await readSave(again))?.game.completedLessons).toEqual([]);
});

test('예상 못 한 오류가 나면 안내 화면이 나오고 다시 시작할 수 있다', async ({ page, context }) => {
  // 어른 확인 화면을 열 때 일부러 오류를 낸다 (Math.random 사용)
  await context.addInitScript(() => {
    const original = Math.random;
    (window as unknown as { __crash: boolean }).__crash = false;
    Math.random = () => {
      if ((window as unknown as { __crash: boolean }).__crash) throw new Error('test-crash');
      return original();
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.evaluate(() => ((window as unknown as { __crash: boolean }).__crash = true));
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Oops! Something went wrong.');
  await page.evaluate(() => ((window as unknown as { __crash: boolean }).__crash = false));
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Math Town');
});

test('어른 설정: 놀이별 기록 (횟수·한 번에 맞힘·힌트·마지막 시각)', async ({ page, context }) => {
  await seed(context, {
    save: makeSave({
      completedLessons: ['counting1'],
      lessonStats: { counting1: { plays: 3, firstTry: 2, hints: 1, lastPlayed: '2026-10-25T09:00:00.000Z' } },
    }),
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');

  await expect(page.getByRole('heading', { name: 'Game by game' })).toBeVisible();
  const counting = page.locator('[data-lesson="counting1"]');
  await expect(counting).toContainText('Counting Apples');
  await expect(counting).toContainText('Played 3 times · right on the first try 2 times · hints seen: 1');
  await expect(counting).toContainText('Last played:');
  await expect(page.locator('[data-lesson="tens1"]')).toContainText('Not played yet');
  await expect(counting).toBeVisible(); // 놀이가 많아 마을마다 접어 두고, 최근에 논 마을만 펴 둔다
  await expect(page.locator('[data-lesson="tens1"]')).toBeHidden();
  await expect(page.locator('[data-region-record][open]')).toHaveCount(1);
  await page.locator('[data-region-record="crystalCave"] summary').click();
  await expect(page.locator('[data-lesson="tens1"]')).toBeVisible();
  // 마을 3개가 모두 나온다
  for (const name of ['Acorn Village', 'Moonlight Forest', 'Crystal Cave']) await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible();

  // 한국어
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('radio', { name: /한국어/ }).click();
  await page.getByRole('button', { name: '어른 전용' }).click();
  await answer(page, true, '답 확인');
  await answer(page, true, '답 확인');
  await expect(page.locator('[data-lesson="counting1"]')).toContainText('3번 함 · 한 번에 맞힘 2번 · 본 힌트 1개');
  await expect(page.locator('[data-lesson="tens1"]')).toContainText('아직 안 했어요');
});

test('어른 설정: 파일로 저장하고, 파일에서 되살린다 (이상한 파일은 거절)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ resources: { acorn: 7 }, completedLessons: ['counting1'] }) });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.quickLook', JSON.stringify({ stage: 2 }));
    localStorage.setItem('mathTown.stickersSeen', '[]');
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');

  // 파일로 저장: 내려받은 파일 내용 확인
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to a file' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^math-town-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const saved = JSON.parse(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8')));
  expect(saved).toMatchObject({ app: 'math-town', game: { resources: { acorn: 7 }, completedLessons: ['counting1'] }, bonus: { acornVillage: 2 } });
  await expect(page.getByText('Saved. Look for the file in your downloads.')).toBeVisible();

  // 이상한 파일
  await page.getByTestId('restore-file').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
  await expect(page.getByText("This file can't be used. Please choose a Math Town backup file.")).toBeVisible();

  // 다른 진행 상황이 든 백업 → 확인 → 되살리기
  const other = { ...saved, records: { 'mathTown.bonusScore': '{"balance":{"first":2,"of":5}}', 'mathTown.settings': '{"textSize":"large","mathLevel":"hard"}' }, bonus: { acornVillage: 1, crystalCave: 0 }, game: { ...saved.game, resources: { apple: 5 }, completedLessons: ['counting1', 'comparing1', 'addition1'], stickers: ['apple', 'acorn'] } };
  await page.getByTestId('restore-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(other)) });
  await expect(page.getByText('This file has 3 of 23 math games finished and 2 stickers. Replace the current progress with it?')).toBeVisible();
  await page.getByRole('button', { name: 'Yes, restore' }).click();
  await expect(page.getByText('Progress was restored from the file.')).toBeVisible();
  await expect(page.getByText('Math games finished: 3 of 23')).toBeVisible();
  await page.waitForTimeout(500);
  expect((await readSave(page)).game).toMatchObject({ resources: { apple: 5 }, stickers: ['apple', 'acorn'] });
  // 보너스 놀이의 단계도 파일의 것으로
  expect(await page.evaluate(() => [localStorage.getItem('mathTown.quickLook'), localStorage.getItem('mathTown.balance')])).toEqual(['{"stage":1}', '{"stage":0}']);
  // 따로 된 칸의 기록과 설정도: 다시 열지 않아도 글씨 크기가 바로 바뀐다
  expect(await page.evaluate(() => localStorage.getItem('mathTown.bonusScore'))).toBe('{"balance":{"first":2,"of":5}}');
  await expect(page.locator('html')).toHaveAttribute('data-text', 'large');
  // 되살린 스티커에 '새로' 가 한꺼번에 붙지 않게 본 목록은 비운다
  expect(await page.evaluate(() => localStorage.getItem('mathTown.stickersSeen'))).toBeNull();
});

test('홈 화면에 추가하기: 기기에 맞는 안내가 먼저, 다른 기기도 골라 볼 수 있다', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  // 실패해도 이 테스트가 만든 브라우저 창은 닫는다 (다음 테스트에 남지 않게)
  try {
    const page = await context.newPage();
    await seed(context, { save: makeSave() });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open settings' }).click();
    await page.getByRole('button', { name: 'For grown-ups' }).click();
    await answer(page, true, 'Check answer');
    await answer(page, true, 'Check answer');

    const section = page.getByRole('region', { name: 'Add to the home screen' });
    await expect(section.getByRole('radio', { name: 'iPhone · iPad' })).toBeChecked();
    await expect(section.getByRole('listitem').nth(1)).toHaveText('Tap the Share button (a square with an arrow pointing up).');
    await section.getByRole('radio', { name: 'Android' }).click();
    await expect(section.getByRole('listitem')).toHaveCount(3);
    await expect(section.getByRole('listitem').nth(0)).toHaveText('Open this page in Chrome.');
  } finally {
    await context.close();
  }
});

test('이번 주 놀이: 놀이를 끝내면 오늘 막대가 1 늘어난다', async ({ page, context }) => {
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Acorn Village/);
  await playCountingApples(page);
  await page.getByRole('button', { name: 'More games' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  const week = page.getByRole('region', { name: 'This week', exact: true });
  await expect(week).toContainText('Games finished in the last 7 days: 1');
  await expect(week.getByRole('listitem')).toHaveCount(7);
  // 놀이 시간도 세었으면 ', N min' 이 붙는다
  await expect(week.getByRole('listitem').last()).toHaveAccessibleName(/^Today: 1(, \d+ min)?$/);
});

test('함께 해 보면 좋은 놀이: 힌트를 많이 본 놀이만', async ({ page, context }) => {
  await seed(context, {
    save: makeSave({
      completedLessons: ['counting1', 'addition1'],
      lessonStats: {
        counting1: { plays: 3, firstTry: 3, hints: 0, lastPlayed: '2026-10-26T09:00:00Z' },
        addition1: { plays: 2, firstTry: 0, hints: 5, lastPlayed: '2026-10-26T09:00:00Z' },
      },
    }),
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  const box = page.locator('[data-practice]');
  await expect(box).toContainText('Nice to play together');
  await expect(box.getByRole('listitem')).toHaveText(['Adding More']);
});

test('어른 설정: 같은 오답이 세 번 나오면 어떤 오답인지와 도와줄 말이 나온다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'subtraction1'] }), locale: 'ko' });
  await context.addInitScript(() => {
    const d = new Date();
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const note = (kind: string, lesson: string) => ({ kind, lesson, day });
    localStorage.setItem('mathTown.mistakes', JSON.stringify([note('offByOne', 'counting1'), note('offByOne', 'subtraction1'), note('offByOne', 'counting1'), note('opposite', 'subtraction1')]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: '설정 열기' }).click();
  await page.getByRole('button', { name: '어른 전용' }).click();
  await answer(page, true, '답 확인');
  await answer(page, true, '답 확인');
  const box = page.locator('[data-mistakes]');
  await expect(box.locator('[data-mistake]')).toHaveCount(1); // 한 번뿐인 것은 보이지 않는다
  await expect(box).toContainText('하나 덜 세거나 하나 더 셀 때가 있어요.');
  await expect(box).toContainText('나온 놀이: 사과 세기, 빼기');
});

test('진행 상황 지키기: 놀이를 끝낸 적이 있으면 조용히 요청, 어른 설정에서 상태와 요청 버튼', async ({ page, context }) => {
  // 브라우저의 저장 공간 API 를 흉내 낸다 (처음엔 지키지 않음, 요청하면 지킴)
  await context.addInitScript(() => {
    const w = window as unknown as { __persistCalls: number };
    w.__persistCalls = 0;
    let kept = false;
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }); // 아이폰은 다른 안내가 나온다 (아래 테스트)
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persisted: async () => kept, persist: async () => { w.__persistCalls++; kept = w.__persistCalls > 1; return kept; } },
    });
  });
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __persistCalls: number }).__persistCalls)).toBe(1); // 조용한 요청
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  await expect(page.locator('[data-persisted="false"]')).toContainText('This browser may delete the progress');
  await page.getByRole('button', { name: 'Ask the browser to keep it' }).click();
  await expect(page.locator('[data-persisted="true"]')).toContainText('This browser keeps the progress safe on this device.');
});

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

test('아이폰 사파리: 기록이 지워질 수 있다고 알리고, 홈 화면으로 옮기는 단계를 보여 준다', async ({ page, context }) => {
  await context.addInitScript((ua) => Object.defineProperty(navigator, 'userAgent', { value: ua }), IPHONE);
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  await expect(page.locator('[data-safari-tab]')).toContainText('has not been opened for a week');
  await expect(page.locator('[data-persisted]')).toHaveCount(0);
  const section = page.getByRole('region', { name: 'Add to the home screen' });
  await expect(section).toContainText('starts from the beginning');
  await expect(section.getByRole('listitem')).toHaveCount(4);
  await expect(section.getByRole('listitem').first()).toContainText('Save to a file');
  await expect(section.getByRole('listitem').last()).toContainText('Restore from a file');
  // 다른 기기의 안내는 그대로
  await section.getByRole('radio', { name: 'Android' }).click();
  await expect(section.getByRole('listitem')).toHaveCount(3);
  await expect(section).not.toContainText('starts from the beginning');
});

test('아이폰 홈 화면 앱: 기록이 비어 있으면 사파리에서 옮기는 방법을 알려 준다', async ({ page, context }) => {
  await context.addInitScript((ua) => {
    Object.defineProperty(navigator, 'userAgent', { value: ua });
    Object.defineProperty(navigator, 'standalone', { value: true });
  }, IPHONE);
  await seed(context, { save: makeSave() });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  await expect(page.getByRole('region', { name: 'Add to the home screen' })).toContainText('does not come along by itself');
  await expect(page.locator('[data-safari-tab]')).toHaveCount(0);
});

test('수의 크기 제안: 최근에 거의 다 한 번에 맞히면 어려움을 권하고, 고르면 사라진다', async ({ page, context }) => {
  const recent = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  await seed(context, {
    save: makeSave({
      completedLessons: ['counting1', 'addition1', 'comparing1'],
      lessonStats: {
        counting1: { plays: 3, firstTry: 3, hints: 0, lastPlayed: recent },
        addition1: { plays: 2, firstTry: 2, hints: 1, lastPlayed: recent },
        comparing1: { plays: 2, firstTry: 2, hints: 0, lastPlayed: recent },
      },
    }),
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await answer(page, true, 'Check answer');
  await answer(page, true, 'Check answer');
  const tip = page.locator('[data-level-suggest]');
  await expect(tip).toHaveAttribute('data-level-suggest', 'harder');
  await expect(tip).toContainText('You could try Harder');
  // 바꾸는 건 어른이: 어려움을 고르면 제안은 사라진다
  await page.getByRole('radio', { name: /Harder/ }).click();
  await expect(tip).toHaveCount(0);
});

test('보너스 놀이: 무엇을 기르는지와 지금 단계가 마을마다 보인다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }), locale: 'ko' });
  await context.addInitScript(() => {
    localStorage.setItem('mathTown.quickLook', '{"stage":1}');
    localStorage.setItem('mathTown.bonusScore', '{"quick":{"first":4,"of":5},"balance":{"first":2,"of":5},"coins":{"first":1,"of":5}}');
    localStorage.setItem('mathTown.coins', '{"stage":0}');
  });
  await page.goto('/');
  await page.getByRole('button', { name: '설정 열기' }).click();
  await page.getByRole('button', { name: '어른 전용' }).click();
  await answer(page, true, '답 확인');
  await answer(page, true, '답 확인');
  await expect(page.locator('[data-bonus-row]')).toHaveCount(28); // 마을마다 하나, 도토리 마을에는 '숫자 따라 그리기'와 '데굴데굴 모양'도, 달빛 숲에는 '바구니 속 도토리'와 '크기대로 차례차례', '나비 날개 똑같이'도, 수정 동굴에는 '동전으로 딱 맞게'와 '막대로 더하고 빼기', '빠진 조각 찾기'도, 햇살 들판에는 '개구리 입은 어느 쪽?'과 '블록 더미 세기'도, 무지개 호수에는 '시계 맞추기'와 '아기 오리 길 찾기'도, 사과 과수원에는 '과수원 그래프'와 '번호 사과 따기'도, 바람 언덕에는 '점 이어 그림 그리기'와 '이야기 셈'도
  await expect(page.locator('[data-bonus-row="quick"]')).toContainText('지금 2단계 · 지난번 5문제 중 4문제를 힌트 없이 한 번에 맞힘');
  await expect(page.locator('[data-bonus-score]')).toHaveCount(2); // 안 해 본 놀이에는 없다
  await expect(page.locator('[data-bonus-home]')).toHaveCount(1); // 반도 한 번에 못 맞힌 놀이에만 집에서 해 볼 것
  await expect(page.locator('[data-bonus-row="coins"] [data-bonus-home]')).toContainText('10원 동전을 하나씩');
  await expect(page.locator('[data-bonus-row="coins"] [data-bonus-home]')).toBeVisible(); // 집에서 해 볼 것이 있는 마을은 펴 둔다
  await expect(page.locator('[data-region-record="crystalCave"] summary')).toContainText('놀이 7개 중 1개 해 봤어요');
  await expect(page.locator('[data-week-suggest]')).toHaveText('보너스 놀이: 동전으로 딱 맞게'); // 이번 주에 같이 해 볼 것
  await expect(page.locator('[data-bonus-row="balance"]')).toContainText('아직 안 했어요');
});
