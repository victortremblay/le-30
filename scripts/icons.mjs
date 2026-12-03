// Renders the app icons (red die, face 5) to PNG. Run once: node scripts/icons.mjs
import { chromium } from 'playwright';

const RED = '#c4262e';
const pips = (cx, cy, step, r) => [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]
  .map(([x, y]) => `<circle cx="${cx + x * step}" cy="${cy + y * step}" r="${r}" fill="#fff"/>`).join('');
// "any": rounded die on transparent; "maskable": full bleed, pips inside the 80% safe zone.
const anyIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect x="16" y="16" width="480" height="480" rx="104" fill="${RED}"/>${pips(256, 256, 124, 46)}</svg>`;
const maskIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${RED}"/>${pips(256, 256, 96, 36)}</svg>`;
const appleIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${RED}"/>${pips(256, 256, 110, 42)}</svg>`;

const out = [
  ['icon-192.png', anyIcon, 192], ['icon-512.png', anyIcon, 512],
  ['maskable-512.png', maskIcon, 512], ['apple-touch-icon.png', appleIcon, 180],
];
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' });
const page = await browser.newPage();
for (const [name, svg, size] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: `src/pwa/icons/${name}`, omitBackground: true });
}
await browser.close();
console.log('icons written to src/pwa/icons');
