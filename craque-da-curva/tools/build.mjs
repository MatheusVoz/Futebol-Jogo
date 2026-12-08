// tools/build.mjs — Empacota o jogo em dist/ (index.html + game.js único) para o APK.
//   node tools/build.mjs              -> dist/ (jogo)
//   node tools/build.mjs --entry viewer -> dist/viewer.html (visualizador de personagens, só para testes)
//   node tools/build.mjs --dev        -> sem minificar
import * as esbuild from 'esbuild';
import fs from 'node:fs';

const args = process.argv.slice(2);
const entry = args.includes('--entry') ? args[args.indexOf('--entry') + 1] : 'main';
const dev = args.includes('--dev');
fs.mkdirSync('dist', { recursive: true });
const js = entry === 'main' ? 'game.js' : `${entry}.js`;
const html = entry === 'main' ? 'index.html' : `${entry}.html`;
try {
  const r = await esbuild.build({
    entryPoints: [`src/${entry}.js`], bundle: true, format: 'iife', minify: !dev, sourcemap: false,
    target: ['chrome87'], outfile: `dist/${js}`, legalComments: 'none', logLevel: 'warning',
    loader: { '.bin': 'binary', '.json': 'json', '.jpg': 'dataurl', '.woff2': 'dataurl', '.mp3': 'binary' },
    define: { __DEV__: dev ? 'true' : 'false' },
  });
  let page = fs.readFileSync('index.html', 'utf8');
  page = page.replace('<script type="module" src="src/main.js"></script>', `<script src="${js}"></script>`);
  fs.writeFileSync(`dist/${html}`, page);
  console.log(`dist/${js} ${(fs.statSync(`dist/${js}`).size / 1024).toFixed(1)} KB` + (r.warnings.length ? ` (${r.warnings.length} avisos)` : ''));
} catch (e) {
  console.error('FALHA NO BUILD');
  process.exit(1);
}
