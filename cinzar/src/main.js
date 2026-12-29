// Fluxo do jogo: menus, câmera, controles, placar e modos.
import * as THREE from 'three';
import f5 from '../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-500-normal.woff2';
import f8 from '../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-800-normal.woff2';
import { ROSTER, byId, Rig, POSES } from './fighters.js';
import { buildArena } from './arena.js';
import { FX } from './fx.js';
import { Fight, Fighter, AI, HP, POWER_COST } from './fight.js';
import { sfx, music, unlock, vol, setVol } from './audio.js';

for (const [u, w] of [[f5, 500], [f8, 800]]) { const f = new FontFace('Saira', `url(${u})`, { weight: w }); f.load().then(x => document.fonts.add(x)); }
const $ = s => document.querySelector(s), LEVELS = ['Fácil', 'Normal', 'Difícil', 'Brutal'], V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------ opções salvas
const cfg = { level: 1, rounds: 2, time: 90, music: 3, sfx: 4, quality: 1, shake: 1, vibra: 1, boss: 0, best: 0 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cinzar') || '{}')); } catch { /* sem armazenamento */ }
const save = () => { try { localStorage.setItem('cinzar', JSON.stringify(cfg)); } catch { /* idem */ } };

const R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 2, 0.1, 400), arena = buildArena(scene), fx = new FX(scene);
let auto = 1;
function size() {
  const w = innerWidth, h = innerHeight, q = [0.8, 1.35, 2][cfg.quality]; R.setPixelRatio(Math.max(0.5, Math.min(devicePixelRatio || 1, q) * auto)); R.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix(); fx.mat.uniforms.h.value = h * R.getPixelRatio() * 1.05; arena.sun.castShadow = cfg.quality > 0;
  const s = window.__SAFE || { l: 0, r: 0 }; document.documentElement.style.setProperty('--sl', s.l + 'px'); document.documentElement.style.setProperty('--sr', s.r + 'px');
}
function applyCfg() { vol.music = cfg.music / 5; vol.sfx = cfg.sfx / 5; setVol(); size(); save(); }

// ------------------------------------------------------------ retratos dos lutadores
const faces = {};
function portraits() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 20); s.add(new THREE.HemisphereLight(0xffffff, 0x8a6a70, 2)); const l = new THREE.DirectionalLight(0xffffff, 2.6); l.position.set(3, 4, 4); s.add(l);
  R.setPixelRatio(1); R.setSize(320, 320, false);
  for (const d of ROSTER) {
    const r = new Rig(d); s.background = new THREE.Color(d.color).multiplyScalar(0.42); s.add(r.root); r.update(1, POSES.stance, 99); r.root.rotation.y = 0.45; r.root.updateMatrixWorld(true);
    const h = r.j.hd.getWorldPosition(V(0, 0, 0)); c.position.set(h.x, h.y + 0.12, h.z + (d.boss ? 4.4 : 2.1)); c.lookAt(h.x, h.y + (d.boss ? 0 : 0.06), h.z); R.render(s, c); faces[d.id] = `url(${R.domElement.toDataURL('image/jpeg', 0.86)})`; s.remove(r.root);
  }
}

// ------------------------------------------------------------ estado
const G = { scr: '', mode: 'arcade', fight: null, show: [], pick: 0, sel: [0, 1], step: 0, stage: 0, order: [], wins: [0, 0], round: 1, clock: 90, phase: '', pt: 0, slow: 1, t: 0, dummy: 'idle' };
function show(id) { G.scr = id; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id || (id === 'pause' && e.id === 'hud'))); }
function clearShow() { for (const r of G.show) scene.remove(r.root); G.show = []; }
function endFight() { if (G.fight) { G.fight.dispose(); G.fight = null; } fx.clear(); }
function stand(id, x, z, yaw, pose) { const r = new Rig(byId(id)); r.root.position.set(x, 0, z); r.root.rotation.y = yaw; r.pose = pose; scene.add(r.root); G.show.push(r); return r; }

function title() {
  endFight(); clearShow(); show('title'); music('menu');
  stand('ferrugem', 2, -1.6, -0.15, POSES.stance); stand('lume', -0.35, 1, 0.25, POSES.stance); stand('bumbo', 3.7, 1, -0.6, POSES.stance);
}
const lockd = i => ROSTER[i].boss && !cfg.boss && G.mode !== 'pratica' && G.step === 0;
function select(mode) { G.mode = mode; G.step = 0; G.pick = G.sel[0]; endFight(); show('select'); music('menu'); if (lockd(G.pick)) G.pick = 0; drawSelect(); }
function drawSelect() {
  const d = ROSTER[G.pick]; clearShow(); const r = stand(d.id, 0, 0, 0.35, POSES.proud); r.update(1, POSES.proud, 99);
  $('#who').textContent = G.step ? 'Escolha o rival' : 'Escolha seu lutador'; $('#info').style.setProperty('--c', d.css);
  $('#info').innerHTML = `<h2>${d.name}</h2><div>${d.title}</div><dl>${['Força', 'Velocidade', 'Poder'].map((n, i) => `<dt>${n}</dt><dd><i style="width:${d.stats[i] * 20}%"></i></dd>`).join('')}</dl><p><b>${d.pName}</b><br>${d.pDesc}</p><p><b>${d.uName}</b><br>${d.uDesc}</p>`;
  $('#row').innerHTML = ROSTER.map((e, i) => `<button class="face${i === G.pick ? ' on' : ''}${lockd(i) ? ' lock' : ''}" aria-label="${e.name}" data-i="${i}" style="--c:${e.css};background-image:${faces[e.id]}"></button>`).join('') + '<button class="btn dim" data-a="back">Voltar</button><button class="btn hot" style="margin-left:0" data-a="ok">Confirmar</button>';
}
$('#row').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.i) { const i = +b.dataset.i; if (lockd(i)) { $('#who').textContent = 'Vença o Arcade para liberar o Ferrugem'; return sfx('block'); } G.pick = i; sfx('ui'); return drawSelect(); }
  if (b.dataset.a === 'back') { sfx('ui'); if (G.step) { G.step = 0; G.pick = G.sel[0]; drawSelect(); } else title(); } else confirmPick();
});
function confirmPick() {
  sfx('ok'); G.sel[G.step] = G.pick;
  if (G.mode === 'arcade') { G.stage = 0; G.order = ROSTER.map((_, i) => i).filter(i => i !== G.pick && !ROSTER[i].boss).sort(() => Math.random() - 0.5); G.order.push(ROSTER.findIndex(r => r.boss)); return versus(); }
  if (G.step === 0) { G.step = 1; G.pick = G.sel[1]; return drawSelect(); } versus();
}
function versus() {
  clearShow(); endFight(); if (G.mode === 'arcade') G.sel[1] = G.order[G.stage]; const [a, b] = G.sel.map(i => ROSTER[i]); show('vs');
  for (const [q, d] of [['.a', a], ['.b', b]]) { const h = $('#vs ' + q); h.style.setProperty('--c', d.css); h.style.backgroundImage = faces[d.id]; h.querySelector('b').textContent = d.name; }
  $('#say span').textContent = G.mode === 'arcade' ? `Luta ${G.stage + 1} de ${G.order.length} — ${b.name}: “${b.line}”` : G.mode === 'pratica' ? 'Prática' : `Versus CPU — ${LEVELS[cfg.level]}`;
  sfx('boom'); G.pt = 0; G.wins = [0, 0]; G.round = 1;
}
function startFight() {
  clearShow();
  const [a, b] = G.sel.map(i => new Fighter(ROSTER[i], 0)); b.side = 1; b.reset(); const boss = G.mode === 'arcade' && b.def.boss, lv = G.mode === 'arcade' ? Math.min(3, cfg.level + (G.stage > 2 ? 1 : 0)) : cfg.level;
  G.fight = new Fight(scene, fx, a, b, { cpu: [null, G.mode === 'pratica' ? G.dummy : lv], dmg: [1, G.mode === 'arcade' ? [0.6, 0.85, 1, 1.15][cfg.level] : 1], on: event }); G.rage = false; G.isBoss = boss; music(boss ? 'chefe' : 'luta'); buildHud(); show('hud'); newRound();
}
function newRound() { G.fight.resetRound(); G.clock = cfg.time; G.phase = 'intro'; G.pt = 0; G.slow = 1; G.fight.active = false; fx.clear(); G.camSnap = true; stickReset(); msg(G.mode === 'pratica' ? 'Prática' : G.wins[0] + 1 === cfg.rounds && G.wins[1] + 1 === cfg.rounds ? 'Round final' : `Round ${G.round}`); }
let msgT = 0;
function msg(t, sm, dur = 1.1) { const m = $('#msg'); m.className = sm ? 'sm' : ''; void m.offsetWidth; m.classList.add('pop'); m.textContent = t; msgT = dur; }
const buzz = n => { if (cfg.vibra && navigator.vibrate) try { navigator.vibrate(n); } catch { /* sem vibração */ } };
function event(k, f, heavy) {
  if (k === 'hit') { const e = $('#h' + f.side); if (f.combo > 1) { e.innerHTML = `<em>${f.combo}</em> golpes`; e.classList.add('on'); } if (heavy) buzz(f.side ? 60 : 25); }
  if (k === 'ult') msg(f.def.uName, true, 1.3); if (k === 'guard') msg('Defesa quebrada', true, 0.8);
  if (k === 'ko' && G.phase === 'fight') { G.phase = 'ko'; G.pt = 0; G.fight.active = false; G.fight.clearObjs(); G.slow = 0.25; msg('Nocaute!', false, 1.6); sfx('bell'); buzz(150); }
}

// ------------------------------------------------------------ placar e botões
const BTN = [['punch', 'Soco', 11, 3, 12.5, '#c93f2c'], ['kick', 'Chute', 10.5, 15.5, 7, '#c06a14'], ['jump', 'Pulo', 9.5, 14.5, 18.5], ['power', 'Poder', 10.5, 2.5, 15.2, '#2374a8'], ['ult', 'Especial', 10.5, 3, 27, '#8a6a00'], ['dash', 'Esquiva', 9, 26.5, 5], ['block', 'Defesa', 9.5, 25.5, 15.5]];
BTN[0][4] = 3; BTN[0][3] = 3.5;
let U = null;
function buildHud() {
  const f = G.fight.f; const bar = (i, s) => `<div class="bar ${s}" style="--c:${f[i].def.css}"><div class="pic" style="background-image:${faces[f[i].def.id]}"></div><div class="in"><b>${f[i].def.name}</b><span class="wins">${'<s></s>'.repeat(G.mode === 'pratica' ? 0 : cfg.rounds)}</span><div class="hp"><i class="lag"></i><i class="now"></i></div><div class="en"><i></i></div><div class="gd"><i></i></div></div></div>`;
  $('#hud').innerHTML = bar(0, 'l') + bar(1, 'r') + `<div id="clock"></div><div class="hits" id="h0"></div><div class="hits" id="h1"></div><div id="msg"></div><div id="pad"><div id="zone"><div id="stick"><div id="knob"></div></div></div>${BTN.map(([k, n, s, x, y, c]) => `<button class="k" data-k="${k}" style="--s:${s};--x:${x};--y:${y}${c ? ';--kc:' + c + 'cc' : ''}">${n}</button>`).join('')}</div><button id="pz">Pausa</button>`;
  U = ['.l', '.r'].map(s => ({ lag: $(s + ' .lag'), now: $(s + ' .now'), hp: $(s + ' .hp'), en: $(s + ' .en'), e: $(s + ' .en i'), g: $(s + ' .gd i'), w: [...document.querySelectorAll(s + ' .wins s')] }));
  bindPad(); $('#pz').onclick = pause;
}
function drawHud() {
  const f = G.fight.f;
  f.forEach((p, i) => { const u = U[i]; u.lag.style.transform = `scaleX(${p.shownHp / HP})`; u.now.style.transform = `scaleX(${p.hp / HP})`; u.hp.classList.toggle('low', p.hp < HP * 0.25); u.e.style.transform = `scaleX(${p.energy / 100})`; u.en.classList.toggle('full', p.energy >= 100); u.g.style.transform = `scaleX(${Math.max(0, p.guard) / 100})`; u.w.forEach((s, k) => s.classList.toggle('on', k < G.wins[i])); if (p.comboT <= 0) $('#h' + i).classList.remove('on'); });
  $('#clock').textContent = G.mode === 'pratica' || !cfg.time ? '∞' : Math.ceil(Math.max(0, G.clock));
  $('[data-k=power]').classList.toggle('off', f[0].energy < POWER_COST); const u = $('[data-k=ult]'); u.classList.toggle('off', f[0].energy < 100); u.classList.toggle('rdy', f[0].energy >= 100);
}

// ------------------------------------------------------------ controles
const st = { id: null, x: 0, y: 0 }, keys = {}, held = {};
function press(k) { if (G.scr === 'hud' && G.fight) { if (k === 'block') held.block = true; else G.fight.f[0].in[k] = 0.22; } }
function stickReset() { st.id = null; st.x = st.y = 0; held.block = false; const k = $('#knob'); if (k) k.style.transform = ''; }
function bindPad() {
  const z = $('#zone'), s = $('#stick'), k = $('#knob');
  const mv = e => { const b = s.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } st.x = x; st.y = y; k.style.transform = `translate(${x * r * 0.75}px,${y * r * 0.75}px)`; };
  z.onpointerdown = e => { if (st.id !== null) return; st.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch { /* evento sintético */ } mv(e); }; z.onpointermove = e => { if (e.pointerId === st.id) mv(e); };
  z.onpointerup = z.onpointercancel = e => { if (e.pointerId === st.id) { st.id = null; st.x = st.y = 0; k.style.transform = ''; } };
  document.querySelectorAll('.k').forEach(b => { const n = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* idem */ } b.classList.add('d'); press(n); }; b.onpointerup = b.onpointercancel = () => { b.classList.remove('d'); if (n === 'block') held.block = false; }; });
}
const KM = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'power', KeyI: 'ult', Space: 'jump', ShiftLeft: 'dash', KeyU: 'block' };
addEventListener('keydown', e => { if (e.repeat) return; unlock(); keys[e.code] = 1; if (KM[e.code] && G.scr === 'hud') { e.preventDefault(); document.body.classList.add('nopad'); press(KM[e.code]); } if (e.code === 'Escape' || e.code === 'KeyP') back(); });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'KeyU') held.block = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
addEventListener('pointerdown', e => { unlock(); if (e.pointerType === 'touch') document.body.classList.remove('nopad'); }, true); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && G.scr === 'hud') pause(); });
function readInput(dt) {
  const f = G.fight.f[0], I = f.in; if (G.fight.ai[0]) return; for (const k of ['punch', 'kick', 'power', 'ult', 'jump', 'dash']) I[k] = Math.max(0, I[k] - dt);
  let x = st.x, y = -st.y; const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
  if (Math.hypot(x, y) < 0.18) x = y = 0; const d = cam.getWorldDirection(V(0, 0, 0)); d.y = 0; d.normalize(); I.x = d.x * y - d.z * x; I.z = d.z * y + d.x * x; I.block = !!held.block;
}

// ------------------------------------------------------------ painéis
const moves = d => `<div class="mv"><b>Soco 4x</b><span>Combo que joga longe</span><b>Soco, Soco, Chute</b><span>Combo misto</span><b>Chute, Chute</b><span>Lança o rival para o alto</span><b>Pulo + Chute</b><span>Voadora</span><b>Poder</b><span>${d.pName}: ${d.pDesc}</span><b>Especial</b><span>${d.uName}: energia cheia</span><b>Defesa</b><span>Segure. Muitos golpes quebram</span><b>Esquiva</b><span>Atravessa ataques por um instante</span></div>`;
const DUM = { idle: 'Parado', block: 'Defendendo', 1: 'Lutando' };
function pause() {
  if (G.scr !== 'hud' || !G.fight) return; sfx('ui'); stickReset(); show('pause');
  $('#pause').innerHTML = `<div class="menu"><h2>Pausa</h2><button class="btn hot" data-p="go">Continuar</button>${G.mode === 'pratica' ? `<button class="btn" data-p="dummy">Rival: ${DUM[G.dummy]}</button>` : ''}<button class="btn" data-p="re">Recomeçar</button><button class="btn dim" data-p="sel">Trocar lutador</button><button class="btn dim" data-p="menu">Menu inicial</button></div>${moves(G.fight.f[0].def)}`;
}
$('#pause').addEventListener('click', e => { const p = e.target.dataset.p; if (!p) return; sfx('ok'); if (p === 'go') show('hud'); if (p === 'dummy') { G.dummy = G.dummy === 'idle' ? 'block' : G.dummy === 'block' ? 1 : 'idle'; const f = G.fight.f[1]; Object.assign(f.in, { x: 0, z: 0, block: false }); G.fight.ai[1] = new AI(G.fight, f, G.dummy); e.target.textContent = 'Rival: ' + DUM[G.dummy]; } if (p === 're') { G.wins = [0, 0]; G.round = 1; G.rage = false; show('hud'); newRound(); } if (p === 'sel') select(G.mode); if (p === 'menu') title(); });
function result(won) {
  const last = G.mode === 'arcade' && won && G.stage === G.order.length - 1, me = G.fight.f[0].def, foe = G.fight.f[1].def; let h = won ? 'Vitória' : 'Derrota', t = won ? `${me.name} venceu ${foe.name}.` : `${foe.name} venceu desta vez.`;
  if (last) { h = 'Cinzar respira'; t = `A fornalha apagou. Entre as rachaduras, ${me.name} viu a primeira brasa esfriar e virar chão de novo.${cfg.boss ? '' : ' Ferrugem liberado para jogar!'}`; cfg.boss = 1; save(); }
  const main = G.mode === 'arcade' ? (last ? ['menu', 'Menu inicial'] : won ? ['next', 'Próxima luta'] : ['re', 'Tentar de novo']) : ['re', 'Revanche'];
  $('#res').innerHTML = `<div class="menu"><h2>${h}</h2><p>${t}</p><button class="btn hot" data-p="${main[0]}">${main[1]}</button><button class="btn" data-p="sel">Trocar lutador</button>${last ? '' : '<button class="btn dim" data-p="menu">Menu inicial</button>'}</div>`; show('res');
}
$('#res').addEventListener('click', e => { const p = e.target.dataset.p; if (!p) return; sfx('ok'); if (p === 'next') { G.stage++; versus(); } if (p === 're') versus(); if (p === 'sel') select(G.mode); if (p === 'menu') title(); });
const OPT = [['level', 'Dificuldade', LEVELS], ['rounds', 'Vitórias para ganhar', { 1: '1 round', 2: '2 rounds', 3: '3 rounds' }], ['time', 'Tempo do round', { 60: '60 segundos', 90: '90 segundos', 0: 'Sem limite' }], ['music', 'Música', [0, 1, 2, 3, 4, 5]], ['sfx', 'Efeitos', [0, 1, 2, 3, 4, 5]], ['quality', 'Gráficos', ['Leve', 'Médio', 'Alto']], ['shake', 'Tremor da câmera', ['Não', 'Sim']], ['vibra', 'Vibração', ['Não', 'Sim']]];
function options() { show('opts'); $('#opts').innerHTML = `<div class="menu"><h2>Opções</h2><button class="btn hot" data-o="back">Voltar</button></div><div class="opt">${OPT.map(([k, n, v]) => `<span>${n}</span><button data-o="${k}">${v[cfg[k]]}</button>`).join('')}</div>`; }
$('#opts').addEventListener('click', e => { const o = e.target.dataset.o; if (!o) return; if (o === 'back') { sfx('ok'); return title(); } const v = OPT.find(x => x[0] === o)[2], ks = Object.keys(v).map(Number); cfg[o] = ks[(ks.indexOf(cfg[o]) + 1) % ks.length]; auto = 1; applyCfg(); sfx('ui'); options(); });
$('#title').addEventListener('click', e => { const g = e.target.dataset.go; if (!g) return; sfx('ok'); g === 'opcoes' ? options() : select(g); });
function back() { if (G.scr === 'hud') pause(); else if (G.scr === 'pause') show('hud'); else if (G.scr === 'title') return 'exit'; else if (G.scr === 'select' && G.step) { G.step = 0; G.pick = G.sel[0]; drawSelect(); } else if (G.scr !== 'vs') title(); return 'ok'; }

// ------------------------------------------------------------ câmera
const cp = V(0, 3, 9), ct = V(0, 1, 0); let camYaw = 0;
function camera(dt) {
  let p, t, k = 4, fov = 50; const w = G.t;
  if (G.fight && ['hud', 'pause', 'res'].includes(G.scr)) {
    const [a, b] = G.fight.f, dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), c = G.fight.cine; if (d > 0.8) { const y = Math.atan2(dx, dz); camYaw += Math.atan2(Math.sin(y - camYaw), Math.cos(y - camYaw)) * Math.min(1, dt * (d < 2.2 ? 1.8 : 4.5)); if (G.camSnap) camYaw = y; }
    const s = Math.sin(camYaw), o = Math.cos(camYaw), big = Math.max(a.def.scale, b.def.scale);
    if (c) { const y = c.f.yaw + 0.5 - c.t * 0.5, z = c.f.def.scale; p = V(c.f.pos.x + Math.sin(y) * 3 * z, 1.1 * z, c.f.pos.z + Math.cos(y) * 3 * z); t = V(c.f.pos.x, 1.25 * z, c.f.pos.z); k = 11; fov = 46; }
    else if (G.phase === 'win') { const f = G.winner || a, y = f.yaw + 0.4 + G.pt * 0.15, z = f.def.scale; p = V(f.pos.x + Math.sin(y) * 3.6 * z, 1.4 * z, f.pos.z + Math.cos(y) * 3.6 * z); t = V(f.pos.x, 1.05 * z, f.pos.z); }
    else { const back = 4.3 + big * 0.7 + Math.min(3, d * 0.16), sd = 1.35 * a.def.scale ** 1.6 + Math.max(0, 2.6 - d) * 0.75; p = V(a.pos.x - s * back - o * sd, 2.35 + big * 0.35 + a.y * 0.4, a.pos.z - o * back + s * sd); const m = Math.min(0.62, 0.45 + d * 0.02); t = V(a.pos.x + dx * m, 1.05 + (a.y + b.y) * 0.2 + (big - 1) * 0.4, a.pos.z + dz * m); k = 9; if (G.phase === 'intro') { const e = Math.max(0, 1 - G.pt / 1.1); p.x += o * 5 * e; p.y += 2.5 * e; } }
    if (G.camSnap) { cp.copy(p); ct.copy(t); G.camSnap = false; }
  } else if (G.scr === 'select') { const z = ROSTER[G.pick].scale; p = V(-0.5 * z, 1.45 * z, 4 * z); t = V(-0.95 * z, 0.93 * z, 0); k = 7; }
  else { p = V(-1.8 + Math.sin(w * 0.18) * 0.7, 1.15, 6.2); t = V(0.3, 1.75, -1); k = 3; }
  const q = 1 - Math.exp(-dt * k); cp.lerp(p, q); ct.lerp(t, q); cam.position.copy(cp); if (cfg.shake && fx.shake > 0) { const s = fx.shake * fx.shake * 0.9; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; } cam.position.y = Math.max(0.35, cam.position.y); cam.lookAt(ct); if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * q; cam.updateProjectionMatrix(); }
}

// ------------------------------------------------------------ quadro
function tick(dt) {
  G.t += dt; if (msgT > 0 && (msgT -= dt) <= 0 && $('#msg')) $('#msg').textContent = '';
  if (G.scr === 'vs' && (G.pt += dt) > 2.4) startFight();
  if (G.fight && G.scr === 'hud') {
    const F = G.fight, [a, b] = F.f; G.pt += dt;
    if (G.phase === 'intro' && G.pt > 1.3) { G.phase = 'fight'; F.active = true; msg('Lutem!', false, 0.7); sfx('bell'); }
    if (G.phase === 'fight') {
      if (G.mode === 'pratica') { a.energy = Math.max(a.energy, 100); for (const p of [a, b]) if (F.foe(p).comboT <= 0 || p.hp < 260) p.hp = Math.min(HP, p.hp + dt * 900 + (p.hp < 260 ? 400 : 0)); }
      else if (cfg.time && !F.cine) { G.clock -= dt; if (G.clock <= 0) { G.phase = 'ko'; G.pt = 0; F.active = false; F.clearObjs(); msg('Tempo!', false, 1.4); sfx('bell'); } }
      if (G.isBoss && !G.rage && b.hp < HP * 0.5) { G.rage = true; b.energy = 100; F.o.dmg[1] *= 1.15; msg('Ferrugem superaqueceu!', true, 1.6); fx.shake = 0.6; fx.ring(b.pos.clone().setY(0.1), 0xff5a2e, 0.5, 9, 0.7); sfx('boom'); }
    }
    if (G.phase === 'ko') { if (G.pt > 0.9) G.slow = 1; if (G.pt > 2) { const tie = Math.abs(a.hp - b.hp) < 0.5; G.phase = 'win'; G.pt = 0; if (tie) { G.wins[0]++; G.wins[1]++; if (G.wins[0] >= cfg.rounds) G.wins = [cfg.rounds - 1, cfg.rounds - 1]; G.winner = null; msg('Empate'); } else { G.winner = a.hp > b.hp ? a : b; G.wins[G.winner.side]++; G.winner.y = 0; G.winner.vy = 0; G.winner.rig.spin = 0; G.winner.set('win'); msg(G.winner.def.name + ' vence!', true, 2.2); } } }
    else if (G.phase === 'win' && G.pt > 2.6) { if (G.winner && G.wins[G.winner.side] >= cfg.rounds) { result(G.winner === a); } else { G.round++; newRound(); } }
    readInput(dt); if (F === G.fight) F.update(dt * G.slow);
  }
  for (const r of G.show) r.update(dt, r.pose, 6);
  if (G.scr !== 'pause') fx.update(dt * (G.fight?.stop > 0 ? 0.35 : G.slow));
}
let last = 0, slowN = 0;
function loop(t) {
  requestAnimationFrame(loop); if (G.manual) return; const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0.001, raw));
  if (raw < 0.2 && G.scr === 'hud') { slowN = Math.max(0, slowN + (raw > 0.027 ? 1 : -1)); if (slowN > 90 && auto > 0.55) { auto *= 0.82; slowN = 0; size(); } }
  tick(dt); draw(dt);
}
function draw(dt) { camera(dt); arena.update(dt, G.t, G.fight ? G.fight.f[0].pos.clone().lerp(G.fight.f[1].pos, 0.5) : ct); if (G.fight && G.scr === 'hud') drawHud(); R.render(scene, cam); }

portraits(); applyCfg(); addEventListener('resize', size); title(); requestAnimationFrame(loop);
window.__CZ = { G, cfg, back, androidBack: back, select, versus, startFight, press, tick, draw, ROSTER, confirmPick, AI, Fight, Fighter, fx, scene, R };
