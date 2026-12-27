// The Android app: the file it reads to find a newer game matches the built game, and its start page and updater
// carry what they need.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url));

test('dist/update.json describes dist/index.html', () => {
  const u = JSON.parse(read('dist/update.json')), html = read('dist/index.html');
  assert.equal(u.size, html.length);
  assert.equal(u.sha256, createHash('sha256').update(html).digest('hex'));
  assert.match(u.web, /^\d{4}\.\d{2}\.\d{2}\.\d{4}$/);
  assert.equal(u.native, Number(read('android-app/native/NATIVE_VERSION').toString().trim()));
  assert.equal(u.html, 'index.html');
  assert.match(u.apk, /^https:\/\/github\.com\/truongnhatdangkhoa-ai\/game-nuoi-thu-3d\/releases\/latest\/download\/game-nuoi-thu-3d\.apk$/);
});

test('the start page and the updater are whole scripts, and versions compare part by part', () => {
  const shell = read('android-app/native/shell.html').toString();
  assert.ok(shell.includes('window.__NT_BUILD = __BUILD__;'));
  new vm.Script(shell.match(/<script>([\s\S]*)<\/script>/)[1].replace('__BUILD__', '{}'));
  const win = { __NT_BUILD: { source: 'https://example.invalid/' }, addEventListener() {} };
  vm.runInNewContext(read('android-app/native/update.js').toString(), { window: win, addEventListener() {}, indexedDB: {} });
  const { newer } = win.__NT_UPDATE;
  assert.ok(newer('2026.12.27.1145', '2026.12.17.1043'));
  assert.ok(newer('2026.12.27.1145', '2026.12.27.0959'));
  assert.ok(!newer('2026.12.27.1145', '2026.12.27.1145'));
  assert.ok(!newer('2026.12.17.1043', '2026.12.27.1145'));
});

test('no signing key is kept in the repository', () => {
  const ign = read('android-app/.gitignore').toString();
  for (const p of ['*.jks', '*.keystore', '*.p12']) assert.ok(ign.includes(p), p);
});
