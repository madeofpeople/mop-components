import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build, Logger, parse } from '@terrazzo/parser';
import { writeFiles } from '@terrazzo/cli';
import config from '../terrazzo.config.js';

const root = fileURLToPath(new URL('../', import.meta.url));

function sourceFile(directory, relative) {
  if (typeof relative !== 'string' || !relative) throw new Error('Theme source paths must be nonempty strings.');
  const file = path.resolve(directory, relative);
  if (!statSync(file).isFile()) throw new Error(`Not a theme source file: ${file}`);
  return file;
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function tokenIds(group, prefix = '', result = new Set()) {
  if (!object(group)) throw new Error(`Invalid token group: ${prefix}`);
  for (const [key, value] of Object.entries(group)) {
    if (key.startsWith('$')) continue;
    const id = prefix ? `${prefix}.${key}` : key;
    if (!object(value)) throw new Error(`Invalid token override: ${id}`);
    if (Object.hasOwn(value, '$value')) result.add(id);
    else tokenIds(value, id, result);
  }
  return result;
}

export async function buildTheme(themePath) {
  const resolverPath = fileURLToPath(config.tokens[0]);
  const resolver = JSON.parse(readFileSync(resolverPath, 'utf8'));
  const replacements = {};
  let name = 'Made of People default';
  let styles;
  if (themePath !== undefined) {
    const filename = sourceFile(root, themePath);
    const directory = path.dirname(filename);
    const { default: theme } = await import(pathToFileURL(filename).href);
    if (!object(theme) || Object.keys(theme).some((key) => !['tokens', 'styles', 'components'].includes(key)) ||
        !object(theme.components)) throw new Error(`Invalid theme configuration: ${filename}`);
    name = path.basename(directory);
    styles = sourceFile(directory, theme.styles);
    const tokensPath = sourceFile(directory, theme.tokens);
    const overrides = JSON.parse(readFileSync(tokensPath, 'utf8'));
    const known = new Set([
      ...tokenIds(resolver.sets.palette.sources[0]),
      ...tokenIds(resolver.modifiers.theme.contexts.dark[0]),
    ]);
    for (const id of tokenIds(overrides)) {
      if (!known.has(id)) throw new Error(`Unknown site token override: ${id}. Define shared tokens in webcomponents.`);
    }
    resolver.sets.site = { sources: [overrides] };
    resolver.resolutionOrder.push({ $ref: '#/sets/site' });
    for (const [component, replacement] of Object.entries(theme.components)) {
      if (!/^[a-z0-9-]+$/.test(component) || !object(replacement) ||
          Object.keys(replacement).length !== 1 || !Object.hasOwn(replacement, 'replaceStyles')) {
        throw new Error(`Invalid component stylesheet replacement: ${component}`);
      }
      sourceFile(root, `src/components/${component}/${component}.scss`);
      replacements[component] = sourceFile(directory, replacement.replaceStyles);
    }
  }
  const logger = new Logger();
  const parsed = await parse([{ filename: pathToFileURL(resolverPath), src: JSON.stringify(resolver) }], { config, logger });
  const result = await build(parsed.tokens, { ...parsed, config, logger });
  if (logger.errorCount) throw new Error('Token generation failed; see Terrazzo diagnostics.');
  writeFiles(result, { config, logger });
  const output = fileURLToPath(config.outDir);
  writeFileSync(path.join(output, 'theme.scss'),
    "@use './tokens.css';\n@use './presets.css';\n" +
    (styles ? `@use ${JSON.stringify(styles)};\n` : ''));
  const metadataPath = path.join(output, 'theme-manifest.json');
  const metadata = JSON.stringify({ name, components: replacements }, null, 2) + '\n';
  let previous;
  try {
    previous = readFileSync(metadataPath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (previous !== metadata) writeFileSync(metadataPath, metadata);
  console.log(`[theme] Built ${name}${themePath ? ` from ${themePath}` : ' (no site theme selected)'}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { theme: { type: 'string' } } });
  await buildTheme(values.theme);
}
