// Bundles the whole game into one self-contained file: dist/index.html.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.glb': 'dataurl' },
  legalComments: 'none',
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = readFileSync(p('index.html'), 'utf8')
  .replace('/*STYLE*/', () => cssOut.code)
  .replace('/*SCRIPT*/', () => script);

mkdirSync(p('dist'), { recursive: true });
writeFileSync(p('dist/index.html'), html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
