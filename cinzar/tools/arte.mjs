// Prerenderiza os lutadores (retratos, corpos, caras da barra de vida e elenco) em assets/arte/*.webp.
// Rode depois de mudar algum lutador: node tools/build.mjs && node tools/arte.mjs && node tools/build.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..')); const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => { console.error(e.stack); process.exitCode = 1; });
await p.goto('file://' + path.resolve('dist/index.html') + '#arte'); await p.waitForFunction(() => window.__ARTE, null, { timeout: 60000 }); await p.evaluate(() => { __CZ.G.manual = true; });
fs.mkdirSync('assets/arte', { recursive: true }); let kb = 0; const put = (n, u) => { const d = Buffer.from(u.split(',')[1], 'base64'); kb += d.length / 1024; fs.writeFileSync(`assets/arte/${n}.webp`, d); };
put('elenco', await p.evaluate(() => __ARTE.drawCrew()));
for (let i = 0; i < 6; i++) { const r = await p.evaluate(i => { const d = __CZ.ROSTER[i], A = __ARTE; return { [`rosto-${d.id}`]: A.drawFace(d), [`caras-${d.id}`]: A.drawSheet(d), [`corpo-${d.id}-0`]: A.drawBust(d, 0), [`corpo-${d.id}-1`]: A.drawBust(d, 1) }; }, i); for (const n in r) put(n, r[n]); }
await b.close(); console.log('assets/arte', kb | 0, 'KB');
