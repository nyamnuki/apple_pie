import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { startApp, seed } from './helpers';

// 홈 화면 설치 정보와 인터넷 없이 실행 (서비스 워커는 이 파일에서만 켠다)
test.use({ serviceWorkers: 'allow' });

// 이 테스트만의 서버: 끄면 정말로 연결이 끊긴다. (브라우저의 '오프라인 흉내'는 WebKit 에서 서비스 워커까지 막아 버린다)
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
async function ownSite() {
  let deployed = false; // 새 버전이 올라갔는지: 첫 화면이 가리키는 코드 주소와 서비스 워커가 달라진다
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url!, 'http://x').pathname));
    const edit = (body: Buffer) => {
      if (!deployed) return body;
      if (path === '/') return body.toString().replace(/src=".\/assets\/(index-[^"]+\.js)"/, 'src="./assets/../assets/$1"'); // 같은 파일이지만 적힌 주소가 다르다
      return path === '/sw.js' ? body.toString().replace("'math-town-' + \"", "'math-town-' + \"new-") : body;
    };
    readFile(join(DIST, path.endsWith('/') ? `${path}index.html` : path)).then(edit).then(
      (body) => res.writeHead(200, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream' }).end(body),
      () => res.writeHead(404).end(),
    );
  });
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    deploy: () => { deployed = true; },
    stop: () => new Promise<void>((ok) => { server.close(() => ok()); server.closeAllConnections(); }),
  };
}

test('홈 화면에 설치할 수 있는 정보(이름·아이콘)가 있다', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: '셈셈마을', short_name: '셈셈마을', display: 'standalone', start_url: './' });
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', '셈셈마을');
  for (const icon of manifest.icons) {
    const res = await request.get(icon.src);
    expect(res.ok(), icon.src).toBe(true);
    expect(res.headers()['content-type']).toContain('image/png');
  }
  expect((await request.get(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href') as string)).ok()).toBe(true);
});

test('영어를 저장하면 설치 이름은 Math Town', async ({ page, context, request }) => {
  await seed(context, { locale: 'en' });
  await page.goto('/');
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Math Town');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toContain('manifest.en.webmanifest');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Math Town', short_name: 'Math Town' });
});

test('한 번 열고 나면 인터넷이 끊겨도 앱이 열리고 놀 수 있다', async ({ page }) => {
  const site = await ownSite();
  await page.goto(`${site.url}/`);
  // 서비스 워커가 파일을 모두 내려받고 이 화면을 맡을 때까지 기다린다
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await site.stop(); // 인터넷이 끊긴다
  await page.reload();
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Acorn Village/ }).click();
  await page.getByRole('button', { name: /Counting Apples/ }).click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  // 글꼴도 앱 안에 있어 인터넷 없이 같은 글꼴로 보인다 (예전에는 Google 에서 받아 끊기면 기기 글꼴로 바뀌었다)
  await expect.poll(() => page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Nunito' && f.status === 'loaded'); })).toBe(true);
});

// ===== 녹음한 목소리 =====
const clips = Object.values(JSON.parse(readFileSync(new URL('../src/data/voice/ko.json', import.meta.url), 'utf8')) as Record<string, string>);
const controlled = async (page: Page, url = '') => {
  await page.goto(`${url}/`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
};
const get = (page: Page, file: string, range?: string) =>
  page.evaluate(
    async ([url, r]) => {
      const res = await fetch(url, r ? { headers: { Range: r } } : undefined);
      const bytes = new Uint8Array(await res.arrayBuffer());
      return { status: res.status, size: bytes.length, head: [...bytes.slice(0, 4)], range: res.headers.get('content-range'), type: res.headers.get('content-type') };
    },
    [`./voice/ko/${file}`, range ?? ''] as const,
  );

test('목소리 파일의 한 부분만 달라고 하면 그 부분만 준다 (아이폰 사파리의 소리 재생기)', async ({ page }) => {
  await controlled(page);
  // 처음 받는 파일도, 받아 둔 파일도 같다
  for (let i = 0; i < 2; i++) {
    const probe = await get(page, clips[0], 'bytes=0-1');
    expect(probe).toMatchObject({ status: 206, size: 2 });
    expect(probe.type).toContain('audio/');
    const total = Number(probe.range!.split('/')[1]);
    expect(probe.range).toBe(`bytes 0-1/${total}`);
    const whole = await get(page, clips[0]);
    expect(whole).toMatchObject({ status: 200, size: total });
    expect(await get(page, clips[0], 'bytes=0-')).toMatchObject({ status: 206, size: total, head: whole.head });
    expect(await get(page, clips[0], `bytes=${total - 5}-${total + 100}`)).toMatchObject({ status: 206, size: 5, range: `bytes ${total - 5}-${total - 1}/${total}` });
  }
});

test('한 번 들은 목소리는 인터넷이 끊겨도, 새 버전이 나와도 남아 있다', async ({ page }) => {
  const site = await ownSite();
  // 옛 버전이 받아 둔 목소리와 다른 파일이 있는 휴대폰.
  // 테스트 브라우저는 저장한 것을 메모리에만 두고, WebKit 은 그 칸을 연 화면이 하나도 없으면 비워 버린다.
  // 진짜 휴대폰은 디스크에 남으므로, 여기서는 칸을 연 화면을 하나 켜 둔다
  const holder = await page.context().newPage();
  await holder.goto(`${site.url}/manifest.webmanifest`);
  await holder.evaluate(async (file) => {
    const old = await caches.open('math-town-old');
    await old.add(`/voice/ko/${file}`);
    await old.add('/manifest.webmanifest');
    (window as unknown as { keep: Cache }).keep = old;
  }, clips[1]);
  await controlled(page, site.url);
  await expect.poll(() => page.evaluate(() => caches.has('math-town-old'))).toBe(false);
  await get(page, clips[2], 'bytes=0-1');
  // 목소리 칸에 둘 다 담겨 있다
  const kept = () => page.evaluate(async () => (await (await caches.open('math-voice')).keys()).map((r) => r.url.split('/').pop()).sort());
  await expect.poll(kept).toEqual([clips[1], clips[2]].sort());

  await site.stop(); // 인터넷이 끊긴다
  expect(await get(page, clips[1])).toMatchObject({ status: 200 }); // 옛 버전에서 옮겨 온 것
  expect(await get(page, clips[2], 'bytes=0-')).toMatchObject({ status: 206 }); // 부분만 달라고 해도 통째로 받아 두었다
  // 재생기로도 끝까지 소리가 난다
  const played = await page.evaluate(
    (url) =>
      new Promise<string>((ok) => {
        const a = new Audio(url);
        a.muted = true;
        a.onended = () => ok('ended');
        a.onerror = () => ok(`error ${a.error?.code}`);
        a.play().catch((e: Error) => ok(e.name));
      }),
    `./voice/ko/${clips[2]}`,
  );
  expect(played).toBe('ended');
});

test('켜 둔 앱: 오랜만에 돌아오면 새 버전을 받고, 놀이 중이 아닐 때 다시 연다', async ({ page }) => {
  const site = await ownSite();
  await controlled(page, site.url);
  const version = () => page.evaluate(() => document.querySelector('script[type="module"]')!.getAttribute('src')!.includes('/../'));
  await startApp(page);
  await page.getByRole('button', { name: 'Play' }).click(); // 지도
  expect(await version()).toBe(false);
  site.deploy();
  // 앱을 두고 한 시간 뒤에 돌아왔다
  await page.evaluate(() => {
    const see = (state: string) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    see('hidden');
    const real = Date.now;
    Date.now = () => real() + 60 * 60_000;
    see('visible');
  });
  // 실패하면 어디서 멈췄는지 알 수 있게 서비스 워커와 저장 칸의 모습도 함께 본다
  const look = () =>
    page
      .evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        const src = document.querySelector('script[type="module"]')!.getAttribute('src')!;
        return `${src.includes('/../') ? 'new' : 'old'} trail=${document.querySelector('[data-trail]')?.getAttribute('data-trail')} worker=${r?.installing?.state}/${r?.waiting?.state}/${r?.active?.state} caches=${(await caches.keys()).join()}`;
      })
      .catch((e: Error) => e.message);
  await expect.poll(look, { timeout: 30_000 }).toMatch(/^new /);
  // 새로 연 앱은 되풀이해서 다시 열리지 않는다
  await page.evaluate(() => ((window as unknown as { same: boolean }).same = true));
  await startApp(page);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  await site.stop();
});

test('새 버전을 설치할 때 내용이 그대로인 파일은 다시 받지 않고 옛 칸에서 옮긴다', async ({ page }) => {
  const site = await ownSite();
  const holder = await page.context().newPage(); // 위 테스트처럼 칸을 연 화면을 하나 켜 둔다
  await holder.goto(`${site.url}/manifest.webmanifest`);
  await holder.evaluate(async () => {
    const files = JSON.parse(/const FILES = (\{.*?\});/.exec(await (await fetch('/sw.js')).text())![1]) as Record<string, string>;
    const old = await caches.open('math-town-old');
    // 이름표가 같은 파일과 다른 파일을 하나씩. 옮긴 것인지 알아보려고 내용에 표시를 해 둔다
    await old.put('/icons/icon-192.png', new Response('옛 칸'));
    await old.put('/icons/icon-512.png', new Response('옛 칸'));
    await old.put('/__files', new Response(JSON.stringify({ ...files, './icons/icon-512.png': '다른 내용' })));
    (window as unknown as { keep: Cache }).keep = old;
  });
  await controlled(page, site.url);
  await expect.poll(() => page.evaluate(() => caches.has('math-town-old'))).toBe(false);
  const stored = (path: string) => page.evaluate(async (p) => (await (await caches.match(p))!.text()).slice(0, 10), path);
  expect(await stored('/icons/icon-192.png')).toBe('옛 칸');
  expect(await stored('/icons/icon-512.png')).toContain('PNG');
  await site.stop();
});
