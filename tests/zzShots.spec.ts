import { test, type Page } from '@playwright/test';
import { makeSave, seed, startApp } from './helpers';
import { GAMES, OPEN, openBonus } from './bonusGames';
import { LESSONS } from '../src/data/math/lessons';
test.use({ deviceScaleFactor: 2 });
const V = process.env.VARIANT ?? 'after';
// 놀이판을 4px 마다 눌러 본 것처럼 (pointerdown 만) 어디가 눌리는지
const reach = (page: Page) => page.evaluate(() => {
  const board = document.querySelector('[data-play-board]')!;
  const bs = [...board.querySelectorAll('button:not(:disabled)')].map((b) => b.getBoundingClientRect());
  const box = { l: Math.min(...bs.map((b) => b.left)), t: Math.min(...bs.map((b) => b.top)), r: Math.max(...bs.map((b) => b.right)), b: Math.max(...bs.map((b) => b.bottom)) };
  const br = board.getBoundingClientRect();
  const hit: [number, number, number][] = [];
  let all = 0, ok = 0;
  for (let y = Math.ceil(br.top) + 2; y < br.bottom - 2; y += 4) for (let x = Math.ceil(br.left) + 2; x < br.right - 2; x += 4) {
    const e = document.elementFromPoint(x, y);
    if (!e || !board.contains(e)) continue;
    const at = { bubbles: true, clientX: x, clientY: y, isPrimary: true, button: 0 };
    e.dispatchEvent(new PointerEvent('pointerdown', at));
    const on = !!e.closest('button') || !!board.querySelector('[data-pressed]');
    e.dispatchEvent(new PointerEvent('pointercancel', at));
    hit.push([x, y, on ? 1 : 0]);
    if (x >= box.l && x <= box.r && y >= box.t && y <= box.b) { all++; if (on) ok++; }
  }
  return { share: Math.round((ok / all) * 100), n: bs.length, size: Math.round(Math.min(...bs.map((b) => Math.min(b.width, b.height))) * 10) / 10, hit };
});
const snap = async (page: Page, id: string) => console.log(`[[SNAP ${V}__${id} ${(await page.screenshot({ type: 'jpeg', quality: 78 })).toString('base64')}]]`);
for (const [id, level, boost] of [['counting1', 'hard', 3], ['counting1', 'normal', 0], ['shapes1', 'normal', 0], ['subtraction1', 'hard', 3], ['subtraction1', 'normal', 0], ['comparing1', 'normal', 0], ['addition1', 'normal', 0], ['skipCount1', 'normal', 0], ['share1', 'normal', 0], ['pairs1', 'normal', 0]] as const)
  for (const [width, height] of [[375, 553], [390, 664], [390, 844], [320, 568], [667, 331]] as const)
    test(`${id} ${level} ${width}x${height}`, async ({ page }) => {
      test.skip(!LESSONS.some((l) => l.id === id));
      await seed(page.context(), { save: makeSave({ completedLessons: LESSONS.map((l) => l.id), lessonStats: { [id]: { plays: 3, firstTry: 3, hints: 0, lastPlayed: '2026-11-01T00:00:00Z', boost } } }), locale: 'ko' });
      await page.context().addInitScript(([id, mathLevel]) => {
        const d = new Date();
        const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        localStorage.setItem('mathTown.dailyPick', JSON.stringify({ date, lessonId: id }));
        localStorage.setItem('mathTown.settings', JSON.stringify({ voice: false, music: false, sound: false, breakMinutes: 0, reduceMotion: true, mathLevel }));
      }, [id, level]);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await startApp(page);
      await page.locator('[data-daily]').click();
      await page.locator('[data-play-board]').waitFor();
      // 힌트를 두 번: 직접 해 보기(모든 놀이에서 물건을 누른다)
      if (id !== 'counting1' && id !== 'subtraction1') for (let i = 0; i < 2; i++) { await page.locator('[data-hint-button]').click(); await page.waitForTimeout(350); }
      await page.waitForTimeout(400);
      const r = await reach(page);
      console.log(`[자리] ${JSON.stringify({ V, id, level, vp: `${width}x${height}`, ...r })}`);
      await snap(page, `${id}-${level}__${width}x${height}`);
    });
for (const g of ['fillBaskets', 'setClock'] as const) for (const [width, height] of [[390, 844], [375, 553], [360, 740], [844, 390], [320, 568]] as const) for (const ts of ['normal', 'xlarge'])
  test(`${g} ${ts} ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await seed(page.context(), { save: makeSave({ completedLessons: OPEN }), locale: 'ko' });
    await openBonus(page, GAMES.find((x) => x.id === g)!, { textSize: ts });
    await page.waitForTimeout(300);
    for (let i = 0; i < 11; i++) await page.evaluate(() => document.querySelectorAll<HTMLButtonElement>('[data-fill-more]:enabled, [data-clock-turn="hour+"]').forEach((b) => b.click()));
    const edge = await page.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll('.play-split button')].map((b) => b.getBoundingClientRect().right)) - innerWidth));
    const over = await page.evaluate(() => [...document.querySelectorAll('.play-split [role=group]')].map((e) => [e.scrollWidth - e.clientWidth, ...[...e.children].map((c) => Math.round(c.getBoundingClientRect().width))].join(',')));
    console.log(`[단추] ${V} ${g} ${ts} ${width}x${height} 오른쪽 끝 ${edge} ${over.join(' | ')}`);
    await snap(page, `${g}${ts === 'normal' ? '' : '-xl'}__${width}x${height}`);
  });
