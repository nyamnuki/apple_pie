import type { Page } from '@playwright/test';

export type Mark = 'right' | 'again' | 'together';

// 놀이의 단추를 마구 누르다가, 답 표시(AnswerMark.tsx)가 바뀌어 아직 못 본 것이 나오면 멈추고 그 이름을 돌려준다. 끝내 안 나오면 null.
// 힌트·소리·머리말 단추와 leave 의 이름은 누르지 않는다 (힌트를 누르면 틀린 것과 헷갈린다)
export const nextMark = (page: Page, seen: Mark[], leave: string[], ms = 25_000) =>
  page.evaluate(
    async ({ seen, leave, ms }) => {
      const w = window as unknown as { __s?: number };
      const rand = () => (w.__s = ((w.__s ?? 20270101) * 1103515245 + 12345) % 2147483648) / 2147483648;
      const mark = () => document.querySelector('[data-answer-mark]')?.getAttribute('data-answer-mark') as 'right' | 'again' | 'together' | undefined;
      const end = performance.now() + ms;
      while (performance.now() < end) {
        const list = [...document.querySelectorAll<HTMLButtonElement>('main button:not([disabled])')].filter(
          (b) => b.getClientRects().length > 0 && !b.matches('[data-hint-button], [data-read-aloud]') && !b.closest('header, [data-trail], [role="dialog"]') && !leave.includes(b.getAttribute('aria-label') || b.innerText.trim()),
        );
        if (list.length > 0) list[Math.floor(rand() * list.length)].click();
        await new Promise((r) => setTimeout(r, list.length > 0 ? 30 : 60));
        const now = mark();
        if (now && !seen.includes(now)) return now;
      }
      return null;
    },
    { seen, leave, ms },
  );

// 표시가 말풍선의 글, 다른 단추, 줄의 글을 가리거나 화면 밖으로 나가는 곳
export const markTrouble = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const mark = document.querySelector('[data-answer-mark]');
    if (!mark) return ['표시가 없다'];
    const m = mark.getBoundingClientRect();
    if (!m.width) return ['표시가 숨었다'];
    if (m.left < 0 || m.top < 0 || m.right > innerWidth || m.bottom > innerHeight) out.push(`화면 밖 ${Math.round(m.left)},${Math.round(m.top)}`);
    const hit = (r: DOMRect, what: string) => {
      const x = Math.min(r.right, m.right) - Math.max(r.left, m.left);
      const y = Math.min(r.bottom, m.bottom) - Math.max(r.top, m.top);
      // 동그라미라서 네 귀퉁이는 비어 있다: 가운데에서 글 상자까지가 반지름보다 가까울 때만
      const dx = Math.max(r.left - (m.left + m.width / 2), m.left + m.width / 2 - r.right, 0);
      const dy = Math.max(r.top - (m.top + m.height / 2), m.top + m.height / 2 - r.bottom, 0);
      if (x > 1 && y > 1 && Math.hypot(dx, dy) < m.width / 2 - 1) out.push(`${what} ${Math.round(x)}x${Math.round(y)}`);
    };
    for (const b of document.querySelectorAll('main button')) hit(b.getBoundingClientRect(), `단추 ${(b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 14)}`);
    const walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement!;
      if (el.closest('button, .sr-only') || !walk.currentNode.textContent!.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      for (const r of range.getClientRects()) hit(r as DOMRect, `글 ${walk.currentNode.textContent!.trim().slice(0, 14)}`);
    }
    return out;
  });
