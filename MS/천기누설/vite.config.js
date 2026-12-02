import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const app = mode === 'app';
  return {
    base: './',
    publicDir: app ? 'pwa' : false,
    envDir: false,
    build: { outDir: app ? 'dist-app' : 'dist' },
    plugins: [
      viteSingleFile(),
      {
        name: 'sajuon-app-metadata',
        transformIndexHtml: () => app ? [
          { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './apple-touch-icon.png' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'icon', href: './icon-192.png', type: 'image/png' }, injectTo: 'head' },
        ] : [],
      },
    ],
  };
});
