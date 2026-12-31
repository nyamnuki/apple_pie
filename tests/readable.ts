import type { Page } from '@playwright/test';

// 글씨가 배경 위에서 또렷한지 재기 (WCAG 명도 대비).
// 색 이름으로 셈하지 않고 화면에 실제로 그려진 점(픽셀)으로 잰다: 화면을 두 번 찍는다. 한 번은 그대로, 한 번은 글씨만 투명하게.
// 두 사진에서 달라진 점이 글씨이고, 투명하게 했을 때 그 자리에 있던 색이 바로 뒤 배경이다.
// 그래서 그림·번짐·종이 결 위의 글씨, 반투명한 단추, 흐려진 단추도 눈에 보이는 그대로 잰다.

export interface Reading {
  text: string;
  size: number; // 화면에 그려진 글씨 크기 (px)
  ratio: number;
  need: number; // 보통 글씨 4.5, 큰 글씨 3
  ink: string;
  paper: string;
  where: string; // 글씨가 든 칸의 class (고칠 곳 찾기)
}

interface Spot {
  text: string;
  size: number;
  big: boolean;
  where: string;
  sig: string;
  rects: [number, number, number, number][];
}

const HIDE = `*, *::before, *::after { -webkit-text-fill-color: transparent !important; transition: none !important; }
svg text, svg text * { fill: transparent !important; }`;

// 화면에 보이는 글씨들
const spots = (page: Page): Promise<Spot[]> =>
  page.evaluate(() => {
    const found: Spot[] = [];
    interface Spot { text: string; size: number; big: boolean; where: string; sig: string; rects: [number, number, number, number][] }
    const cls = (e: Element | null) => (e?.getAttribute('class') ?? '').trim();
    // 창이 떠 있으면 창 안의 글씨만 (뒤는 일부러 어둡다)
    const dialogs = [...document.querySelectorAll('[aria-modal="true"]')].filter((d) => d.getClientRects().length > 0);
    const root = dialogs.at(-1) ?? document.body;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode;
      const text = (node.textContent ?? '').trim();
      const el = node.parentElement;
      if (!el || !/[\p{L}\p{N}?!+×÷=<>−-]/u.test(text) || el.closest('.sr-only, script, style, noscript')) continue;
      if (el.closest('[data-stamped="false"]')) continue; // 아직 안 해 본 덤 놀이의 옅은 그림 속 숫자: 읽을 글이 아니라 그림이다
      const s = getComputedStyle(el);
      if (s.visibility !== 'visible' || !el.checkVisibility({ opacityProperty: true })) continue; // 접힌 칸(details) 속 글씨와 일부러 아직 안 보이는 글씨(opacity 0)도 뺀다
      // 글씨가 보이는 칸: 화면과, 넘친 것을 자르는 바깥 칸들 안쪽만
      let [l, t, r, b] = [0, 0, innerWidth, innerHeight];
      for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
        const o = getComputedStyle(e);
        if (e.tagName === 'svg' || (o.overflowX === 'visible' && o.overflowY === 'visible')) continue;
        const c = e.getBoundingClientRect();
        [l, t, r, b] = [Math.max(l, c.left), Math.max(t, c.top), Math.min(r, c.right), Math.min(b, c.bottom)];
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()]
        .map((c) => [Math.max(l, c.left), Math.max(t, c.top), Math.min(r, c.right), Math.min(b, c.bottom)] as [number, number, number, number])
        .filter(([x0, y0, x1, y1]) => x1 - x0 > 3 && y1 - y0 > 3);
      if (!rects.length) continue;
      const m = el instanceof SVGGraphicsElement ? el.getScreenCTM() : null;
      const html = el as HTMLElement;
      const scale = m ? Math.hypot(m.a, m.b) : html.offsetHeight ? html.getBoundingClientRect().height / html.offsetHeight : 1;
      const size = parseFloat(s.fontSize) * (scale > 0.2 && scale < 5 ? scale : 1);
      const bold = Number(s.fontWeight) >= 700;
      const sig = [el.tagName, cls(el), s.color, s.fill, cls(el.parentElement), cls(el.parentElement?.parentElement ?? null), cls(el.closest('button')), el.closest('button')?.disabled ?? ''].join('|');
      found.push({ text: text.slice(0, 24), size: Math.round(size * 10) / 10, big: size >= 24 || (bold && size >= 18.66), where: `${el.tagName.toLowerCase()} ${cls(el) || `(${cls(el.closest('[class]'))})`}`.slice(0, 160), sig, rects });
    }
    return found;
  });

const shot = async (page: Page) => (await page.screenshot({ scale: 'device', caret: 'hide' })).toString('base64');

async function measure(page: Page, list: Spot[]): Promise<Reading[]> {
  const drawn = await shot(page);
  const style = await page.addStyleTag({ content: HIDE });
  const bare = await shot(page);
  await style.evaluate((e) => (e as HTMLStyleElement).remove());
  return page.evaluate(
    async ({ list, drawn, bare }) => {
      const pixels = async (b64: string) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [bitmap.width, bitmap.height];
        const g = canvas.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(bitmap, 0, 0);
        return g.getImageData(0, 0, bitmap.width, bitmap.height);
      };
      const [A, B] = [await pixels(drawn), await pixels(bare)];
      const k = A.width / innerWidth;
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const light = (d: Uint8ClampedArray, i: number) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      const hex = (d: Uint8ClampedArray, i: number) => `#${[0, 1, 2].map((c) => d[i + c].toString(16).padStart(2, '0')).join('')}`;
      return list.map((s) => {
        const at: [number, number][] = []; // [달라진 정도, 자리]
        let most = 0;
        for (const [x0, y0, x1, y1] of s.rects)
          for (let y = Math.ceil(y0 * k); y < Math.min(A.height, Math.floor(y1 * k)); y++)
            for (let x = Math.ceil(x0 * k); x < Math.min(A.width, Math.floor(x1 * k)); x++) {
              const i = (y * A.width + x) * 4;
              const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
              if (d > 12) at.push([d, i]);
              most = Math.max(most, d);
            }
        // 글자 가장자리는 배경과 섞여 옅다: 가장 진하게 칠해진 점들만 (글자 획의 한가운데)
        const core = at
          .filter(([d]) => d >= most * 0.92)
          .map(([, i]) => {
            const [a, b] = [light(A.data, i), light(B.data, i)];
            return { i, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
          })
          .sort((p, q) => p.ratio - q.ratio);
        const mid = core[core.length >> 1];
        return {
          text: s.text,
          size: s.size,
          need: s.big ? 3 : 4.5,
          ratio: mid ? Math.round(mid.ratio * 100) / 100 : 0, // 0: 달라진 점이 없다 (그림 뒤에 가려졌거나 배경과 같은 색)
          ink: mid ? hex(A.data, mid.i) : '',
          paper: mid ? hex(B.data, mid.i) : '',
          where: s.where,
        };
      });
    },
    { list, drawn, bare },
  );
}

// 종이 결 무늬와 그림 압축 때문에 생기는 아주 작은 차이
const SLACK = 0.05;
// 한 점도 안 보이는 글씨(0)도 흐린 것으로 친다: 처음 화면의 저장 안내가 배경 그림 뒤에 통째로 가려져 있던 것을 이렇게 찾았다 (2026-12-30)
const faint = (r: Reading) => r.ratio < r.need - SLACK;

// 지금 화면에서 흐린 글씨. seen 을 주면 이미 잰 모습의 글씨만 있을 때는 건너뛴다 (같은 놀이를 이어서 볼 때)
export async function faintText(page: Page, screen: string, seen?: Set<string>): Promise<string[]> {
  const list = await spots(page);
  const fresh = seen ? list.filter((s) => !seen.has(s.sig)) : list;
  if (!fresh.length) return [];
  let readings = await measure(page, fresh);
  // 막 바뀌는 중이었을 수 있다: 조금 뒤에 다시 재서 나은 쪽을
  if (readings.some(faint)) {
    await page.waitForTimeout(350);
    const now = await spots(page);
    const again = await measure(page, now.filter((s) => fresh.some((f) => f.sig === s.sig)));
    readings = again;
  }
  fresh.forEach((s) => seen?.add(s.sig));
  for (const r of readings) if (r.ratio < 4.5) console.info(`[글씨 대비] ${screen} | ${r.ratio} (기준 ${r.need}) | ${r.size}px | ${r.ink} / ${r.paper} | ${r.text} | ${r.where}`);
  return [...new Set(readings.filter(faint).map((r) => `${screen}: '${r.text}' ${r.ratio} < ${r.need} (${r.size}px, ${r.ink} / ${r.paper}) ${r.where}`))];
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
