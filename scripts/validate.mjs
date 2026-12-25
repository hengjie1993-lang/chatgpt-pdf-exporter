#!/usr/bin/env node
/**
 * Lightweight validation for the extension package.
 * Checks manifest completeness, JS syntax (via node --check), and required assets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (msg) => { console.error('✗ ' + msg); process.exitCode = 1; };
const ok = (msg) => console.log('✓ ' + msg);

const manifestPath = path.join(ROOT, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  fail('manifest.json missing');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (manifest.manifest_version !== 3) fail('manifest_version must be 3');
if (!manifest.name || !manifest.version || !manifest.description) fail('manifest metadata incomplete');
if (!manifest.background?.service_worker) fail('background.service_worker missing');
if (!manifest.action?.default_popup) fail('action.default_popup missing');
if (!manifest.content_scripts?.length) fail('content_scripts missing');
for (const perm of manifest.permissions || []) {
  if (perm === 'debugger' || perm === 'downloads') ok('permission declared: ' + perm);
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const jsFiles = walk(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js'));
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    fail('syntax error in ' + path.relative(ROOT, file) + ': ' + String(err.stderr || err.message).trim());
  }
}
ok(`${jsFiles.length} source scripts passed syntax check`);

for (const icon of [16, 32, 48, 128]) {
  const p = path.join(ROOT, 'icons', `icon${icon}.png`);
  if (!fs.existsSync(p)) fail(`icons/icon${icon}.png missing`);
}
for (const rel of ['README.md', 'LICENSE', 'docs/PRIVACY.md', 'docs/FAQ.md']) {
  if (!fs.existsSync(path.join(ROOT, rel))) fail(`${rel} missing`);
}
for (const rel of Object.values(manifest.icons || {})) {
  if (!fs.existsSync(path.join(ROOT, rel))) fail(`manifest icon ${rel} missing`);
}

if (process.exitCode) console.error('Validation failed.');
else ok('All checks passed.');
