import { defineConfig } from 'astro/config';
import path from 'node:path';
import themeVite from './scripts/theme-vite.mjs';

export default defineConfig({
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [{
    name: 'design-tokens',
    hooks: {
      'astro:config:setup': ({ injectScript }) => {
        injectScript('page-ssr', 'import "/tokens/theme.scss";');
      },
    },
  }],
  vite: {
    plugins: [themeVite()],
    resolve: {
      alias: {
        '@tokens': path.resolve('./src/design-tokens'),
        '@util': path.resolve('./src/util'),
      },
    },
  },
});
