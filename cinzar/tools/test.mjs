// Uso: node tools/test.mjs (tudo, em paralelo) | node tools/test.mjs ui|p0|p1|p2|sim|arcade
// Teste de ponta a ponta: menus, simulação CPU x CPU e capturas em .shots/
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'); const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); process.chdir(root); fs.mkdirSync('.shots', { recursive: true });
const part = process.argv[2];
if (!part) { const { spawn } = await import('node:child_process'); const q = ['p0', 'p1', 'p2', 'ui', 'sim', 'arcade']; let bad = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const n = q.shift(); await new Promise(r => { let o = ''; const c = spawn(process.execPath, ['tools/test.mjs', n]); c.stdout.on('data', x => o += x); c.stderr.on('data', x => o += x); c.on('close', k => { bad |= k; console.log(`[${n}]\n${o}`); r(); }); }); } })); process.exit(bad); }
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }), errs = [];
p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + root + '/dist/index.html'); await p.waitForFunction(() => window.__CZ, null, { timeout: 60000 });
await p.evaluate(() => { __CZ.G.manual = true; window.run = (s) => { for (let i = 0; i < s * 60; i++) __CZ.tick(1 / 60); }; window.shot = () => { for (let i = 0; i < 40; i++) __CZ.draw(1 / 20); }; });
const snap = async n => { await p.evaluate(() => shot()); await p.screenshot({ path: `.shots/${n}.png` }); };
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FALHA', m); if (!c) process.exitCode = 1; };
if (part === 'ui') {
await p.evaluate(() => run(1)); await snap('1-titulo');
await p.click('[data-go=arcade]');
for (let i = 0; i < 6; i++) { await p.evaluate(i => { __CZ.cfg.boss = 1; document.querySelector(`.face[data-i="${i}"]`).click(); run(0.5); }, i); await snap('2-sel' + i); }
await p.evaluate(() => { document.querySelector('.face[data-i="0"]').click(); }); await p.click('[data-a=ok]'); await snap('3-vs');
await p.evaluate(() => run(4.2)); ok(await p.evaluate(() => __CZ.G.phase === 'fight'), 'luta começa'); await snap('4-luta');
// botões de toque
const tap = async k => { const r = await p.locator(`[data-k=${k}]`).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };
const s0 = await p.evaluate(() => { const f = __CZ.G.fight; f.ai[1] = null; f.f[1].in = { x: 0, z: 0 }; f.f[1].st = 'idle'; f.f[0].st = 'idle'; f.f[0].pos.set(0, 0, 0); f.f[1].pos.set(0, 0, 1.4); return f.f[1].hp; });
for (let i = 0; i < 4; i++) { await tap('punch'); await p.evaluate(() => run(0.2)); } await snap('5-combo'); await p.evaluate(() => run(1));
ok(await p.evaluate(h => __CZ.G.fight.f[1].hp < h - 60, s0), 'botão Soco causa dano em combo');
const z = await p.locator('#stick').boundingBox(); await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2); await p.mouse.down(); await p.mouse.move(z.x + z.width, z.y + z.height / 2);
ok(await p.evaluate(() => { __CZ.draw(0.016); const f = __CZ.G.fight.f[0], a = f.pos.clone(); run(0.4); const d = f.pos.clone().sub(a), r = __CZ.scene && d.length(); return r > 0.8; }), 'analógico move'); await p.mouse.up();
await p.click('#pz'); ok(await p.evaluate(() => __CZ.G.scr === 'pause'), 'pausa'); await snap('6-pausa'); await p.evaluate(() => __CZ.back());
}
if (part[0] === 'p') {
// poderes e especiais de todos
for (const i of [+part[1] * 2, +part[1] * 2 + 1]) for (const k of ['power', 'ult']) {
  const d = await p.evaluate(([i, k]) => { const C = __CZ; C.G.mode = 'versus'; C.G.fight?.dispose(); C.G.fight = null; C.fx.clear(); C.G.sel = [i, i === 5 ? 0 : 5]; C.G.wins = [0, 0]; C.startFight(); run(1.4); const f = C.G.fight; f.ai[1] = null; Object.assign(f.f[1].in, { x: 0, z: 0, block: false, dash: 0, jump: 0 }); f.f[1].set("idle"); f.f[0].pos.set(0, 0, -2.5); f.f[1].pos.set(0, 0, 2.5); f.f[0].energy = 100; C.press(k); run(k === 'ult' ? 2.1 : 0.62); window.h0 = f.f[1]; return 0; }, [i, k]); await snap(`7-${i}-${k}`);
  const h = await p.evaluate(() => { run(3.5); return 1000 - h0.hp; }); ok(h > 40, `${k} do lutador ${i}: dano ${h | 0}`);
}
}
if (part === 'sim') {
// CPU x CPU
const sim = await p.evaluate(() => { const C = __CZ, w = Array(6).fill(0), out = []; let tot = 0, n = 0, to = 0; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if (a !== b) for (let r = 0; r < 2; r++) { C.G.fight?.dispose(); C.fx.clear(); C.G.fight = null; const x = new C.Fighter(C.ROSTER[a], 0), y = new C.Fighter(C.ROSTER[b], 1); const f = new C.Fight(C.scene, C.fx, x, y, { cpu: [1, 1] }); f.active = true; let t = 0; while (t < 120 && x.hp > 0 && y.hp > 0) { f.update(1 / 60); C.fx.update(1 / 60); t += 1 / 60; if (!isFinite(x.pos.x + y.pos.z)) throw new Error('NaN'); } if (t >= 120) to++; w[x.hp > y.hp ? a : b]++; tot += t; n++; f.dispose(); } return { w: w.map((v, i) => C.ROSTER[i].name + ' ' + v + '/20'), media: tot / n, to }; });
console.log(sim); ok(sim.media > 20 && sim.media < 100, 'duração média ' + sim.media.toFixed(0) + 's');
}
if (part === 'arcade') {
// arcade completo com vitória forçada
const arc = await p.evaluate(() => { const C = __CZ; C.G.fight = null; C.fx.clear(); C.cfg.boss = 0; C.select('arcade'); C.confirmPick(); let g = 0, log = []; while (g++ < 4000) { run(0.25); if (C.G.scr === 'hud' && C.G.phase === 'fight') { const b = C.G.fight.f[1]; b.inv = 0; b.st = 'idle'; b.guard = 0; C.G.fight.hurt(b, C.G.fight.f[0], { dmg: 3000, dir: b.pos.clone().normalize() }); } if (C.G.scr === 'res') { const x = document.querySelector('#res [data-p=next]'); log.push(document.querySelector('#res h2').textContent); if (!x) break; x.click(); } } return [log, C.cfg.boss]; }); console.log(arc); ok(arc[0].length === 5 && arc[1] === 1, 'arcade: 5 lutas e chefe liberado'); await snap('8-final');
await p.evaluate(() => { document.querySelector('#res [data-p=menu]').click(); document.querySelector('[data-go=opcoes]').click(); }); await snap('9-opcoes');
}
ok(!errs.length, 'sem erros de página ' + errs.slice(0, 4).join('\n')); await b.close();
