import { defineConfig, devices } from '@playwright/test';

// ===== 자동 테스트 설정 =====
// npm test 를 실행하면: 배포용으로 빌드 → 미리보기 서버를 켜고 → tests/ 의 테스트를 실제 브라우저(Chromium)로 돌린다.
// 처음 한 번은 브라우저를 내려받아야 한다:  npx playwright install chromium webkit
// 이미 설치된 다른 버전의 Chromium 을 쓰려면 경로를 알려 준다:  PW_CHROMIUM_PATH=/path/to/chrome npm test
const PORT = 4321;
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  fullyParallel: true,
  // CI 에서만 한 번 다시 돌린다: 드물게 한 번만 멈추는 테스트(2026-12-17 main, parent.spec 홈 화면에 추가하기)가
  // 배포 뒤 검사를 빨갛게 만들지 않게. 다시 돌려 통과하면 결과에 'flaky' 로 남고, 처음 실패한 기록(trace)은 보관한다.
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    trace: 'retain-on-first-failure',
    baseURL: `http://localhost:${PORT}/`,
    ...devices['Pixel 7'], // 기본은 휴대폰 크기 (테스트마다 바꿀 수 있음)
    browserName: 'chromium',
    // 서비스 워커(인터넷 없이 실행)는 보통 테스트에서 끈다. tests/offline.spec.ts 에서만 켠다.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { ...(executablePath ? { launchOptions: { executablePath } } : {}) } },
    // 아이폰 사파리와 같은 엔진(WebKit)과 화면 크기. 소리를 허락하는 규칙까지 진짜 아이폰과 똑같지는 않다.
    // GitHub 의 컴퓨터에서는 그림을 두세 배 느리게 그려서 시간을 넉넉히 준다
    { name: 'iphone', timeout: 150_000, use: { ...devices['iPhone 14'], browserName: 'webkit' } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
