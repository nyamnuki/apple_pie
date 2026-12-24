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
const spy = (s: string) => s
  .replace("for (const req of await old.keys()) {", "log('keys ' + (await old.keys()).map((r) => r.url + ' ' + r.mode)); for (const req of await old.keys()) { log('req ' + req.url + ' ' + isVoice(req.url));")
  .replace("const res = await old.match(req);", "const res = await old.match(req); log('byReq ' + (res && res.status + ' ' + res.type)); const r2 = await old.match(req.url); log('byUrl ' + (r2 && r2.status)); try { log('size ' + (await r2.clone().arrayBuffer()).byteLength); } catch (e) { log('ab ' + e); }")
  .replace("} catch {\n    // 옮기지", "} catch (e) { log('ERR ' + e);\n    // 옮기지")
  .replace("const VOICE = ", "const L = []; const log = (x) => { L.push(x); }; self.addEventListener('message', (e) => e.source.postMessage(L));\nconst VOICE = ");
async function ownSite() {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url!, 'http://x').pathname));
    readFile(join(DIST, path.endsWith('/') ? `${path}index.html` : path)).then(
      (raw) => { let body: Buffer | string = raw; if (path.endsWith('sw.js')) body = spy(raw.toString()); return res.writeHead(200, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream' }).end(body); },
      () => res.writeHead(404).end(),
    );
  });
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    stop: () => new Promise<void>((ok) => { server.close(() => ok()); server.closeAllConnections(); }),
  };
}


const clips = Object.values(JSON.parse(readFileSync(new URL('../src/data/voice/ko.json', import.meta.url), 'utf8')) as Record<string, string>);
test('diag', async ({ page }) => {
  void startApp; void seed;
  const site = await ownSite();
  await page.goto(`${site.url}/manifest.webmanifest`);
  const a = await page.evaluate(async (file) => {
    const old = await caches.open('math-town-old');
    await old.add(`/voice/ko/${file}`);
    await old.add('/manifest.webmanifest');
    const out: string[] = [location.href, String(self.isSecureContext)];
    for (const r of await old.keys()) { const m = await old.match(r); out.push(`${r.url} ${m?.status} ${(await m?.arrayBuffer())?.byteLength}`); }
    return out;
  }, clips[1]);
  await page.goto(`${site.url}/`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForTimeout(3000);
  const b = await page.evaluate(async () => {
    const got = new Promise((ok) => { navigator.serviceWorker.onmessage = (e) => ok(e.data); navigator.serviceWorker.startMessages(); });
    (await navigator.serviceWorker.ready).active!.postMessage('x');
    const names: string[] = [];
    for (const n of await caches.keys()) names.push(`${n}: ${(await (await caches.open(n)).keys()).length}`);
    return { log: await got, names };
  });
  throw new Error(JSON.stringify({ a, b }, null, 1));
});
