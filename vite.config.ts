import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// GitHub Pages 하위 경로: https://<user>.github.io/catch/
// 빌드 기본 경로와 오프라인 보관 범위를 반드시 같게 맞춘다 (validation-report R003, ADR-012).
const BASE = '/catch/';

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    VitePWA({
      // 권장 업데이트: 새 버전을 감지하면 바로 바꾸지 않고 사용자 승인을 기다린다 (ADR-009).
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'dolls/*.png', 'sounds/*'],
      manifest: {
        name: '인형 뽑기 선물 교환',
        short_name: '선물 뽑기',
        lang: 'ko',
        start_url: BASE,
        scope: BASE,
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#1d2b3a',
        theme_color: '#c0392b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 앱 파일 전체(인형 그림, 효과음 포함)를 설치 시점에 미리 받아 둔다 (AD-A002).
        globPatterns: ['**/*.{js,css,html,png,svg,mp3,ogg,wav,json,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
