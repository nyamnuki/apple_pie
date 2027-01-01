import type { Page } from '@playwright/test';
import { pressTrouble } from './press';
const SIZES = [[390, 844], [320, 568], [667, 331], [820, 1180]] as const;
let count = 0;
export async function faintText(page: Page, screen: string, seen?: Set<string>): Promise<string[]> {
  const sigs = await page.evaluate(() => [...document.querySelectorAll('button:not(:disabled)')].filter((b) => b.getClientRects().length).map((b) => `${b.getAttribute('class')}|${b.parentElement?.getAttribute('class')}`));
  if (seen && !sigs.some((s) => !seen.has(s))) return [];
  sigs.forEach((s) => seen?.add(s));
  const keep = page.viewportSize()!;
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    await page.evaluate(() => document.documentElement.removeAttribute('data-reduce-motion'));
    const bad = await pressTrouble(page);
    count += 1;
    console.log(`[눌림] ${JSON.stringify({ screen, size: `${width}x${height}`, n: sigs.length, bad })}`);
  }
  await page.evaluate(() => document.documentElement.setAttribute('data-reduce-motion', ''));
  await page.setViewportSize(keep);
  return [];
}

// 단추를 이것저것 눌러 가며, 처음 보는 모습의 글씨가 나올 때마다 잰다 (틀린 답, 고른 답, 힌트, 다 푼 화면…)
export async function faintAlong(page: Page, screen: string, opts: { ms: number; leave: string[]; seed?: number; within?: string }): Promise<string[]> {
  const seen = new Set<string>();
  const found = new Set<string>();
  let s = opts.seed ?? 20261229;
  const end = Date.now() + opts.ms;
  let presses = 0;
  while (Date.now() < end) {
    for (const x of await faintText(page, screen, seen)) found.add(x);
    s = (s * 1103515245 + 12345) % 2147483648;
    const pressed = await page.evaluate(
      ({ pick, leave, within }) => {
        const top = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
        const list = [...(top ?? document).querySelectorAll<HTMLButtonElement>(top ? 'button:not([disabled])' : within)].filter((b) => b.getClientRects().length > 0 && !leave.includes(b.getAttribute('aria-label') || b.innerText.trim()) && (b.matches('[data-read-aloud]') || !b.closest('header, [data-trail]')));
        if (!list.length) return false;
        list[Math.floor(pick * list.length)].click();
        return true;
      },
      { pick: s / 2147483648, leave: opts.leave, within: opts.within ?? 'main button:not([disabled])' },
    );
    if (pressed) presses += 1;
    await page.waitForTimeout(pressed ? 70 : 150);
  }
  console.info(`[글씨 대비] ${screen}: 누른 횟수 ${presses}, 잰 모습 ${seen.size}`);
  return [...found];
}
