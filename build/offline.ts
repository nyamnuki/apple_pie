import { statSync } from 'node:fs';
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
      const pictures = pictureFiles.map((f) => `./assets/${f}`);
      const files = ['./', ...built.map((f) => `./${f}`), ...pictures, './manifest.webmanifest', './manifest.en.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
      const version = [...built.filter((f) => f.startsWith('assets/')).sort(), ...pictures].join('|');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(files, version) });
    },
  };
}

function serviceWorker(files: string[], version: string): string {
  return `// 자동으로 만든 파일 (build/offline.ts). 직접 고치지 마세요.
const CACHE = 'math-town-' + ${JSON.stringify(hash(version))};
const FILES = ${JSON.stringify([...new Set(files)])};

// 설치: 이번 버전의 파일을 모두 내려받아 둔다
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// 새 버전이 켜지면 옛 버전 파일은 지운다
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('math-town-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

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
