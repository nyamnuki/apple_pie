import type { Page } from '@playwright/test';

// 지금 화면의 누를 수 있는 단추를 하나씩 눌린 모습으로 바꿔 보고, 눌린 모습이 다르거나 누르면서 무엇이 어긋나는 곳을 모은다 (src/styles/index.css '눌린 느낌').
// 손가락 대신 눌린 표시(data-pressed, :active 와 똑같이 그려진다)를 붙였다 뗀다: 정말 누르지는 않으므로 놀이가 나아가지 않는다.
export const pressTrouble = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out = new Set<string>();
    const calm = document.documentElement.hasAttribute('data-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 재는 동안에는 천천히 바뀌는 것과 움직이는 그림을 멈춘다
    const still = document.createElement('style');
    still.textContent = '*, *::before, *::after { transition: none !important; animation-play-state: paused !important; }';
    document.head.append(still);
    const modal = [...document.querySelectorAll('[aria-modal="true"]')].filter((d) => d.getClientRects().length).at(-1);
    const all = [...document.querySelectorAll<HTMLElement | SVGElement>('body *')].filter((e) => !(e instanceof SVGElement && e.ownerSVGElement));
    const rings = (s: string) => (s.match(/(?:rgba?\([^)]*\)|#\w+) 0px 0px 0px [1-9][\d.]*px(?! inset)/g) ?? []).filter((r) => !/, 0\)/.test(r));
    for (const b of (modal ?? document).querySelectorAll<HTMLButtonElement>('button:not(:disabled)')) {
      const was = b.getBoundingClientRect();
      if (!was.width || !b.checkVisibility()) continue;
      const name = `${(b.getAttribute('aria-label') || b.innerText || b.outerHTML).trim().slice(0, 20)} ${Math.round(was.width)}x${Math.round(was.height)}`;
      const bad = (what: string) => out.add(`${what}: ${name}`);
      const around = [b, ...all.filter((e) => b.contains(e) && e !== b), ...all.filter((e) => !b.contains(e))];
      const inside = around.filter((e) => b.contains(e)).length;
      const scale = b.offsetHeight ? was.height / b.offsetHeight : 1; // 자리가 좁아 통째로 줄인 놀이판에서는 내려앉는 것도 줄어든다
      const before = around.map((e) => e.getBoundingClientRect());
      const ring = rings(getComputedStyle(b).boxShadow);
      const holders: { e: HTMLElement; w: number; h: number; r: DOMRect }[] = [];
      for (let e = b.parentElement; e; e = e.parentElement) if (getComputedStyle(e).overflowY !== 'visible') holders.push({ e, w: e.scrollWidth, h: e.scrollHeight, r: e.getBoundingClientRect() });
      // 누르는 자리: 위아래 끝과 가운데. 처음부터 다른 것에 덮였거나 화면 밖인 곳은 뺀다
      const spots = [[0.5, 1], [0.25, 1], [0.75, 1], [0.5, was.height - 1], [0.5, was.height / 2]].map(([x, y]) => [was.left + was.width * x, was.top + y] as const);
      const on = (at: readonly [number, number]) => b.contains(document.elementFromPoint(at[0], at[1]));
      const open = spots.filter(on);

      b.setAttribute('data-pressed', '');
      const s = getComputedStyle(b);
      const quiet = b.classList.contains('press-none');
      const fixed = calm || b.classList.contains('tap');
      const drop = fixed ? 0 : b.classList.contains('pixel-btn') ? 5 : 4;
      if (s.filter !== 'brightness(0.88)') bad(`어두워지지 않음 ${s.filter}`);
      if (s.translate !== (drop ? `0px ${drop}px` : 'none')) bad(`내려앉는 만큼이 다름 ${s.translate}`);
      const shade = b.querySelector('.tap-face') ?? b;
      if (!quiet && !getComputedStyle(shade).boxShadow.includes('inset')) bad('안쪽 그늘이 없음');
      const kept = rings(s.boxShadow);
      if (!quiet && ring.some((r) => !kept.includes(r))) bad('고른 표시가 사라짐');
      around.forEach((e, i) => {
        const [p, q] = [before[i], e.getBoundingClientRect()];
        if (!p.width && !p.height) return; // 이 화면에서는 숨은 것
        const down = i < inside ? drop * scale : 0;
        if (Math.abs(q.left - p.left) > 0.6 || Math.abs(q.top - p.top - down) > 0.6 || Math.abs(q.width - p.width) > 0.6 || Math.abs(q.height - p.height) > 0.6)
          bad(`${i < inside ? '단추 안의 것이 따로 움직임' : '다른 것이 밀림'} ${e.tagName}.${(e.getAttribute('class') ?? '').slice(0, 30)} ${Math.round(q.left - p.left)},${Math.round(q.top - p.top)}`);
      });
      for (const { e, w, h, r } of holders) {
        if (/auto|scroll/.test(getComputedStyle(e).overflowY) && (e.scrollWidth !== w || (e.scrollHeight > e.clientHeight && h <= e.clientHeight))) bad('없던 밀기가 생김');
        if (was.bottom <= r.bottom + 0.5 && was.bottom + drop > r.bottom + 1.5) bad(`아래가 잘림 ${Math.round(was.bottom + drop - r.bottom)}`);
      }
      if (!open.every(on)) bad('누르던 자리가 단추 밖이 됨');
      b.removeAttribute('data-pressed');
    }
    still.remove();
    return [...out];
  });
