// Playwright helpers for e2e tests on the built page (dist/preview.html wraps dist/le-30-v2.html).
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PREVIEW_URL = pathToFileURL(path.join(root, 'dist/preview.html')).href;

export async function openApp({ locale = 'fr-CA', init } = {}) {
  // Use the preinstalled Chromium (never run "playwright install" here).
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' });
  const context = await browser.newContext({ locale, viewport: { width: 390, height: 844 } });
  // Google Fonts are not reachable in tests: fail them fast.
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (init) await context.addInitScript(init);
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(PREVIEW_URL, { waitUntil: 'domcontentloaded' });
  return { browser, context, page, errors };
}

export const tid = (id) => `[data-testid="${id}"]`;

export async function addProfile(page, name) {
  await page.fill(tid('profile-name'), name);
  await page.click(tid('profile-add'));
}
