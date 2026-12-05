// =============================================================================
// tools/build.mjs — Empacota a Forja com esbuild.
//   dist/player/  index.html + player.js + game-data.js  (vai dentro do APK modelo)
//   dist/www/     index.html + forja.js + style.css       (o editor, vai no APK da Forja)
//   src/gen/player_bundle.js  (player como texto, para exportar HTML de arquivo único)
// =============================================================================
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = (...p) => join(ROOT, ...p);
const watch = process.argv.includes('--dev');

rmSync(r('dist'), { recursive: true, force: true });
mkdirSync(r('dist/player'), { recursive: true });
mkdirSync(r('dist/www'), { recursive: true });
mkdirSync(r('src/gen'), { recursive: true });

const common = { bundle: true, format: 'iife', target: ['chrome70'], minify: !watch, legalComments: 'none', charset: 'utf8', logLevel: 'warning' };

// 1) player (runtime do jogo exportado)
const pl = await build({ ...common, entryPoints: [r('src/player_main.js')], write: false });
const playerJs = pl.outputFiles[0].text;
writeFileSync(r('dist/player/player.js'), playerJs);
writeFileSync(r('src/gen/player_bundle.js'), '// Gerado por tools/build.mjs — não editar.\nexport const PLAYER_JS = ' + JSON.stringify(playerJs) + ';\n');

const { playerHtml } = await import(pathToFileURL(r('src/editor/export.js')).href + '?t=' + Date.now());
writeFileSync(r('dist/player/index.html'), playerHtml('Jogo'));
// jogo de exemplo (o APK gerado troca este arquivo pelo jogo do usuário)
const { newProject } = await import(pathToFileURL(r('src/core/project.js')).href);
const demo = newProject({ name: 'Jogo' });
writeFileSync(r('dist/player/game-data.js'), 'window.FORJA_GAME=' + JSON.stringify(demo) + ';\n');

// 2) editor
await build({ ...common, entryPoints: [r('src/main.js')], outfile: r('dist/www/forja.js') });
copyFileSync(r('src/editor/style.css'), r('dist/www/style.css'));
const html = readFileSync(r('index.html'), 'utf8')
  .replace('src/editor/style.css', 'style.css')
  .replace('<script type="module" src="src/main.js"></script>', '<script src="forja.js"></script>');
writeFileSync(r('dist/www/index.html'), html);

const kb = (f) => (readFileSync(f).length / 1024).toFixed(0) + ' KB';
console.log('player.js', kb(r('dist/player/player.js')), '| forja.js', kb(r('dist/www/forja.js')));
