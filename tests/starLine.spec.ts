import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startApp, seed, makeSave, goToRegion, readSave, collectProblems } from './helpers';
import { STAGES } from '../src/features/starLine/starLine';
import { en } from '../src/i18n/locales/en';
import { ko } from '../src/i18n/locales/ko';

// 별 걸기 (수직선 어림): 달빛 숲 놀이 목록 아래 보너스 놀이
const OPEN = ['counting1', 'comparing1', 'patterns1'];
const INSET = 34; // StarLineScreen 의 줄 안쪽 여백

const settings = (context: import('@playwright/test').BrowserContext, over: object = {}, stage?: number) =>
  context.addInitScript(
    ([o, s]) => {
      if (!localStorage.getItem('mathTown.settings')) localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, ...(o as object) }));
      if (s !== null && !localStorage.getItem('mathTown.starLine')) localStorage.setItem('mathTown.starLine', JSON.stringify({ stage: s }));
    },
    [over, stage ?? null] as const,
  );

async function openStar(page: Page, locale: 'en' | 'ko' = 'en') {
  await page.goto('/');
  await startApp(page);
  await page.getByRole('button', { name: /^(Play|놀이하기)$/ }).click();
  await goToRegion(page, /^(Moonlight Forest|달빛 숲)/);
  await page.locator('[data-star-open] button').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText((locale === 'en' ? en : ko).starLine.title);
}

const target = async (page: Page) => Number(await page.locator('[data-star-target]').getAttribute('data-star-target'));

// 줄에서 0~1 자리를 누른다
async function tapLine(page: Page, pos: number) {
  const track = page.locator('[data-star-track]');
  const box = (await track.boundingBox())!;
  await track.click({ position: { x: INSET + pos * (box.width - INSET * 2), y: box.height * 0.5 } });
}
const hang = (page: Page) => page.locator('[data-star-hang]').click();
const nextRound = (page: Page) => page.locator('main button').last().click();

test('다섯 별을 제자리에 걸면 끝나고, 단계만 기억되며 게임 저장은 그대로다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await settings(context);
  const problems = collectProblems(page);
  await openStar(page);
  const progress = async () => {
    const g = (await readSave(page)).game;
    return JSON.stringify([g.completedLessons, g.lessonStats, g.resources, g.stickers, g.dailyDone]);
  };
  const before = await progress();
  await expect(page.locator('[data-trail]:visible')).toHaveAttribute('data-trail', 'title>room>map>village>starLine');
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(`[data-star-progress="${i}"]`)).toBeVisible();
    await expect(page.locator('[data-star-hang]')).toBeDisabled(); // 별을 놓기 전
    const n = await target(page);
    await expect(page.locator(`[data-star-tick="${n}"]`)).toHaveCount(0); // 답 자리에 눈금이 없다
    await tapLine(page, n / 10);
    await hang(page);
    await expect(page.locator('[aria-live="polite"]').first()).toHaveText(`${en.math.rightPrefix} ${en.starLine.exact}`);
    await expect(page.locator('[data-star-tick]')).toHaveCount(11);
    await nextRound(page);
  }
  await expect(page.getByText(en.starLine.done)).toBeVisible();
  await expect(page.locator('[data-star-summary] [data-star="on"]')).toHaveCount(5);
  await page.screenshot({ path: info.outputPath('star-end.png') });
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('mathTown.starLine')))!)).toEqual({ stage: 1 });
  expect(await progress()).toBe(before);
  await page.getByRole('button', { name: en.quick.back }).click();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible();
  // 끝까지 한 놀이는 '새로'가 사라지고 체크
  await expect(page.locator('[data-star-open] [data-bonus-played]')).toBeVisible();
  await expect(page.locator('[data-star-open] [data-bonus-new]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('멀면 어느 쪽인지 알려 주고 가운데 수를 보여 주며, 두 번 멀면 같이 찾는다', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }) });
  await settings(context, {}, 1); // 10까지, 가운데 눈금 없음
  await openStar(page);
  const n = await target(page);
  await expect(page.locator('[data-star-tick]')).toHaveCount(2);
  const far = n < 5 ? 1 : 0;
  await tapLine(page, far);
  await hang(page);
  await expect(page.getByText(n < 5 ? en.starLine.moreLeft : en.starLine.moreRight)).toBeVisible();
  await expect(page.locator('[data-star-tick="5"]')).toBeVisible();
  await tapLine(page, 0.5 + (n < 5 ? 0.25 : -0.25));
  await hang(page);
  await expect(page.locator('[aria-live="polite"]').first()).toHaveText(`${en.math.foundTogether} ${en.starLine.here}`);
  await expect(page.locator('[data-star="ghost"] svg')).toBeVisible();
  const on = Number(await page.locator('[data-star="on"]').getAttribute('data-star-pos'));
  expect(on).toBeCloseTo(n / 10, 2);
  await page.screenshot({ path: info.outputPath('star-together.png') });
});

test('단추와 화살표 키로 조금씩 옮길 수 있고, 휴대폰 뒤로 가기는 놀이 목록으로', async ({ page, context }, info) => {
  await seed(context, { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
  await settings(context);
  await openStar(page, 'ko');
  const slider = page.getByRole('slider');
  await page.getByRole('button', { name: ko.starLine.a11y.right }).click(); // 처음 누르면 가운데에 놓인다
  await expect(slider).toHaveAttribute('aria-valuenow', '50');
  await page.getByRole('button', { name: ko.starLine.a11y.right }).click();
  await expect(slider).toHaveAttribute('aria-valuenow', '52');
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuenow', '48');
  await page.goBack();
  await expect(page.locator('[data-hall="moonlightForest"]')).toBeVisible();
  await page.locator('[data-star-open]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('star-menu-ko.png') });
});

// 화면 맞춤: 모든 단계의 줄이 작은 폰·낮은 가로 화면에서도 온전히. 접근성(axe)도 함께
for (const [width, height, stage, locale, big] of [
  [320, 640, 3, 'ko', false],
  [360, 640, 1, 'en', true],
  [412, 839, 4, 'ko', false],
  [740, 360, 2, 'ko', false],
] as const)
  test(`화면 맞춤: 별 걸기 ${width}×${height} 단계 ${stage} ${locale}${big ? ' 큰 글씨' : ''}`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height });
    await seed(context, { save: makeSave({ completedLessons: OPEN }), locale });
    await settings(context, { textSize: big ? 'large' : 'normal', mathLevel: 'hard' }, stage);
    await openStar(page, locale);
    const axe = async () => {
      const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      return found.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((x) => x.target.join(' ')).join(' | ')}`);
    };
    const { max } = STAGES[stage];
    for (let i = 1; i <= 5; i++) {
      const n = await target(page);
      await tapLine(page, n / max);
      if (i === 1) {
        await page.screenshot({ path: info.outputPath('star-ask.png') });
        expect(await axe()).toEqual([]);
      }
      await hang(page);
      const issues = await page.evaluate(() => {
        const found: string[] = [];
        const field = document.querySelector('[data-star-target]')!.parentElement!.getBoundingClientRect();
        const rects: { text: string; r: DOMRect }[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('[data-star-tick] > span:nth-child(2)')) rects.push({ text: el.innerText, r: el.getBoundingClientRect() });
        for (const { text, r } of rects) if (r.left < field.left || r.right > field.right || r.bottom > field.bottom + 1) found.push(`숫자 ${text} 가 판 밖으로`);
        for (let a = 0; a < rects.length; a++) for (let b = a + 1; b < rects.length; b++) if (rects[a].r.left < rects[b].r.right - 1 && rects[b].r.left < rects[a].r.right - 1) found.push(`숫자 겹침 ${rects[a].text} ${rects[b].text}`);
        const star = document.querySelector('[data-star="on"] svg')!.getBoundingClientRect();
        const card = document.querySelector('[data-star-target]')!.getBoundingClientRect();
        if (star.top < card.bottom - 2 && star.left < card.right && star.right > card.left) found.push(`별이 수 카드에 겹침 ${Math.round(star.top)}/${Math.round(card.bottom)}`);
        const last = [...document.querySelectorAll('main button')].at(-1)!.getBoundingClientRect();
        if (last.bottom > innerHeight + 1) found.push('아래 단추가 화면 밖');
        return found;
      });
      await page.screenshot({ path: info.outputPath(`star-done${i}.png`) });
      expect(issues, `${n}`).toEqual([]);
      if (i === 1) expect(await axe()).toEqual([]);
      await nextRound(page);
    }
  });
