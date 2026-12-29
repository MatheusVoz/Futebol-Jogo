// Gera dist/index.html + dist/game.js (tudo embutido, funciona offline).
import * as esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
fs.mkdirSync('dist', { recursive: true });
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, target: ['chrome80'], outfile: 'dist/game.js', loader: { '.jpg': 'dataurl', '.woff2': 'dataurl' }, legalComments: 'none', logLevel: 'warning' });
const { logo } = await import('./logo.mjs'); let n = 0; fs.writeFileSync('dist/index.html', fs.readFileSync('index.html', 'utf8').replace(/<!--LOGO-->/g, () => logo('lg' + n++))); console.log('dist/game.js', (fs.statSync('dist/game.js').size / 1024 | 0) + ' KB');
fs.rmSync('dist/arte', { recursive: true, force: true }); if (fs.existsSync('assets/arte')) fs.cpSync('assets/arte', 'dist/arte', { recursive: true });
for (const f of fs.readdirSync('assets/musica')) { const n = path.parse(f).name; fs.writeFileSync(`dist/musica-${n}.js`, `window.__MUS=window.__MUS||{};window.__MUS['${n}']='${fs.readFileSync('assets/musica/' + f).toString('base64')}';`); }
fs.writeFileSync('dist/pedra.js', `window.__TEX={${['chao', 'rocha', 'ruina'].map(n => `${n}:'data:image/jpeg;base64,${fs.readFileSync(`assets/${n}.jpg`).toString('base64')}'`).join()}};`);
if (fs.existsSync('assets/malha')) for (const f of fs.readdirSync('assets/malha')) { const n = path.parse(f).name; fs.writeFileSync(`dist/malha-${n}.js`, `(window.__MALHA=window.__MALHA||{})['${n}']=${fs.readFileSync('assets/malha/' + f, 'utf8')};`); }
