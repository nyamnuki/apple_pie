import { expect, type Locator, type Page, type BrowserContext } from '@playwright/test';
import { lessonForPlay } from '../src/features/math/variation';
import { answerOf } from '../src/features/math/answers';
import { getLesson } from '../src/data/math/lessons';
import { praiseFor } from '../src/features/rewards/praise';
import { en } from '../src/i18n/locales/en';
import type { LessonId } from '../src/types/math';

// play 번째 판(0 = 처음)의 예상하기 첫 선택지와 해 보기 정답 — 다시 할 때는 수가 바뀌므로 앱과 같은 규칙으로 계산한다
// boost: 그 놀이의 도전 단계 (두 판 연속 한 번에 맞히면 오른다. 저장된 기록에서 읽는다: savedBoost)
export function answersFor(id: LessonId, play = 0, boost = 0, recent: string[] = []) {
  const lesson = lessonForPlay(getLesson(id), play, 'normal', boost, recent);
  return { firstPredict: String(lesson.predictChoices[0]), apply: String(answerOf(lesson.apply)), lesson };
}

// ===== 테스트 도우미 =====

export const SAVE_KEY = 'mathTown.save';
export const LOCALE_KEY = 'mathTown.locale';

// 앱이 뜨기 전에 저장 데이터·언어를 심어 둔다 (한 번만, 새로고침 때는 다시 심지 않음)
export async function seed(context: BrowserContext, opts: { save?: unknown; rawSave?: string; locale?: 'en' | 'ko' } = {}) {
  await context.addInitScript((o) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.clear();
    if (o.rawSave !== undefined) localStorage.setItem('mathTown.save', o.rawSave);
    else if (o.save !== undefined) localStorage.setItem('mathTown.save', JSON.stringify(o.save));
    if (o.locale) localStorage.setItem('mathTown.locale', o.locale);
  }, opts);
}

// 저장 데이터 하나 만들기 (기본: 처음 가구 4개, 재료 없음)
export function makeSave(over: { resources?: object; furniture?: object; completedLessons?: string[]; placed?: object[]; wallpaperId?: string | null; lessonStats?: object } = {}) {
  return {
    schemaVersion: 1,
    savedAt: '2026-10-25T00:00:00Z',
    game: {
      resources: over.resources ?? {},
      furniture: over.furniture ?? { leafBed: 1, petalRug: 1, mushroomLamp: 1, flowerPot: 1 },
      completedLessons: over.completedLessons ?? [],
      ...(over.lessonStats ? { lessonStats: over.lessonStats } : {}),
    },
    room: {
      placed: over.placed ?? [
        { uid: 'leafBed-1', furnitureId: 'leafBed', gx: 0, gy: 0, rotation: 0 },
        { uid: 'mushroomLamp-1', furnitureId: 'mushroomLamp', gx: 2, gy: 0, rotation: 0 },
        { uid: 'petalRug-1', furnitureId: 'petalRug', gx: 2, gy: 2, rotation: 0 },
        { uid: 'flowerPot-1', furnitureId: 'flowerPot', gx: 5, gy: 0, rotation: 0 },
      ],
      wallpaperId: over.wallpaperId ?? null,
    },
  };
}

export const readSave = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), SAVE_KEY);

// 화면의 안내 말풍선/안내 문구
export const guide = (page: Page) => page.locator('[aria-live="polite"]').first();

// 화면 맨 아래 버튼 (다음, 끝내기 등)이 켜질 때까지 기다리기
export async function waitLastButtonEnabled(page: Page) {
  await page.waitForFunction(() => {
    const bs = [...document.querySelectorAll('main button')];
    return bs.length > 0 && !(bs[bs.length - 1] as HTMLButtonElement).disabled;
  });
}

// 화면에 보이는 글자 + 접근성 이름에서 영어 단어 찾기 (한국어 화면 검사용)
export const englishWords = (page: Page) =>
  page.evaluate(() =>
    (document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')).match(/[A-Za-z]{2,}/g),
  );

// 경고·오류 모으기 (그림 파일이 없을 때의 404 는 정상이므로 뺀다.
// 테스트에서 서비스 워커를 막았다는 Playwright 의 안내도 앱 문제가 아니므로 뺀다)
export function collectProblems(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.text().includes('Service Worker registration blocked by Playwright')) return;
    if (m.type() === 'warning' || (m.type() === 'error' && !m.text().includes('404'))) problems.push(m.text());
  });
  return problems;
}

// 시작하기. 아직 놀이를 끝내지 않은 아이는 바로 첫 놀이로 들어가므로, 방을 보려는 테스트는 뒤로 가서 방으로 나온다.
// 이미 놀이를 끝낸 아이는 시작하기가 곧 방이다.
export async function startApp(page: Page) {
  await page.getByRole('button', { name: /^(Start|시작하기)$/ }).click();
  const play = page.getByRole('button', { name: /^(Play|놀이하기)$/ });
  const back = page.getByRole('button', { name: /^(Go back|뒤로 가기)$/ });
  // 방에는 놀이하기와 뒤로가 같이 있고, 첫 놀이 화면에는 뒤로만 있다.
  await back.or(play).first().waitFor({ state: 'visible' });
  if (!(await play.isVisible())) await back.click();
  await expect(play).toBeVisible();
}

// 큰 지도에서 마을 고르기 (놀이하기 버튼 다음): 마을을 누르면 루루가 대문까지 걸어가 바로 놀이 고르기 화면이 열린다
export async function goToRegion(page: Page, regionName: RegExp | string) {
  await page.locator('[data-world]').getByRole('button', { name: regionName }).click();
  await expect(page.locator('[data-hall]')).toBeVisible({ timeout: 15_000 });
}

// 놀이 고르기에서 큰 지도로 (그 마을 대문 앞에 선다)
export async function listBackToMap(page: Page) {
  await page.getByRole('button', { name: /^(Go back|뒤로 가기)$/ }).click();
  await expect(page.locator('[data-world]')).toBeVisible();
}

// 놀이 하나를 빠르게 끝까지: 만져 보기에서 tapLabel 을 모두 누르고, 예상은 첫 번째, 해 보기는 right 를 고른다
export async function playLesson(page: Page, title: RegExp, tapLabel: string, right: string) {
  await page.getByRole('button', { name: title }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const item = page.getByRole('button', { name: tapLabel });
  while (await item.count()) await item.first().click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button').first().click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: right, exact: true }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
}

// '사과 세기' 놀이를 처음부터 끝까지 (예상은 첫 선택지, 해 보기는 정답). play: 몇 번째 판인지 (0 = 처음)
export async function playCountingApples(page: Page, fromMenu = true, play = 0) {
  const { boost, recent } = await savedStats(page, 'counting1', play);
  const { firstPredict, apply, lesson } = answersFor('counting1', play, boost, recent);
  if (fromMenu) await page.getByRole('button', { name: /Counting Apples/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const apple = page.getByRole('button', { name: 'Count this one' });
  while (await apple.count()) await apple.first().click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: firstPredict, exact: true }).click();
  await waitLastButtonEnabled(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: apply, exact: true }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  // 보상 화면에 나올 칭찬 (예상이 맞았는지에 따라 달라진다)
  const key = praiseFor({ wrongTries: 0, assisted: false, guessRight: firstPredict === String(answerOf(lesson.predict)), counting: true, play });
  return en.reward[key.slice('reward.'.length) as keyof typeof en.reward] as string;
}

// 저장된 놀이 기록의 도전 단계와 최근 문제. 앞 판의 기록이 저장될 때까지(끝낸 횟수가 play 가 될 때까지) 기다린다
export async function savedStats(page: Page, id: LessonId, play = 0): Promise<{ boost: number; recent: string[] }> {
  if (play > 0)
    await page.waitForFunction(
      ([lessonId, n]) => (JSON.parse(localStorage.getItem('mathTown.save') ?? '{}')?.game?.lessonStats?.[lessonId]?.plays ?? 0) >= n,
      [id, play] as const,
    );
  return page.evaluate((lessonId) => {
    const s = JSON.parse(localStorage.getItem('mathTown.save') ?? '{}')?.game?.lessonStats?.[lessonId];
    return { boost: s?.boost ?? 0, recent: s?.recent ?? [] };
  }, id);
}

// 이미 골라 본 답: 흐리지 않은 크림색 단추에 진한 갈색 글자, 그리고 ✕ (벌이 아니라 골라 봤다는 표시)
export async function expectTried(button: Locator) {
  await expect(button).toBeDisabled();
  await expect(button.locator('[data-tried-mark]')).toBeVisible();
  await expect
    .poll(() =>
      button.evaluate((el) => {
        let opacity = 1;
        for (let e: Element | null = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
        const s = getComputedStyle(el);
        return { opacity, background: s.backgroundColor, color: s.color };
      }),
    )
    .toEqual({ opacity: 1, background: 'rgb(255, 245, 223)', color: 'rgb(89, 72, 60)' });
}
