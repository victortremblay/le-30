// The PWA served over HTTP: service worker installs, then the app opens offline with its data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist/pwa');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };

function serve() {
  const server = createServer(async (req, res) => {
    // Served under /le-30/ like GitHub Pages.
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/le-30/')) { res.writeHead(404).end(); return; }
    let rel = url.pathname.slice('/le-30/'.length) || 'index.html';
    try {
      const body = await readFile(path.join(ROOT, rel));
      res.writeHead(200, { 'content-type': TYPES[path.extname(rel)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((r) => server.listen(0, () => r(server)));
}

test('installs, then works offline with saved data', async () => {
  const server = await serve();
  const base = `http://localhost:${server.address().port}/le-30/`;
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' });
  try {
    const context = await browser.newContext({ locale: 'fr-CA', viewport: { width: 390, height: 844 } });
    context.setDefaultTimeout(8000);
    const external = [];
    context.on('request', (r) => { if (!r.url().startsWith(base)) external.push(r.url()); });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.waitForSelector('[data-testid="setup-empty"]');
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Font comes from the site itself.
    assert.equal(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Archivo Black"'); }), true);

    await page.fill('[data-testid="profile-name"]', 'Anne');
    await page.click('[data-testid="profile-add"]');

    await context.setOffline(true);
    await page.reload();
    // Saved profile is still there (the in-progress selection is not kept across reloads).
    await page.waitForSelector('[data-testid="setup-available"]');
    assert.match(await page.textContent('[data-testid="setup-available"]'), /Anne/);
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
});
