// The PWA build output: installable, works offline, no external requests.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const OUT = 'dist/pwa';
const read = (f) => readFileSync(path.join(OUT, f), 'utf8');

before(() => { execFileSync('node', ['build.mjs'], { stdio: 'ignore' }); });

test('manifest makes the app installable from a sub-path', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Le 30');
  assert.equal(m.short_name, 'Le 30');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  assert.equal(m.display, 'standalone');
  assert.ok(m.background_color && m.theme_color);
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(path.join(OUT, i.src)), `missing ${i.src}`);
});

test('index.html is a full page that links the manifest and registers the service worker', () => {
  const html = read('index.html');
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<meta name="theme-color"/);
  assert.match(html, /<link rel="apple-touch-icon"/);
  assert.match(html, /serviceWorker\.register\('sw\.js'/);
  assert.match(html, /storage\.persist/);
});

test('no request leaves the site: fonts are bundled', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
  assert.match(html, /@font-face/);
  assert.match(html, /url\("fonts\/archivo-black-latin-400-normal\.woff2"\)/);
});

test('the service worker precaches every file of the site', () => {
  const sw = read('sw.js');
  const list = JSON.parse(sw.match(/const FILES = (\[[^\]]*\]);/)[1]);
  for (const f of ['./', 'index.html', 'manifest.webmanifest']) assert.ok(list.includes(f), f);
  for (const f of list.filter((x) => x !== './')) assert.ok(existsSync(path.join(OUT, f)), `precached file missing: ${f}`);
  assert.match(sw, /const VERSION = '[0-9a-f]{12}'/);
});

test('the artifact build is unchanged: still uses Google Fonts and registers no service worker', () => {
  const page = readFileSync('dist/le-30-v2.html', 'utf8');
  assert.match(page, /fonts\.googleapis/);
  assert.doesNotMatch(page, /serviceWorker/);
});
