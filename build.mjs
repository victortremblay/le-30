// Bundles the app into one self-contained HTML file.
//   dist/le-30-v2.html  page content for the artifact (no doctype/html/head/body: the host adds them)
//   dist/preview.html   same content wrapped in a minimal skeleton, for local tests
//   dist/pwa/           installable offline app for GitHub Pages (local fonts, manifest, service worker)
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const js = await build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: false, write: false, target: 'es2020',
});
const bundle = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile('src/style.css', 'utf8');
const template = await readFile('src/index.html', 'utf8');
const page = template
  .replace('<!--CSS-->', () => `<style>\n${css}</style>`)
  .replace('<!--JS-->', () => `<script>\n${bundle}</script>`);

const preview = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>:root{color-scheme:light}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>
${page}
</body></html>
`;

await mkdir('dist', { recursive: true });
await writeFile('dist/le-30-v2.html', page);
// Complete document for the claude.ai artifact: title and search description in <head>.
const head = page.match(/<title>[^<]*<\/title>\n<meta name="claude:search"[^>]*>\n/)[0];
const artifact = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head}<style>:root{color-scheme:light}body{margin:0}img{max-width:100%}[hidden]{display:none!important}
:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>
</head><body>
${page.replace(head, '')}
</body></html>
`;
await writeFile('dist/artifact.html', artifact);
await writeFile('dist/preview.html', preview);
console.log(`dist/le-30-v2.html ${(page.length / 1024).toFixed(1)} KB`);

// ---------- PWA
const PWA = 'dist/pwa';
const RED = '#c4262e';
const FONTS = [
  ['Archivo', 400, '@fontsource/archivo/files/archivo-latin-400-normal.woff2'],
  ['Archivo', 500, '@fontsource/archivo/files/archivo-latin-500-normal.woff2'],
  ['Archivo', 600, '@fontsource/archivo/files/archivo-latin-600-normal.woff2'],
  ['Archivo', 700, '@fontsource/archivo/files/archivo-latin-700-normal.woff2'],
  ['Archivo Black', 400, '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2'],
];
const ICONS = ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'];

await rm(PWA, { recursive: true, force: true });
await mkdir(`${PWA}/fonts`, { recursive: true });
await mkdir(`${PWA}/icons`, { recursive: true });
for (const [, , src] of FONTS) await copyFile(`node_modules/${src}`, `${PWA}/fonts/${src.split('/').pop()}`);
for (const f of ICONS) await copyFile(`src/pwa/icons/${f}`, `${PWA}/icons/${f}`);

const fontFaces = FONTS.map(([family, weight, src]) => `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url("fonts/${src.split('/').pop()}") format("woff2")}`).join('\n');
// Same page, minus the artifact's <title> and Google Fonts links (fonts are local here).
const appBody = page
  .replace(/<title>[^<]*<\/title>\n?/, '')
  .replace(/<meta name="claude:search"[^>]*>\n?/, '')
  .replace(/<link [^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\n?/g, '');
const pwaIndex = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Le 30</title>
<meta name="description" content="Feuille de pointage pour le jeu de dés « le 30 ».">
<meta name="theme-color" content="#eef1f4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#12161c" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Le 30">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<style>${fontFaces}
:root{color-scheme:light}html,body{margin:0}img{max-width:100%}[hidden]{display:none!important}
:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>
</head><body>
${appBody}
<script>
// Offline support and protection against automatic storage cleanup.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
</script>
</body></html>
`;
const manifest = {
  name: 'Le 30', short_name: 'Le 30', lang: 'fr-CA',
  description: 'Feuille de pointage pour le jeu de dés « le 30 ».',
  start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#eef1f4', theme_color: RED,
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
await writeFile(`${PWA}/index.html`, pwaIndex);
await writeFile(`${PWA}/manifest.webmanifest`, `${JSON.stringify(manifest, null, 2)}\n`);

const files = ['index.html', 'manifest.webmanifest', ...ICONS.map((f) => `icons/${f}`), ...FONTS.map(([, , s]) => `fonts/${s.split('/').pop()}`)];
const hash = createHash('sha256');
for (const f of files) hash.update(await readFile(`${PWA}/${f}`));
const version = hash.digest('hex').slice(0, 12);
const sw = `// Service worker: cache-first app shell. A new build changes VERSION, which installs a fresh cache.
const VERSION = '${version}';
const CACHE = \`le30-\${VERSION}\`;
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('le30-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true }))
    .then((hit) => hit || fetch(req)));
});
`;
await writeFile(`${PWA}/sw.js`, sw);
console.log(`dist/pwa/ (version ${version})`);
