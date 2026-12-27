// Bundles the whole game into one self-contained file: dist/index.html.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const p = f => resolve(root, f);

// Design units: "12u" in the CSS becomes calc(var(--u) * 12).
function cssUnits(css) {
  return css.replace(/(^|[\s(,:\-+*/])(-?\d*\.?\d+)u\b/g, (m, pre, n) => `${pre}calc(var(--u) * ${n})`);
}
function inlineFonts(css) {
  return css.replace(/url\((\.\.\/assets\/fonts\/[^)]+\.woff2)\)/g, (m, f) => {
    const b64 = readFileSync(resolve(p('src'), f)).toString('base64');
    return `url(data:font/woff2;base64,${b64})`;
  });
}

const css = inlineFonts(cssUnits(readFileSync(p('src/style.css'), 'utf8')));
const cssOut = await esbuild.transform(css, { loader: 'css', minify: true });

const js = await esbuild.build({
  entryPoints: [p('src/main.js')],
  bundle: true, minify: true, format: 'iife', target: 'es2020', write: false,
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.glb': 'binary' },
  legalComments: 'none',
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = readFileSync(p('index.html'), 'utf8')
  .replace('/*STYLE*/', () => cssOut.code)
  .replace('/*SCRIPT*/', () => script);

mkdirSync(p('dist'), { recursive: true });
writeFileSync(p('dist/index.html'), html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);

// What the Android app reads to find a newer game (android-app/native/update.js): the build's time as its version,
// the file's fingerprint and size, and which app version it needs (raised only when the Android part changes).
const buf = Buffer.from(html, 'utf8'), d = new Date(), z = n => String(n).padStart(2, '0');
const update = {
  web: `${d.getUTCFullYear()}.${z(d.getUTCMonth() + 1)}.${z(d.getUTCDate())}.${z(d.getUTCHours())}${z(d.getUTCMinutes())}`,
  native: Number(readFileSync(p('android-app/native/NATIVE_VERSION'), 'utf8').trim()),
  html: 'index.html', size: buf.length, sha256: createHash('sha256').update(buf).digest('hex'),
  apk: 'https://github.com/truongnhatdangkhoa-ai/game-nuoi-thu-3d/releases/latest/download/game-nuoi-thu-3d.apk',
};
writeFileSync(p('dist/update.json'), JSON.stringify(update, null, 2) + '\n');
console.log(`dist/update.json ${update.web} ${update.sha256.slice(0, 12)}`);
