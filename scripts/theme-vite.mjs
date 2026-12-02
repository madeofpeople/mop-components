import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifestPath = path.join(root, 'tokens/theme-manifest.json');

/** @returns {import('vite').Plugin} */
export default function themeVite() {
  let replacements;
  function load() {
    const theme = JSON.parse(readFileSync(manifestPath, 'utf8'));
    replacements = new Map(Object.entries(theme.components).map(([name, filename]) => [
      path.join(root, `src/components/${name}/${name}.scss`),
      filename,
    ]));
  }
  load();
  return {
    name: 'mop-selected-theme',
    enforce: 'pre',
    config() {
      return {
        css: { preprocessorOptions: { scss: {
          loadPaths: [path.join(root, 'src/design-tokens'), path.join(root, 'tokens')],
        } } },
      };
    },
    resolveId(source, importer) {
      if (!importer || !source.endsWith('.scss?url')) return;
      const filename = path.resolve(path.dirname(importer.split('?')[0]), source.slice(0, -4));
      const replacement = replacements.get(filename);
      if (replacement) return replacement + '?url';
    },
    configureServer(server) {
      server.watcher.add(manifestPath);
      server.watcher.on('change', (filename) => {
        if (filename === manifestPath) {
          load();
          console.log('[theme] Selected stylesheet entries changed; restarting Astro.');
          void server.restart();
        }
      });
    },
  };
}
