import type { Page } from '@playwright/test';
export const SIZES = [[390, 844], [390, 664], [375, 553], [320, 568], [360, 740], [667, 331], [844, 390], [820, 1180]] as const;
// 지금 화면의 누를 수 있는 것들: 크기와 가장 가까운 이웃까지의 틈
export const tapSizes = (page: Page) =>
  page.evaluate(() => {
    const modal = [...document.querySelectorAll('[aria-modal="true"]')].filter((d) => d.getClientRects().length).at(-1);
    const vis = (e: Element) => e.getClientRects().length > 0 && e.checkVisibility({ opacityProperty: true });
    const list = [...(modal ?? document).querySelectorAll<HTMLElement>('button:not(:disabled), [role="button"], [role="slider"]')].filter(vis).filter((e) => !e.closest('[data-trail]'));
    const key = (b: Element) => {
      const d = [...b.attributes].find((a) => a.name.startsWith('data-') && !/pressed|locked/.test(a.name))?.name;
      if (d) return d;
      if (b.closest('header')) return 'header';
      if (b.closest('[role=group]')) return 'choice';
      const p = b.closest('[data-play-board]') ? 'board:' : '';
      return p + (b.getAttribute('aria-label') || b.textContent || '').trim().replace(/[\d\s]+/g, '').slice(0, 14);
    };
    const all = list.map((b) => ({ k: key(b), r: b.getBoundingClientRect(), head: !modal && (!b.closest('main') || !!b.closest('header') || b.matches('[data-read-aloud]')) }));
    const sh = document.querySelector('[data-shrink]')?.getAttribute('data-shrink') ?? '1';
    const bd = document.querySelector('[data-play-board]');
    const info = bd ? `${sh} ${bd.clientWidth}x${bd.clientHeight} scroll ${bd.scrollHeight - bd.clientHeight} 물건 ${bd.querySelectorAll('[data-scene] button:not(:disabled)').length} ${bd.querySelector('[data-scene] [data-count]') ? 'hands' : ''}` : '';
    const out: Record<string, { n: number; w: number; h: number; gap: number; by: string; out: number }> = {};
    for (const a of all) {
      if (a.head) continue;
      let gap = 999, by = '';
      for (const b of all) {
        if (a === b) continue;
        const x = Math.max(a.r.left, b.r.left) - Math.min(a.r.right, b.r.right);
        const y = Math.max(a.r.top, b.r.top) - Math.min(a.r.bottom, b.r.bottom);
        const g = x > 0 && y > 0 ? Math.hypot(x, y) : Math.max(x, y);
        if (g < gap) [gap, by] = [g, b.k];
      }
      const o = (out[a.k] ??= { n: 0, w: 999, h: 999, gap: 999, by: '', out: 0 });
      o.n++;
      o.w = Math.min(o.w, Math.round(a.r.width * 10) / 10);
      o.h = Math.min(o.h, Math.round(a.r.height * 10) / 10);
      if (gap < o.gap) [o.gap, o.by] = [Math.round(gap * 10) / 10, by];
      if (a.r.bottom > innerHeight + 1 || a.r.right > innerWidth + 1 || a.r.top < -1 || a.r.left < -1) o.out++;
    }
    return { info, out };
  });
const sig = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('main button:not(:disabled), [aria-modal] button, main [role=button]')].filter((b) => b.getClientRects().length).map((b) => `${[...b.attributes].map((a) => a.name).join()}|${b.getAttribute('class')}|${b.parentElement?.getAttribute('class')}`).sort().join('\n') + `#${document.querySelectorAll('main button').length}`);
export async function look(page: Page, screen: string, seen?: Set<string>) {
  const s = await sig(page);
  if (seen?.has(s)) return;
  seen?.add(s);
  const keep = page.viewportSize()!;
  const row: Record<string, unknown> = {};
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(130);
    row[`${width}x${height}`] = await tapSizes(page);
  }
  await page.setViewportSize(keep);
  console.log(`[칸] ${JSON.stringify({ screen, row })}`);
}
export async function along(page: Page, screen: string, ms: number, leave: string[], most = 14) {
  const seen = new Set<string>();
  let s = 20270102;
  for (const end = Date.now() + ms; Date.now() < end && seen.size < most; ) {
    await look(page, screen, seen);
    s = (s * 1103515245 + 12345) % 2147483648;
    const ok = await page.evaluate(({ pick, leave }) => {
      const top = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
      const list = [...(top ?? document).querySelectorAll<HTMLButtonElement>(top ? 'button:not([disabled])' : 'main button:not([disabled])')].filter((b) => b.getClientRects().length > 0 && !leave.includes(b.getAttribute('aria-label') || b.innerText.trim()) && !b.closest('header, [data-trail]') && !b.matches('[data-read-aloud]'));
      if (!list.length) return false;
      list[Math.floor(pick * list.length)].click();
      return true;
    }, { pick: s / 2147483648, leave });
    await page.waitForTimeout(ok ? 80 : 150);
  }
}
