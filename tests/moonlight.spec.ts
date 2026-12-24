import { test, expect } from '@playwright/test';
import { startApp, seed, makeSave, guide, waitLastButtonEnabled, collectProblems, goToRegion, playLesson, englishWords } from './helpers';
import { LESSONS } from '../src/data/math/lessons';
import { itemNameKey } from '../src/data/math/items';
import { translate } from '../src/i18n/translate';
import { lessonForPlay } from '../src/features/math/variation';
import type { MathItemId } from '../src/types/math';

// 달빛 숲: 지도 잠금/열림, 규칙 찾기·도형 찾기 놀이, 달빛 숲 재료로 만드는 가구

test('도토리 마을 놀이 2개를 끝내면 달빛 숲이 열린다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  const forest = page.getByRole('button', { name: /^Moonlight Forest/ });
  await expect(forest).toHaveAttribute('data-locked', '');
  await expect(forest).toHaveAccessibleName(/Finish 2 games in Acorn Village to open it\. \(1\/2\)/);

  await goToRegion(page, /^Acorn Village/);
  await playLesson(page, /Taking Away/, 'Take this one away', '7');
  await expect(page.getByRole('status').filter({ hasText: 'A new place opened' })).toHaveText(/A new place opened: Moonlight Forest!/);

  await page.getByRole('button', { name: 'More games' }).click();
  await page.getByRole('button', { name: 'Go back' }).click(); // 놀이 고르기 → 큰 지도 (도토리 마을 대문 앞)
  await expect(page.locator('[data-lulu]')).toHaveAttribute('data-at', 'village-acornVillage');
  await expect(forest).toHaveAccessibleName(/0 of 4 games finished/);
});

test('놀이: 다음에 올 것은? (규칙 찾기)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }) });
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.getByRole('button', { name: /What Comes Next\?/ }).click();
  const choices = page.getByRole('group', { name: 'Answer choices' });

  await expect(guide(page)).toHaveText('Look at the night sky: moon, star, star, moon, star, star… What comes next?');
  await expect(page.getByRole('img', { name: 'What comes next?' })).toBeVisible(); // '?' 자리
  await page.getByRole('button', { name: 'Next' }).click();

  // 만져 보기: 하나씩 말하기 (9번)
  let taps = 0;
  const say = page.getByRole('button', { name: /Say the next one/ });
  await expect(say.first()).toHaveAccessibleName('Say the next one: Moon');
  while (await say.count()) {
    await say.first().click();
    taps++;
  }
  expect(taps).toBe(9);
  await expect(guide(page)).toHaveText('Moon, star, star — moon, star, star! The same part keeps repeating, so a moon comes next.');
  await page.getByRole('button', { name: 'Next' }).click();

  // 예상: 그림 답 버튼 (별·달·부엉이) — 일부러 별
  for (const [i, name] of ['Star', 'Moon', 'Owl'].entries()) await expect(choices.getByRole('button').nth(i)).toHaveAccessibleName(name);
  await choices.getByRole('button', { name: 'Star' }).click();
  await waitLastButtonEnabled(page);
  await expect(guide(page)).toHaveText(/next comes: Moon! Not what you guessed, and that's okay\. Now we know!/); // 틀린 예상은 칭찬하지 않는다
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  // 해 보기: 힌트 1, 2 → 정답
  await expect(guide(page)).toHaveText('Look at this pattern: leaf, mushroom, acorn, owl… Which one comes next?');
  await expect(choices.getByRole('button')).toHaveCount(4);
  await choices.getByRole('button', { name: 'Mushroom' }).click();
  await expect(guide(page)).toHaveText("Let's try another way! Look carefully. Which four things keep repeating?");
  await choices.getByRole('button', { name: 'Leaf' }).click();
  // 힌트 2: 직접 해 보기. 끝까지 말해 봐야 다시 고를 수 있다
  await expect(choices.getByRole('button', { name: 'Acorn' })).toBeDisabled();
  const sayNext = page.getByRole('button', { name: /Say the next one/ });
  await expect(sayNext.first()).toBeVisible();
  while (await sayNext.count()) await sayNext.first().click();
  await choices.getByRole('button', { name: 'Acorn' }).click();
  await expect(guide(page)).toHaveText('Yes! The pattern starts again, so next comes: Acorn!');

  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('img', { name: 'Glow Branch +2' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Moon Dew +1' })).toBeVisible(); // 처음 보너스
  expect(problems).toEqual([]);
});

test('놀이: 도형 찾기 (다른 도형을 누르면 흔들리기만 한다)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.getByRole('button', { name: /Shape Hunt/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('button', { name: 'Square' }).first().click();
  await expect(page.getByRole('status', { name: 'Count: 0' })).toBeVisible(); // 세지 않음
  const circle = page.getByRole('button', { name: 'Circle' });
  while (await circle.count()) await circle.first().click();
  await expect(guide(page)).toHaveText('You found 5 circles! Their sizes and colors are different, but they are all round.');
  await page.getByRole('button', { name: 'Next' }).click();

  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: '5', exact: true }).click();
  await waitLastButtonEnabled(page);
  await expect(guide(page)).toHaveText(/There are 6! Even the turned ones are triangles\./);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await choices.getByRole('button', { name: '4', exact: true }).click();
  await expect(guide(page)).toContainText('A square has 4 straight sides');
  await choices.getByRole('button', { name: '6', exact: true }).click();
  // 힌트 2: 직접 찾아보기. 다 찾아야 다시 고를 수 있다
  await expect(choices.getByRole('button', { name: '7', exact: true })).toBeDisabled();
  const square = page.getByRole('button', { name: 'Square' });
  await expect(square.first()).toBeVisible();
  while (await square.count()) await square.first().click();
  await choices.getByRole('button', { name: '7', exact: true }).click();
  // 남은 보기가 하나뿐이면 고르게 하지 않고 같이 찾아본다
  await expect(guide(page)).toHaveText("Let's try another way! Let's find the squares together.");
  await expect(guide(page)).toHaveText('We found it together! There are 5 squares — even the turned ones!', { timeout: 20_000 });
});

test('달빛 숲이 열리면 달빛 숲 재료 가구를 만들 수 있다', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'], resources: { glowBranch: 4, moonDew: 2, acorn: 2 } }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Workshop' }).click();
  await page.getByRole('tab', { name: 'Lights', exact: true }).click();
  await expect(page.getByText('You can make this when you can visit Moonlight Forest.')).toHaveCount(0);
  const lantern = page.getByRole('listitem').filter({ hasText: 'Moon Lantern' });
  await lantern.getByRole('button', { name: 'Make it!' }).click();
  await expect(page.getByText('Ta-da! The Moon Lantern is ready!')).toBeVisible();
  await page.getByRole('button', { name: 'Keep making' }).click();
  await page.getByRole('tab', { name: 'Wallpaper', exact: true }).click();
  await page.getByRole('listitem').filter({ hasText: 'Woodland Wallpaper' }).getByRole('button', { name: 'Make it!' }).click();
  await expect(page.getByText('Ta-da! The Woodland Wallpaper is ready!')).toBeVisible();
});

test('한국어: 지도와 규칙 찾기 놀이', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }), locale: 'ko' });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: '놀이하기' }).click();
  expect(await englishWords(page)).toBeNull();
  await goToRegion(page, /^달빛 숲/);
  expect(await englishWords(page)).toBeNull();
  await page.getByRole('button', { name: /다음에 올 것은\?/ }).click();
  await expect(guide(page)).toHaveText('밤하늘을 봐요. 달, 별, 별, 달, 별, 별… 다음엔 무엇이 올까요?');
  expect(await englishWords(page)).toBeNull();
});

test('놀이: 얼마나 길까? (블록을 빈틈없이 놓아 길이 재기)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }) });
  const problems = collectProblems(page);
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.getByRole('button', { name: /How Long Is It\?/ }).click();
  await expect(guide(page)).toHaveText('Look at the twig. How many blocks long do you think it is?');
  await page.getByRole('button', { name: 'Next' }).click();

  // 만져 보기: 블록 놓기 버튼 5번 → 나뭇가지 끝까지 (버튼은 끝에 닿으면 사라진다)
  const add = page.getByRole('button', { name: 'Put a block' });
  let taps = 0;
  while (await add.count()) {
    await add.click();
    taps++;
  }
  expect(taps).toBe(5);
  await expect(guide(page)).toHaveText('The twig is 5 blocks long! The blocks touch end to end, with no gaps.');
  await page.getByRole('button', { name: 'Next' }).click();

  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: '6', exact: true }).click();
  await waitLastButtonEnabled(page);
  await expect(guide(page)).toHaveText(/The ribbon is 7 blocks long!/);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  // 해 보기: 틀리면 힌트, 두 번 틀리면 직접 블록 놓기
  await choices.getByRole('button', { name: '4', exact: true }).click();
  await expect(guide(page)).toHaveText(/Look where the caterpillar starts and ends/);
  await choices.getByRole('button', { name: '5', exact: true }).click();
  // 두 번 틀리면 직접 블록을 끝까지 놓아 봐야 다시 고를 수 있다
  await expect(choices.getByRole('button', { name: '6', exact: true })).toBeDisabled();
  const block = page.getByRole('button', { name: 'Put a block' });
  await expect(block).toBeVisible();
  while (await block.count()) await block.click();
  await choices.getByRole('button', { name: '6', exact: true }).click();
  await expect(guide(page)).toHaveText('Yes! The caterpillar is 6 blocks long!');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('img', { name: 'Glow Branch +2' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('놀이: 줄을 선 친구들 (맨 앞부터 차례로 세기, 몇 번째)', async ({ page, context }) => {
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.getByRole('button', { name: /Who Is in Line\?/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const next = page.getByRole('button', { name: 'Count the next one from the front' });
  await expect(next).toHaveCount(1); // 다음 차례 하나만
  for (let i = 0; i < 5; i++) await next.click();
  await expect(guide(page)).toHaveText('You counted everyone in line! Now you can find any number in line.');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(guide(page)).toHaveText('Look at this line. Who is number 4 from the front?');
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button', { name: 'Bird' }).click(); // 뒤에서 센 실수
  await waitLastButtonEnabled(page);
  await expect(page.locator('[data-target]')).toHaveAttribute('data-line', '3'); // 4번째 친구에 테두리
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  // 뒤에서 센 친구를 고르면 어른 화면에 쓸 '반대쪽에서 셈'으로 적힌다 (settings/mistakes.ts)
  await choices.getByRole('button', { name: 'Ladybug' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mathTown.mistakes') ?? '[]'))).toMatchObject([{ kind: 'otherEnd', lesson: 'ordinal1' }]);
  await choices.getByRole('button', { name: 'Butterfly' }).click();
  await expect(guide(page)).toHaveText('Yes! You found number 2 in line.');
});

test('줄을 선 친구들, 어려움: 맨 뒤부터 차례로 세는 문제', async ({ page, context }) => {
  // 예상하기와 해 보기가 모두 뒤에서 세는 판을 고른다
  const lesson = LESSONS.find((l) => l.id === 'ordinal1')!;
  type Line = { items: MathItemId[]; position: number; from?: 'back' };
  const plays = Array.from({ length: 60 }, (_, i) => i + 1).find((p) => [lessonForPlay(lesson, p, 'hard').predict, lessonForPlay(lesson, p, 'hard').apply].every((s) => (s as Line).from === 'back'))!;
  const { predict, apply, applyChoices } = lessonForPlay(lesson, plays, 'hard') as unknown as { predict: Line; apply: Line; applyChoices: MathItemId[] };
  const name = (id: MathItemId) => translate('en', itemNameKey(id));
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1', 'ordinal1'], lessonStats: { ordinal1: { plays, firstTry: 0, hints: 0, lastPlayed: '2026-11-01T00:00:00Z' } } }) });
  await context.addInitScript(() => localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, mathLevel: 'hard' })));
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.getByRole('button', { name: /Who Is in Line\?/ }).first().click();
  // 살펴보기와 만져 보기는 늘 앞에서부터
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const front = page.getByRole('button', { name: 'Count the next one from the front' });
  for (let i = 0; i < 5; i++) await front.click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();

  await expect(guide(page)).toHaveText(`Look at this line. Who is number ${predict.position} from the back?`);
  const choices = page.getByRole('group', { name: 'Answer choices' });
  await choices.getByRole('button').first().click();
  await waitLastButtonEnabled(page);
  await expect(page.locator('[data-target]')).toHaveAttribute('data-line', String(5 - predict.position));
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();

  // 해 보기: 앞에서 센 친구, 또 다른 친구를 골라 힌트 2까지 → 맨 뒤부터 눌러 세기
  const right = name(apply.items[5 - apply.position]);
  const other = name(applyChoices.find((c) => c !== apply.items[5 - apply.position] && c !== apply.items[apply.position - 1])!);
  await expect(guide(page)).toHaveText(`Who is number ${apply.position} from the back of this line?`);
  await choices.getByRole('button', { name: name(apply.items[apply.position - 1]), exact: true }).click();
  await expect(guide(page)).toHaveText("Let's try another way! Start at the back of the line. That one is number 1.");
  await choices.getByRole('button', { name: other, exact: true }).click();
  const back = page.getByRole('button', { name: 'Count the next one from the back' });
  await expect(back).toHaveCount(1);
  await expect(back).toHaveAttribute('data-line', '4'); // 맨 오른쪽 친구부터
  for (let i = 0; i < 5; i++) await back.click();
  await choices.getByRole('button', { name: right, exact: true }).click();
  await expect(guide(page)).toHaveText(`Yes! You found number ${apply.position} in line.`);
});

test('줄을 선 친구들: 좁은 폰에서는 친구 바로 옆 틈을 눌러도 세어진다', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seed(context, { save: makeSave({ completedLessons: ['counting1', 'comparing1'] }) });
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await goToRegion(page, /^Moonlight Forest/);
  await page.getByRole('button', { name: /Who Is in Line\?/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const next = page.getByRole('button', { name: 'Count the next one from the front' });
  await expect(next).toHaveAttribute('data-line', '0');
  // 보이는 칸은 44px 이고, 사방 4px 까지 눌린다 (52px)
  const reach = () =>
    next.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const y = r.top + r.height / 2;
      return [r.left - 3, r.right + 3].map((x) => document.elementFromPoint(x, y) === el);
    });
  await expect.poll(reach).toEqual([true, true]);
  const box = (await next.boundingBox())!;
  await page.mouse.click(box.x + box.width + 3, box.y + box.height / 2);
  await expect(next).toHaveAttribute('data-line', '1');
});
