import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { elements } from '../vite.elements.config.mjs';
import { readManifest } from './validate-manifest.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
const componentsRoot = path.join(root, 'src/components');

function localFile(base, relative) {
  if (typeof relative !== 'string' || !relative || relative.startsWith('/') ||
      relative.split('/').some((part) => !part || part === '.' || part === '..') || relative.includes('\\')) {
    throw new Error(`Invalid relative asset path: ${relative}`);
  }
  const file = path.join(base, relative);
  if (!statSync(file).isFile()) throw new Error(`Not a file: ${file}`);
  return file;
}

function stylesheetDependencies(relative) {
  const css = readFileSync(localFile(dist, relative), 'utf8');
  const assets = [];
  for (const match of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi)) {
    const url = (match[1] ?? match[2] ?? match[3]).trim();
    if (!url || /^(?:data:|https?:|\/\/|#)/i.test(url)) continue;
    const clean = url.split(/[?#]/, 1)[0];
    const resolved = clean.startsWith('/') ? clean.slice(1) : path.posix.join(path.posix.dirname(relative), clean);
    localFile(dist, resolved);
    assets.push(resolved);
  }
  if (/@import\s+(?!url\()/i.test(css)) {
    throw new Error(`Unsupported stylesheet import in ${relative}`);
  }
  return assets;
}

function stylesheets(fixture) {
  const html = readFileSync(localFile(dist, fixture), 'utf8');
  const styles = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel="stylesheet"/i.test(tag)) continue;
    const href = tag.match(/\bhref="([^"]+)"/i)?.[1];
    if (!href || !href.startsWith('/_astro/')) throw new Error(`Invalid stylesheet in ${fixture}`);
    styles.push({ relative: href.slice(1), editor: /\bdata-editor-style(?:[=\s>])/i.test(tag) });
  }
  return styles;
}

const unique = (values) => [...new Set(values)].sort();
const themeMetadata = JSON.parse(readFileSync(path.join(root, 'tokens/theme-manifest.json'), 'utf8'));
const themeStyles = stylesheets('theme.html');
if (themeStyles.length !== 1 || themeStyles[0].editor) throw new Error('Theme fixture must expose one shared stylesheet.');
const theme = { name: themeMetadata.name, css: themeStyles[0].relative, settings: 'theme.json' };
copyFileSync(path.join(root, 'tokens/theme.json'), path.join(dist, theme.settings));
localFile(dist, theme.css);
const themeAssets = stylesheetDependencies(theme.css);
const manifest = { version: 1, theme: { ...theme, assets: unique(themeAssets) }, components: {} };
const claimedFixtures = new Set();
for (const entry of readdirSync(componentsRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const modulePath = path.join(componentsRoot, entry.name, `${entry.name}.fixture.js`);
  if (!readdirSync(path.dirname(modulePath)).includes(path.basename(modulePath))) continue;
  const { metadata } = await import(pathToFileURL(modulePath).href);
  if (!metadata || !metadata.fixtures || typeof metadata.fixtures !== 'object' ||
      Array.isArray(metadata.fixtures) || !Object.keys(metadata.fixtures).length) {
    throw new Error(`Missing fixture metadata for ${entry.name}`);
  }
  const css = [];
  const editorCss = [];
  const assets = [];
  for (const [variant, fixture] of Object.entries(metadata.fixtures)) {
    if (!/^[a-z0-9-]+$/.test(variant) || claimedFixtures.has(fixture)) {
      throw new Error(`Invalid or duplicate fixture: ${entry.name}/${variant}`);
    }
    claimedFixtures.add(fixture);
    for (const { relative, editor } of stylesheets(fixture)) {
      (editor ? editorCss : css).push(relative);
      assets.push(...stylesheetDependencies(relative));
    }
  }
  const js = Object.hasOwn(elements, entry.name) ? [`elements/${entry.name}.js`] : [];
  for (const file of js) localFile(dist, file);
  const licenses = [];
  if (metadata.licenses !== undefined && !Array.isArray(metadata.licenses)) {
    throw new Error(`Invalid licenses for ${entry.name}`);
  }
  for (const name of metadata.licenses ?? []) {
    const source = localFile(path.join(root, 'vendor'), name);
    const destination = `licenses/${name}`;
    mkdirSync(path.dirname(path.join(dist, destination)), { recursive: true });
    copyFileSync(source, path.join(dist, destination));
    licenses.push(destination);
  }
  manifest.components[entry.name] = {
    fixtures: metadata.fixtures,
    css: [...unique(css.filter((file) => file !== theme.css)), theme.css],
    editorCss: unique(editorCss),
    js,
    assets: unique(assets),
    licenses: unique(licenses),
  };
}
for (const name of Object.keys(elements)) {
  if (!manifest.components[name]) throw new Error(`Missing fixture metadata for element ${name}`);
}
writeFileSync(path.join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
readManifest(dist);
console.log(`Built manifest for ${Object.keys(manifest.components).length} components.`);
