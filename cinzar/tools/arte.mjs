// Prerenderiza os lutadores (retratos, corpos, caras da barra de vida e elenco) em assets/arte/*.webp.
// Rode depois de mudar algum lutador: node tools/build.mjs && node tools/arte.mjs && node tools/build.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..')); const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => { console.error(e.stack); process.exitCode = 1; });
await p.goto('file://' + path.resolve('dist/index.html') + '#arte'); await p.waitForFunction(() => window.__ARTE, null, { timeout: 60000 }); await p.evaluate(() => { __CZ.G.manual = true; });
fs.mkdirSync('assets/arte', { recursive: true }); let kb = 0; const put = (n, u) => { const d = Buffer.from(u.split(',')[1], 'base64'); kb += d.length / 1024; fs.writeFileSync(`assets/arte/${n}.webp`, d); };
put('elenco', await p.evaluate(() => __ARTE.drawCrew()));
for (let i = 0; i < 12; i++) { const r = await p.evaluate(i => { const o = __CZ.ROSTER[i % 6], d = i > 5 ? __CZ.variante(o) : o, A = __ARTE, n = d.art || d.id; return { [`rosto-${n}`]: A.drawFace(d), [`caras-${n}`]: A.drawSheet(d), [`corpo-${n}-0`]: A.drawBust(d, 0), [`corpo-${n}-1`]: A.drawBust(d, 1) }; }, i); for (const n in r) put(n, r[n]); }
for (let i = 0; i < 6; i++) { const r = await p.evaluate(i => { const d = __CZ.ROSTER[i]; return { [`venceu-${d.id}`]: __ARTE.drawFim(d, 1), [`perdeu-${d.id}`]: __ARTE.drawFim(d, 0) }; }, i); for (const n in r) put(n, r[n]); }
for (const id of await p.evaluate(() => __ARTE.MAPAS.map(m => m.id))) put('mapa-' + id, await p.evaluate(id => __ARTE.drawMapa(id), id)); await p.evaluate(() => { __ARTE.drawMapa('cinzar'); __ARTE.detalhe(false); }); // as malhas da luta usam menos faces
fs.mkdirSync('assets/malha', { recursive: true }); for (const k of ['arena', 'zeca', 'maia', 'tobias', 'marina', 'dante', 'barao']) fs.writeFileSync(`assets/malha/${k}.json`, await p.evaluate(k => JSON.stringify(k === 'arena' ? __ARTE.assaArena() : __ARTE.assa(__CZ.ROSTER.find(d => d.id === k))), k));
await b.close(); console.log('assets/arte', kb | 0, 'KB');
