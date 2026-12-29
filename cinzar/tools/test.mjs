// Uso: node tools/test.mjs (tudo, em paralelo) | node tools/test.mjs ui|p0|p1|p2|pad|sim|arcade
// Teste de ponta a ponta: menus, simulação CPU x CPU e capturas em .shots/
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'); const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); process.chdir(root); fs.mkdirSync('.shots', { recursive: true });
const part = process.argv[2];
if (!part) { const { spawn } = await import('node:child_process'); const q = ['ui', 'p0', 'p1', 'p2', 'sim', 'pad', 'arcade']; let bad = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const n = q.shift(); await new Promise(r => { let o = ''; const c = spawn(process.execPath, ['tools/test.mjs', n]); c.stdout.on('data', x => o += x); c.stderr.on('data', x => o += x); c.on('close', k => { bad |= k; console.log(`[${n}]\n${o}`); r(); }); }); } })); process.exit(bad); }
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }), errs = [];
p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + root + '/dist/index.html'); await p.waitForFunction(() => window.__CZ, null, { timeout: 60000 });
await p.evaluate(() => { __CZ.G.manual = true; window.run = (s) => { for (let i = 0; i < s * 60; i++) __CZ.tick(1 / 60); }; window.shot = () => { for (let i = 0; i < 40; i++) __CZ.draw(1 / 20); }; });
const snap = async n => { await p.evaluate(() => shot()); await p.screenshot({ path: `.shots/${n}.png` }); };
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FALHA', m); if (!c) process.exitCode = 1; };
if (part === 'ui') {
ok(await p.evaluate(() => !document.querySelector('#load') && [...document.images].every(i => !i.getAttribute('src') || i.naturalWidth > 100)), 'abre direto, sem tela de carregamento, com as imagens prontas'); await p.evaluate(() => run(1)); await snap('1-abertura'); ok(await p.evaluate(() => __CZ.G.scr === 'splash'), 'abre na tela Toque para começar');
await p.touchscreen.tap(400, 200); ok(await p.evaluate(() => __CZ.G.scr === 'title'), 'toque leva ao menu');
const art = () => p.evaluate(() => document.querySelector('#art img').src.length + document.querySelector('#say2 p').textContent), arts = new Set(); for (const k of ['arcade', 'versus', 'pratica', 'galeria', 'como', 'opcoes']) { if (k !== 'arcade') await p.click(`[data-go=${k}]`); arts.add(await art()); } ok(arts.size === 6, 'imagem do menu muda em cada opção'); await snap('1-menu');
await p.click('[data-go=opcoes]'); ok(await p.evaluate(() => __CZ.G.scr === 'opts'), 'segundo toque entra'); await snap('9-opcoes'); await p.click('[data-o=back]'); await p.click('[data-go=como]'); await p.click('[data-enter]'); ok(await p.evaluate(() => __CZ.G.scr === 'how'), 'Entrar abre Como jogar'); await snap('9-como'); await p.click('[data-h]');
await p.click('[data-go=galeria]'); await p.click('[data-enter]'); ok(await p.locator('[data-a=ok]').count() === 0 && await p.evaluate(() => document.querySelector('#info').textContent.includes(__CZ.ROSTER[__CZ.G.pick].lore)), 'galeria mostra a história'); await snap('9-galeria'); await p.click('[data-a=back]');
await p.click('[data-go=arcade]'); await p.click('[data-enter]');
for (let i = 0; i < 6; i++) { await p.evaluate(i => { __CZ.cfg.boss = 1; document.querySelector(`.face[data-i="${i}"]`).click(); run(0.5); }, i); await snap('2-sel' + i); }
await p.evaluate(() => { document.querySelector('.face[data-i="0"]').click(); }); await p.click('[data-a=ok]'); ok(await p.locator('.lv').count() === 4, 'tela de dificuldade'); await snap('3-dif'); await p.click('[data-d="2"]'); ok(await p.evaluate(() => __CZ.cfg.level === 2), 'escolhe Difícil'); await p.waitForTimeout(1200); await snap('3-vs');
await p.evaluate(() => run(5)); ok(await p.evaluate(() => __CZ.G.phase === 'fight'), 'luta começa'); await snap('4-luta');
// botões de toque
const tap = async k => { const r = await p.locator(`[data-k=${k}]`).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };
const s0 = await p.evaluate(() => { const f = __CZ.G.fight; f.ai[1] = null; f.clearObjs(); f.cine = null; f.f.forEach(x => { x.reset(); }); f.f[1].st = 'idle'; f.f[0].st = 'idle'; f.f[0].pos.set(0, 0, 0); f.f[1].pos.set(0, 0, 1.4); return f.f[1].hp; });
for (let i = 0; i < 4; i++) { await tap('attack'); await p.evaluate(() => run(0.2)); } await snap('5-combo'); await p.evaluate(() => run(1)); 
ok(await p.evaluate(h => __CZ.G.fight.f[1].hp < h - 60, s0), 'botão Golpe faz combo');
const z = await p.locator('#stick').boundingBox(); await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2); await p.mouse.down(); await p.mouse.move(z.x + z.width, z.y + z.height / 2);
ok(await p.evaluate(() => { __CZ.draw(0.016); const f = __CZ.G.fight.f[0], a = f.pos.clone(); run(0.4); const d = f.pos.clone().sub(a), r = __CZ.scene && d.length(); return r > 0.8; }), 'analógico move'); await p.mouse.up();

const fire = (k, t, dy = 0) => p.evaluate(([k, t, dy]) => { const b = document.querySelector(`[data-k=${k}]`), r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: r.x + 9, clientY: r.y + r.height / 2 + dy, bubbles: true })); }, [k, t, dy]);
const st = () => p.evaluate(() => __CZ.G.fight.f[0].st);
await p.evaluate(() => run(1)); await fire('guard', 'pointerdown'); await p.evaluate(() => run(0.1)); ok(await st() === 'block', 'segurar Defesa bloqueia'); await fire('guard', 'pointerup'); await p.evaluate(() => run(0.05)); const tapDash = await st(); ok(tapDash === 'dash', 'toque em Defesa esquiva: ' + tapDash);
await p.evaluate(() => { run(1.2); const f = __CZ.G.fight.f; f[1].hp = 1000; f[0].pos.set(0, 0, 0); f[1].pos.set(0, 0, 1.4); }); await fire('attack', 'pointerdown'); await p.evaluate(() => { window.mx = 0; for (let i = 0; i < 100; i++) { run(1 / 60); mx = Math.max(mx, __CZ.G.fight.f[0].combo); } }); await fire('attack', 'pointerup'); ok(await p.evaluate(() => mx >= 4), 'segurar Golpe emenda 4 golpes');
await p.evaluate(() => run(1.5)); await fire('attack', 'pointerdown'); await fire('attack', 'pointermove', -90); await fire('attack', 'pointerup'); ok(await p.evaluate(() => { let y = 0, a = 0; for (let i = 0; i < 40; i++) { run(1 / 60); const f = __CZ.G.fight.f[0]; y = Math.max(y, f.y); a ||= f.st === 'atk' && f.y > 0; } return y > 0.8 && a; }), 'deslizar Golpe dá voadora');
// meia-lua com o dedo no analógico + Golpe
const swipe = (pts, k) => p.evaluate(([pts, k]) => { const F = __CZ.G.fight, [a, b] = F.f; F.clearObjs(); for (const [i, f] of F.f.entries()) { f.reset(); f.hp = 1000; f.pos.set(0, 0, i ? 2 : -2); f.yaw = i ? Math.PI : 0; } if (k < 0) { a.pos.z = 2; b.pos.z = -2; } run(0.1); for (let i = 0; i < 30; i++) __CZ.camera(1 / 30); run(0.7); const z = document.querySelector('#zone'), ev = (t, x, y) => z.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: 150 + x * 70, clientY: 260 - y * 70, bubbles: true })), e = __CZ.camera && a; void e; const s = Math.sign(window.scrX(b) - window.scrX(a)); ev('pointerdown', 0, 0); for (const [x, y] of pts) { ev('pointermove', x * s, y); run(0.05); } __CZ.press('attack'); ev('pointerup', 0, 0); run(0.05); const r = a.st + (a.esp ? a.esp.k : ''); run(1.6); return [r, 1000 - b.hp | 0, s]; }, [pts, k]);
await p.evaluate(() => { window.scrX = f => { const v = f.pos.clone(); v.project(__CZ.fx.cam); return v.x; }; __CZ.G.fight.ai[1] = null; __CZ.cfg.level = 1; });
for (const [n, pts, k] of [['meia-lua para o rival solta a magia', [[0, -1], [.7, -.7], [1, 0]], 0], ['meia-lua para trás avança', [[0, -1], [-.7, -.7], [-1, 0]], 1], ['baixo e cima sobe', [[0, -1], [0, 1]], 2]]) for (const lado of [1, -1]) { const r = await swipe(pts, lado); ok(r[0] === 'esp' + k, `${n} (${lado > 0 ? 'da esquerda' : 'trocado de lado'}): ${r}`); if (k === 0) ok(r[1] > 20, 'a magia acerta: ' + r[1]); }
{ const r = await swipe([[.9, 0], [1, 0]], 1); ok(r[0].startsWith('atk'), 'andar e bater não solta magia sem querer: ' + r[0]); }
await p.click('#pz'); ok(await p.evaluate(() => __CZ.G.scr === 'pause'), 'pausa'); await snap('6-pausa'); await p.evaluate(() => __CZ.back());
}
if (/^p\d/.test(part)) {
// poderes e especiais de todos
for (const i of [+part[1] * 2, +part[1] * 2 + 1]) for (const k of ['power', 'ult']) {
  const d = await p.evaluate(([i, k]) => { const C = __CZ; C.G.mode = 'versus'; C.G.fight?.dispose(); C.G.fight = null; C.fx.clear(); C.G.sel = [i, i === 5 ? 0 : 5]; C.G.wins = [0, 0]; C.startFight(); run(1.4); const f = C.G.fight; f.ai[1] = null; f.clearObjs(); f.cine = null; f.stop = 0; f.f.forEach(q => q.reset()); f.f[0].set('idle'); Object.assign(f.f[1].in, { x: 0, z: 0, block: false, dash: 0, jump: 0 }); f.f[1].set("idle"); f.f[0].pos.set(0, 0, -2.5); f.f[1].pos.set(0, 0, 2.5); f.f[0].energy = 100; C.press('magic') ; if (k === 'power') { f.f[0].in.ult = 0; f.f[0].in.power = 0.25; } run(k === 'ult' ? 2.1 : 0.62); window.h0 = f.f[1]; return 0; }, [i, k]); await snap(`7-${i}-${k}`);
  const h = await p.evaluate(() => { run(3.5); return 1000 - h0.hp; }); ok(h > 40, `${k} do lutador ${i}: dano ${h | 0}`);
}
}
if (part === 'p0') {
  const m = await p.evaluate(() => { const C = __CZ, F = C.G.fight, [a, b] = F.f, got = {}; const see = n => { C.tick(1 / 60); got[n] = [a.rig.mood, b.rig.mood]; }; a.reset(); b.reset(); F.active = true; F.o.cpu = [null, 'idle']; run(0.2); a.set('cast'); see('poder'); b.stun = 0.4; b.set('hit'); see('apanha'); b.set('down'); see('caido'); a.set('win'); see('vitoria'); b.hp = 0; b.set('down'); see('nocaute'); return got; });
  ok(m.poder[0] === 'roar' && m.apanha[1] === 'hurt' && m.caido[1] === 'dizzy' && m.vitoria[0] === 'win' && m.nocaute[1] === 'ko', 'rosto muda na luta ' + JSON.stringify(m));
}
if (part === 'sim') {
// CPU x CPU
const sim = await p.evaluate(() => { const C = __CZ, w = Array(6).fill(0), out = []; let tot = 0, n = 0, to = 0; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if (a !== b) for (let r = 0; r < 2; r++) { C.G.fight?.dispose(); C.fx.clear(); C.G.fight = null; const x = new C.Fighter(C.ROSTER[a], 0), y = new C.Fighter(C.ROSTER[b], 1); const f = new C.Fight(C.scene, C.fx, x, y, { cpu: [1, 1] }); f.active = true; let t = 0; while (t < 120 && x.hp > 0 && y.hp > 0) { f.update(1 / 60); C.fx.update(1 / 60); t += 1 / 60; if (!isFinite(x.pos.x + y.pos.z)) throw new Error('NaN'); } if (t >= 120) to++; w[x.hp > y.hp ? a : b]++; tot += t; n++; f.dispose(); } return { w: w.map((v, i) => C.ROSTER[i].name + ' ' + v + '/20'), media: tot / n, to }; });
console.log(sim); ok(sim.media > 20 && sim.media < 100, 'duração média ' + sim.media.toFixed(0) + 's');
}
if (part === 'pad') {
// controle: a mesma ponte que o Android usa, sem encostar na tela
const B = (b, t = 0.05) => p.evaluate(([b, t]) => { __PAD.btn(b, 1); run(t); __PAD.btn(b, 0); run(0.05); }, [b, t]), scr = () => p.evaluate(() => __CZ.G.scr);
await p.evaluate(() => { __CZ.cfg.simple = 0; }); await B('A'); ok(await scr() === 'title', 'controle: qualquer botão começa');
await B('D'); ok(await p.evaluate(() => document.querySelector('.it.on').dataset.go) === 'versus', 'controle: direcional desce o menu'); await p.evaluate(() => { __PAD.axis(0, 0.9, 0, 0, 0, 0); run(0.1); __PAD.axis(0, 0, 0, 0, 0, 0); run(0.05); }); ok(await p.evaluate(() => document.querySelector('.it.on').dataset.go) === 'pratica', 'controle: analógico desce o menu'); await B('U');
await B('A'); ok(await scr() === 'select', 'controle: A entra'); await B('R'); await B('R'); ok(await p.evaluate(() => __CZ.G.pick) === 1, 'controle: escolhe lutador'); await snap('p-selecao'); await B('A'); await B('A'); ok(await scr() === 'diff', 'controle: confirma os dois'); await B('R'); await B('R'); await snap('p-dif'); await B('A'); ok(await scr() === 'vs', 'controle: dificuldade');
await p.evaluate(() => run(5.2)); ok(await p.evaluate(() => document.body.classList.contains('nopad') && getComputedStyle(document.querySelector('#pad')).display === 'none'), 'controle: botões da tela somem'); await snap('p-luta');
const rs = () => p.evaluate(() => { const F = __CZ.G.fight; F.ai[1] = null; F.clearObjs(); F.cine = null; F.stop = 0; for (const [i, f] of F.f.entries()) { f.reset(); f.pos.set(0, 0, i ? 1.4 : 0); f.yaw = i ? Math.PI : 0; } run(0.05); }), me = f => p.evaluate(f);
for (const [b, st, m] of [['X', 'atk', 'X golpeia'], ['Y', 'atk', 'Y chuta'], ['B', 'cast', 'B solta poder'], ['RB', 'dash', 'RB esquiva']]) { await rs(); const g = await p.evaluate(b => { __PAD.btn(b, 1); run(0.05); const s = __CZ.G.fight.f[0].st; __PAD.btn(b, 0); return s; }, b); ok(g === st, 'controle: ' + m + ' (' + g + ')'); }
await rs(); ok(await me(() => { __PAD.btn('A', 1); run(0.15); __PAD.btn('A', 0); return __CZ.G.fight.f[0].y > 0.3; }), 'controle: A pula'); await rs(); ok(await me(() => { __PAD.axis(0, 0, 0, 0, 1, 0); run(0.1); const a = __CZ.G.fight.f[0].st; __PAD.axis(0, 0, 0, 0, 0, 0); run(0.1); return a === 'block' && __CZ.G.fight.f[0].st === 'idle'; }), 'controle: LT defende e solta');
await rs(); ok(await me(() => { __CZ.G.fight.f[0].energy = 100; __PAD.axis(0, 0, 0, 0, 0, 1); run(0.1); __PAD.axis(0, 0, 0, 0, 0, 0); return !!__CZ.G.fight.cine; }), 'controle: RT solta o especial');
await rs(); ok(await me(() => { __CZ.G.fight.f[1].pos.set(0, 0, 6); run(0.1); const a = __CZ.G.fight.f[0].pos.clone(); __PAD.axis(-0.9, 0, 0, 0, 0, 0); run(0.5); __PAD.axis(0, 0, 0, 0, 0, 0); return __CZ.G.fight.f[0].pos.distanceTo(a) > 0.8; }), 'controle: analógico anda');
await rs(); ok(await me(() => { __PAD.btn('X', 1); let m = 0; for (let i = 0; i < 100; i++) { run(1 / 60); m = Math.max(m, __CZ.G.fight.f[0].combo); } __PAD.btn('X', 0); return m; }) >= 4, 'controle: segurar X emenda combo');
await B('START'); ok(await scr() === 'pause', 'controle: Start pausa'); await B('D'); await B('D'); await snap('p-pausa'); await B('START'); ok(await scr() === 'hud', 'controle: Start volta'); const np = () => p.evaluate(() => document.body.classList.contains('nopad')); await p.touchscreen.tap(400, 300); ok(await np(), 'controle ligado: encostar na tela não traz os botões');
await p.evaluate(() => { const F = __CZ.G.fight; F.f[1].inv = 0; F.f[1].set('idle'); for (let r = 0; r < 3 && __CZ.G.scr === 'hud'; r++) { F.f[1].hp = 1; F.f[1].inv = 0; F.f[1].guard = 0; F.hurt(F.f[1], F.f[0], { dmg: 999, unblock: 1, dir: F.f[0].fwd() }); run(6); } }); ok(await scr() === 'res', 'luta acaba no painel de resultado'); await p.touchscreen.tap(700, 60); ok(await np(), 'fim da luta com controle: botões da tela continuam escondidos'); await snap('p-fim');
await B('A'); ok(await scr() === 'vs' && await np(), 'controle: A pede revanche'); await p.evaluate(() => run(5)); await p.evaluate(() => __PAD.conn(0)); ok(!(await np()) && await scr() === 'pause', 'controle desligado: pausa e botões voltam');
}
if (part === 'arcade') {
// arcade completo com vitória forçada
const arc = await p.evaluate(() => { const C = __CZ; C.G.fight = null; C.fx.clear(); C.cfg.boss = 0; C.select('arcade'); C.confirmPick(); document.querySelector('[data-d="1"]').click(); let g = 0, log = []; while (g++ < 4000) { run(0.25); if (C.G.scr === 'hud' && C.G.phase === 'fight') { const b = C.G.fight.f[1]; b.inv = 0; b.st = 'idle'; b.guard = 0; C.G.fight.hurt(b, C.G.fight.f[0], { dmg: 3000, dir: b.pos.clone().normalize() }); } if (C.G.scr === 'res') { const x = document.querySelector('#res [data-p=next]'); log.push(document.querySelector('#res h2').textContent); if (!x) break; x.click(); } } return [log, C.cfg.boss]; }); console.log(arc); ok(arc[0].length === 5 && arc[1] === 1, 'arcade: 5 lutas e chefe liberado'); await snap('8-final');
await p.evaluate(() => { document.querySelector('#res [data-p=menu]').click(); }); ok(await p.evaluate(() => __CZ.G.scr === 'title'), 'volta ao menu');
}
ok(!errs.length, 'sem erros de página ' + errs.slice(0, 4).join('\n')); await b.close();
