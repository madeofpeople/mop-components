import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildTheme } from './build-theme.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { theme: { type: 'string' } } });
await buildTheme(values.theme);
for (const args of [
  ['node_modules/astro/bin/astro.mjs', 'build'],
  ['scripts/build-elements.mjs'],
  ['scripts/build-manifest.mjs'],
]) {
  execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
}
