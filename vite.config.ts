import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { offline } from './build/offline';
import { assetIndex } from './build/assetIndex';

// base: './' 로 빌드하면 어느 주소(하위 폴더 포함)에 올려도 파일 경로가 깨지지 않는다.
export default defineConfig({
  plugins: [react(), assetIndex(), offline()], // offline: 인터넷 없이 실행되도록 sw.js 를 만든다
  base: './',
  build: {
    rollupOptions: {
      output: {
        // 거의 안 바뀌는 것(리액트, 녹음 목록)은 따로: 새로 배포해도 휴대폰이 이 파일들은 다시 받지 않는다 (build/offline.ts)
        manualChunks: (id) => (id.includes('/node_modules/') ? 'vendor' : id.includes('/src/data/voice/') ? 'voice-lines' : undefined),
      },
    },
  },
});
