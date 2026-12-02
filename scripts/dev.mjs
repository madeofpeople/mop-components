import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, watch, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readManifest } from './validate-manifest.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values, positionals: args } = parseArgs({
  allowPositionals: true,
  options: { disable: { type: 'boolean' }, theme: { type: 'string' } },
});
const disable = values.disable;
if (values.theme === '') throw new Error('--theme requires a nonempty configuration path.');
const themePath = values.theme ? realpathSync(path.resolve(root, values.theme)) : undefined;
if (themePath && !statSync(themePath).isFile()) throw new Error(`Not a theme configuration file: ${themePath}`);
const defaults = ['mop-events-plugin', 'mop-galleries-plugin', 'mop-forms-plugin', 'mop-blocks-plugin', 'mop-headless-plugin']
  .map((name) => path.resolve(root, '..', name));
const targets = (args.length ? args : defaults).map((arg) => {
  const [sourceArg, destinationArg, ...extra] = arg.split('=');
  if (extra.length) throw new Error(`Invalid plugin target: ${arg}`);
  const source = realpathSync(path.resolve(sourceArg));
  const destination = realpathSync(path.resolve(destinationArg || sourceArg));
  const packageJson = JSON.parse(readFileSync(path.join(source, 'package.json'), 'utf8'));
  if (!Array.isArray(packageJson.componentDependencies)) {
    throw new Error(`Missing componentDependencies in ${source}`);
  }
  return { source, destination, assets: path.join(destination, 'assets/components') };
});
if (new Set(targets.map((target) => target.assets)).size !== targets.length) {
  throw new Error('Each plugin destination must be unique.');
}

if (disable) {
  for (const target of targets) {
    readManifest(target.assets);
  }
  for (const target of targets) {
    const pointer = path.join(target.assets, 'dev-current.json');
    if (existsSync(pointer)) unlinkSync(pointer);
    console.log(`[components] Packaged assets active: ${target.destination}`);
  }
  process.exit(0);
}

function publish() {
  const generation = `dev-${randomBytes(12).toString('hex')}`;
  const staged = [];
  for (const target of targets) {
    mkdirSync(target.assets, { recursive: true });
    const directory = path.join(target.assets, generation);
    mkdirSync(directory);
    const result = spawnSync(process.execPath, [
      path.join(root, 'scripts/ingest-components.mjs'), target.source, directory,
    ], { cwd: root, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Failed to stage component assets for ${target.destination}`);
    staged.push(target);
  }
  const switched = [];
  try {
    for (const target of staged) {
      const pointer = path.join(target.assets, 'dev-current.json');
      const previous = existsSync(pointer) ? readFileSync(pointer) : null;
      const temporary = path.join(target.assets, `${generation}.json`);
      writeFileSync(temporary, JSON.stringify({ generation }) + '\n', { flag: 'wx' });
      renameSync(temporary, pointer);
      switched.push({ pointer, previous, temporary });
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const entry of switched.reverse()) {
      try {
        if (entry.previous === null) unlinkSync(entry.pointer);
        else {
          writeFileSync(entry.temporary, entry.previous, { flag: 'wx' });
          renameSync(entry.temporary, entry.pointer);
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length) throw new AggregateError([error, ...rollbackErrors], 'Publication and pointer rollback failed.');
    throw error;
  }
  console.log(`[components] Published ${generation} to ${targets.length} plugin(s).`);
}

let child;
let queued = false;
let timer;
let stopping = false;
function build() {
  if (stopping) return;
  if (child) {
    queued = true;
    return;
  }
  console.log('[components] Building...');
  child = spawn('npm', ['run', 'build', ...(themePath ? ['--', '--theme', themePath] : [])], { cwd: root, stdio: 'inherit' });
  child.on('error', (error) => console.error('[components] Could not start build:', error));
  child.on('close', (code) => {
    child = undefined;
    if (stopping) return;
    if (code === 0) {
      try {
        publish();
      } catch (error) {
        console.error('[components] Publication failed; check the error and active pointers:', error);
      }
    } else {
      console.error(`[components] Build failed (${code}); previous generation remains active.`);
    }
    if (queued) {
      queued = false;
      build();
    }
  });
}
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(build, 150);
}
const watchers = ['src', 'scripts', 'vendor'].map((name) =>
  watch(path.join(root, name), { recursive: true }, schedule));
if (themePath) watchers.push(watch(path.dirname(themePath), { recursive: true }, schedule));
const rootFiles = new Set(['package.json', 'package-lock.json', 'astro.config.mjs', 'vite.elements.config.mjs', 'tsconfig.json', 'terrazzo.config.js']);
watchers.push(watch(root, (_event, file) => {
  if (file && rootFiles.has(file.toString())) schedule();
}));
for (const source of new Set(targets.map((target) => target.source))) {
  watchers.push(watch(source, (_event, file) => {
    if (file && file.toString() === 'package.json') schedule();
  }));
}
for (const watcher of watchers) watcher.on('error', (error) => {
  console.error('[components] Watcher failed:', error);
  stop(1);
});
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  clearTimeout(timer);
  for (const watcher of watchers) watcher.close();
  if (child) child.kill('SIGTERM');
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
build();
