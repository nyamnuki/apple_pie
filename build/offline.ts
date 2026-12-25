import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { ASSET_DIR, listAssets } from './assetIndex';

// ===== 그림 용량 예산 =====
// 앱을 처음 열 때 휴대폰이 아래 파일을 전부 내려받아 둔다(인터넷 없이 쓰기).
// 그래서 그림이 늘어나면 처음 설치가 그만큼 느려진다.
// 예산을 넘으면 빌드할 때 경고가 뜬다 (빌드를 멈추지는 않는다).
// 어림셈: 그림 106장 × 40KB ≒ 4MB (docs/GRAPHICS_AUDIT.md)
export const ASSET_BUDGET_BYTES = 6 * 1024 * 1024;

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)}MB`;

// 그림 파일 전체 용량
function assetBytes(files: readonly string[]): number {
  let total = 0;
  for (const f of files) {
    try {
      total += statSync(join(ASSET_DIR, f)).size;
    } catch {
      // 빌드 중에 파일이 사라진 경우는 세지 않는다
    }
  }
  return total;
}

// ===== 인터넷 없이 실행 (서비스 워커) =====
// 빌드할 때 dist/sw.js 를 만든다. 그 안에 이번 빌드의 모든 파일 목록을 넣어 두면,
// 처음 한 번 열 때 휴대폰에 전부 내려받아 두고 다음부터는 인터넷이 없어도 열린다.
// 파일 목록이 바뀌면 sw.js 내용도 바뀌므로, 새로 배포하면 휴대폰이 알아서 새 버전으로 바꾼다.
export function offline(): Plugin {
  return {
    name: 'math-town-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      // 배경 음악(day_a, day_b, night, cave)은 설치할 때 미리 받지 않는다. 처음 재생할 때 받고, 받으면 캐시에 남긴다.
      const isLazyMusic = (file: string) => /(?:^|\/)(?:day_a|day_b|night|cave)(?:-[^/]+)?\.mp3$/.test(file);
      const lazyMusic = Object.keys(bundle).filter(isLazyMusic);
      if (lazyMusic.length) console.log(`[math-town] 배경 음악 ${lazyMusic.length}곡은 설치 목록에서 빼 두었습니다 (처음 재생할 때 받음)`);
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map') && !isLazyMusic(f));
      // public/assets/ 의 그림도 함께 저장해 둔다 (그림을 바꾸면 목록이 바뀌어 새 버전이 된다)
      const pictureFiles = listAssets();
      const bytes = assetBytes(pictureFiles);
      console.log(`[math-town] 그림 ${pictureFiles.length}장, ${megabytes(bytes)} (예산 ${megabytes(ASSET_BUDGET_BYTES)})`);
      if (bytes > ASSET_BUDGET_BYTES) {
        this.warn(
          `그림 용량이 예산을 넘었습니다: ${megabytes(bytes)} > ${megabytes(ASSET_BUDGET_BYTES)}. ` +
            `처음 설치할 때 이만큼을 모두 내려받습니다. .webp 로 바꾸거나 그림 크기를 줄이는 것을 생각해 보세요.`,
        );
      }
      // 파일마다 내용으로 만든 짧은 이름표. 새 버전을 설치할 때 이름표가 같은 파일은 다시 받지 않고 옛 칸에서 옮긴다
      const files: FileMarks = { './': '' }; // 첫 화면은 늘 새로 받는다
      for (const f of built) {
        const out = bundle[f];
        files[`./${f}`] = mark(out.type === 'chunk' ? out.code : out.source);
      }
      const fixed = ['manifest.webmanifest', 'manifest.en.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'].map((f) => [`./${f}`, join('public', f)]);
      for (const [url, path] of [...pictureFiles.map((f) => [`./assets/${f}`, join(ASSET_DIR, f)]), ...fixed]) files[url] = mark(readFileSync(path));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(files, lazyMusic.map((f) => `./${f}`)) });
    },
  };
}

export type FileMarks = Record<string, string>; // 주소 → 이름표
const mark = (body: string | Uint8Array) => createHash('sha256').update(body).digest('hex').slice(0, 12);

export function serviceWorker(files: FileMarks, music: string[]): string {
  const version = Object.entries(files).map(([url, m]) => `${url}=${m}`).sort().join('|');
  return `// 자동으로 만든 파일 (build/offline.ts). 직접 고치지 마세요.
const CACHE = 'math-town-' + ${JSON.stringify(hash(version))};
// 이번 버전의 파일과 내용 이름표. 이 목록도 LIST 로 칸에 넣어 두어 다음 버전이 견주어 본다
const FILES = ${JSON.stringify(files)};
const LIST = './__files';
// 배경 음악은 설치할 때 받지 않고, 옛 버전이 받아 둔 것이 있으면 옮긴다 (파일 이름이 내용마다 다르다)
const MUSIC = ${JSON.stringify(music)};
// 녹음한 목소리는 버전과 상관없는 칸에: 파일 이름이 내용마다 달라서 새로 배포해도 그대로 쓸 수 있다
const VOICE = 'math-voice';
const isVoice = (url) => /\\/voice\\/[^/]+\\/[^/]+\\.mp3$/.test(new URL(url).pathname);

// 설치: 이번 버전의 파일을 모두 갖춰 둔다. 옛 버전에서 내용이 바뀌지 않은 파일은 옮기고, 바뀐 것만 내려받는다
async function fill() {
  const box = await caches.open(CACHE);
  const olds = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith('math-town-') || name === CACHE) continue;
    try {
      const old = await caches.open(name);
      const list = await old.match(LIST);
      if (list) olds.push([old, await list.json()]);
    } catch {
      // 옛 칸을 읽지 못하면 새로 받는다
    }
  }
  const need = [];
  await Promise.all(Object.entries(FILES).map(async ([url, mark]) => {
    for (const [old, marks] of olds) {
      if (!mark || marks[url] !== mark) continue;
      const res = await old.match(url, { ignoreVary: true }).catch(() => undefined);
      if (!res || res.status !== 200) continue;
      await box.put(url, res);
      return;
    }
    need.push(url);
  }));
  // no-cache: 이름이 같은 채 내용이 바뀐 파일을 브라우저가 기억해 둔 옛 것으로 주지 않게
  await box.addAll(need.map((url) => new Request(url, { cache: 'no-cache' })));
  await box.put(LIST, new Response(JSON.stringify(FILES), { headers: { 'Content-Type': 'application/json' } }));
}
self.addEventListener('install', (event) => {
  event.waitUntil(fill().then(() => self.skipWaiting()));
});

// 새 버전이 켜지면 옛 버전 파일은 지운다 (그 안에 받아 둔 목소리와 아직 쓰는 음악은 옮겨 두고)
async function dropOld(name) {
  try {
    const old = await caches.open(name);
    const voice = await caches.open(VOICE);
    const now = await caches.open(CACHE);
    const music = MUSIC.map((url) => new URL(url, self.location.href).href);
    for (const req of await old.keys()) {
      const box = isVoice(req.url) ? voice : music.includes(req.url) ? now : null;
      if (!box) continue;
      const res = await old.match(req);
      if (res && res.status === 200) await box.put(req.url, res);
    }
  } catch {
    // 옮기지 못하면 다음에 들을 때 다시 받는다
  }
  await caches.delete(name);
}
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('math-town-') && k !== CACHE).map(dropOld)))
      .then(() => self.clients.claim()),
  );
});

// 목소리: 저장해 둔 것이 있으면 바로, 없으면 파일을 통째로 받아서 저장.
// 소리 재생기는 파일의 한 부분만 달라고 하고(Range), 아이폰 사파리는 그때 부분 답(206)이 아니면 소리를 내지 않는다.
async function voiceFile(req) {
  const box = await caches.open(VOICE);
  let res = await box.match(req.url);
  if (!res) {
    res = await fetch(req.url);
    if (res.status !== 200) return res;
    await box.put(req.url, res.clone()).catch(() => {}); // 저장할 자리가 없어도 소리는 난다
  }
  const range = /^bytes=(\\d*)-(\\d*)$/.exec(req.headers.get('range') || '');
  if (!range || (!range[1] && !range[2])) return res;
  const all = await res.arrayBuffer();
  const size = all.byteLength;
  const from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const to = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(all.slice(from, to + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': 'bytes ' + from + '-' + to + '/' + size,
      'Content-Length': String(to - from + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 첫 화면(index.html): 인터넷이 되면 새로 받고, 안 되면 저장해 둔 것
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./', copy));
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }

  // 같은 사이트의 파일: 저장해 둔 것이 있으면 바로, 없으면 받아서 저장
  // 배경 음악은 위 FILES 에 없다. 처음 재생할 때 여기서 받아 둔다.
  if (url.origin === self.location.origin) {
    if (isVoice(req.url)) {
      event.respondWith(voiceFile(req));
      return;
    }
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
`;
}

// 짧은 버전 이름 (파일 목록이 같으면 같은 값)
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
