import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export function readManifest(directory) {
  const manifest = JSON.parse(readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  if (!manifest || manifest.version !== 1 || !manifest.components ||
      typeof manifest.components !== 'object' || Array.isArray(manifest.components)) {
    throw new Error(`Invalid component manifest in ${directory}`);
  }
  const theme = manifest.theme;
  if (!theme || typeof theme.name !== 'string' || !theme.name ||
      typeof theme.css !== 'string' || !theme.css.endsWith('.css') ||
      typeof theme.settings !== 'string' || !theme.settings.endsWith('.json') ||
      !Array.isArray(theme.assets)) throw new Error(`Invalid theme metadata in ${directory}`);
  const validateFile = (relative) => {
    if (typeof relative !== 'string' || !/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(relative) ||
        relative.split('/').some((part) => part === '.' || part === '..')) {
      throw new Error(`Invalid component asset path: ${relative}`);
    }
    const file = path.join(directory, relative);
    if (!statSync(file).isFile()) throw new Error(`Not a component asset file: ${file}`);
  };
  for (const file of [theme.css, theme.settings, ...theme.assets]) validateFile(file);
  const settings = JSON.parse(readFileSync(path.join(directory, theme.settings), 'utf8'));
  if (settings.version !== 3 || !settings.settings || typeof settings.settings !== 'object') {
    throw new Error(`Invalid generated theme settings in ${directory}`);
  }
  for (const [name, component] of Object.entries(manifest.components)) {
    if (!/^[a-z0-9-]+$/.test(name) || !component || !component.fixtures ||
        typeof component.fixtures !== 'object' || Array.isArray(component.fixtures) ||
        !Object.keys(component.fixtures).length) {
      throw new Error(`Invalid component metadata: ${name}`);
    }
    const files = [];
    for (const [variant, fixture] of Object.entries(component.fixtures)) {
      if (!/^[a-z0-9-]+$/.test(variant) || typeof fixture !== 'string' || !fixture.endsWith('.html')) {
        throw new Error(`Invalid fixture: ${name}/${variant}`);
      }
      files.push(fixture);
    }
    for (const key of ['css', 'editorCss', 'js', 'assets', 'licenses']) {
      if (!Array.isArray(component[key])) throw new Error(`Invalid ${key} for ${name}`);
      for (const file of component[key]) {
        if (typeof file !== 'string' || ((key === 'css' || key === 'editorCss') && !file.endsWith('.css')) ||
            (key === 'js' && !file.endsWith('.js'))) throw new Error(`Invalid ${key} asset for ${name}`);
        files.push(file);
      }
    }
    for (const relative of files) validateFile(relative);
  }
  return manifest;
}
