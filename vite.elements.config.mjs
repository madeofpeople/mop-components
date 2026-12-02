import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const { exports: exportsMap } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
export const elements = Object.fromEntries(
  Object.entries(exportsMap)
    .filter(([name]) => name.startsWith('./') && name.endsWith('/element'))
    .map(([name, target]) => [name.slice(2, -'/element'.length), target]),
);
if (!Object.keys(elements).length) throw new Error('No component element exports found.');

export function elementConfig(element) {
  if (!Object.hasOwn(elements, element)) throw new Error(`Unknown component element: ${element}`);
  return defineConfig({
    resolve: { alias: { '@util': path.resolve('./src/util') } },
    build: {
      outDir: 'dist/elements',
      emptyOutDir: false,
      rollupOptions: {
        input: { [element]: elements[element] },
        output: { entryFileNames: '[name].js', format: 'iife' },
      },
    },
  });
}

export default elementConfig(process.env.MOP_ELEMENT || Object.keys(elements)[0]);
