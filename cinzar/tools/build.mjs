// Gera dist/index.html + dist/game.js (tudo embutido, funciona offline).
import * as esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
fs.mkdirSync('dist', { recursive: true });
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, target: ['chrome80'], outfile: 'dist/game.js', loader: { '.jpg': 'dataurl', '.woff2': 'dataurl' }, legalComments: 'none', logLevel: 'warning' });
fs.copyFileSync('index.html', 'dist/index.html'); console.log('dist/game.js', (fs.statSync('dist/game.js').size / 1024 | 0) + ' KB');
