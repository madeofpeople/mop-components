import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readManifest } from './validate-manifest.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const [pluginRoot, destination] = process.argv.slice(2);
if (!pluginRoot || !destination || !path.isAbsolute(pluginRoot) || !path.isAbsolute(destination) || process.argv.length !== 4) {
  throw new Error('Usage: ingest-components.mjs ABSOLUTE_PLUGIN_ROOT ABSOLUTE_DESTINATION');
}
const { componentDependencies: names } = JSON.parse(readFileSync(path.join(pluginRoot, 'package.json'), 'utf8'));
if (!Array.isArray(names) || names.some((name) => typeof name !== 'string' || !name) ||
    new Set(names).size !== names.length) throw new Error(`Invalid componentDependencies in ${pluginRoot}`);
const manifest = readManifest(dist);
const selected = { version: 1, theme: manifest.theme, components: {} };
const files = new Set([manifest.theme.css, manifest.theme.settings, ...manifest.theme.assets]);
for (const name of names) {
  const component = manifest.components[name];
  if (!component) throw new Error(`Missing component: ${name}`);
  const paths = Object.values(component.fixtures);
  for (const key of ['css', 'editorCss', 'js', 'assets', 'licenses']) {
    paths.push(...component[key]);
  }
  for (const relative of paths) files.add(relative);
  selected.components[name] = component;
}
for (const relative of files) {
  const target = path.join(destination, relative);
  mkdirSync(path.dirname(target), { recursive: true });
  copyFileSync(path.join(dist, relative), target);
  if (!readFileSync(path.join(dist, relative)).equals(readFileSync(target))) {
    throw new Error(`Component asset verification failed: ${relative}`);
  }
}
mkdirSync(destination, { recursive: true });
writeFileSync(path.join(destination, 'manifest.json'), JSON.stringify(selected, null, 2) + '\n');
readManifest(destination);
console.log(`Ingested ${manifest.theme.name} theme${names.length ? ` and ${names.join(', ')}` : ''} into ${destination}`);
