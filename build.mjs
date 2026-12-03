// Bundles the app into one self-contained HTML file.
//   dist/le-30-v2.html  page content for the artifact (no doctype/html/head/body: the host adds them)
//   dist/preview.html   same content wrapped in a minimal skeleton, for local tests
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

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
await writeFile('dist/preview.html', preview);
console.log(`dist/le-30-v2.html ${(page.length / 1024).toFixed(1)} KB`);
