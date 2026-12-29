// Fluxo do jogo: menus, câmera, controles, placar e modos.
import * as THREE from 'three';
import f5 from '../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-500-normal.woff2';
import f8 from '../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-800-normal.woff2';
import kn from '../node_modules/@fontsource/knewave/files/knewave-latin-400-normal.woff2';
import { ROSTER, byId, Rig, POSES, MOODS, MOVES } from './fighters.js';
import { buildArena } from './arena.js';
import { FX } from './fx.js';
import { Fight, Fighter, AI, HP, POWER_COST } from './fight.js';
import { ICON, HELP } from './ui.js';
import { sfx, music, unlock, vol, setVol } from './audio.js';

const fonts = Promise.all([[f5, 500, 'Saira'], [f8, 800, 'Saira'], [kn, 400, 'Knewave']].map(([u, w, n]) => new FontFace(n, `url(${u})`, { weight: w }).load().then(x => document.fonts.add(x))));
const $ = s => document.querySelector(s), LEVELS = ['Fácil', 'Normal', 'Difícil', 'Brutal'], V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------ opções salvas
const cfg = { simple: 1, level: 1, rounds: 2, time: 90, music: 3, sfx: 4, quality: 1, shake: 1, vibra: 1, boss: 0, best: 0 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cinzar') || '{}')); } catch { /* sem armazenamento */ }
const save = () => { try { localStorage.setItem('cinzar', JSON.stringify(cfg)); } catch { /* idem */ } };

const R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, alpha: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 2, 0.1, 400), fx = new FX(scene);
let auto = 1, arena;
function size() {
  const w = innerWidth, h = innerHeight, q = [0.8, 1.35, 2][cfg.quality]; R.setPixelRatio(Math.max(0.5, Math.min(devicePixelRatio || 1, q) * auto)); R.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix(); fx.mat.uniforms.h.value = h * R.getPixelRatio() * 1.05; arena.sun.castShadow = cfg.quality > 0;
  const s = window.__SAFE || { l: 0, r: 0 }; document.documentElement.style.setProperty('--sl', s.l + 'px'); document.documentElement.style.setProperty('--sr', s.r + 'px');
}
function applyCfg() { vol.music = cfg.music / 5; vol.sfx = cfg.sfx / 5; setVol(); size(); save(); }

// ------------------------------------------------------------ retratos dos lutadores
const faces = {}, busts = {};
// tira com todas as expressões de um lutador, usada no retrato da barra de vida
const MK = Object.keys(MOODS), sheets = {};
function sheet(d) {
  if (sheets[d.id]) return sheets[d.id]; const N = 176, k = document.createElement('canvas'), x = k.getContext('2d'); k.width = N * MK.length; k.height = N; const { s, c } = studio(), r = new Rig(d), z = d.scale; s.background = new THREE.Color(d.color).multiplyScalar(0.62); s.add(r.root); R.setPixelRatio(1); R.setSize(N, N, false);
  r.t = 1; r.update(1, POSES.proud, 99); r.root.rotation.y = 0.3; r.root.updateMatrixWorld(true); const h = r.j.hd.getWorldPosition(V(0, 0, 0)); c.fov = 24; c.updateProjectionMatrix(); c.position.set(h.x + 0.02, h.y + 0.17 * z, h.z + 1.3 * z); c.lookAt(h.x + 0.02, h.y + 0.17 * z, h.z);
  MK.forEach((m, i) => { r.express(1, m); R.render(s, c); x.drawImage(R.domElement, i * N, 0, N, N); }); size(); return sheets[d.id] = `url(${k.toDataURL('image/jpeg', 0.88)})`;
}
function studio() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 20); s.add(new THREE.HemisphereLight(0xffffff, 0x8a6a70, 2)); const l = new THREE.DirectionalLight(0xffffff, 2.6); l.position.set(3, 4, 4); s.add(l);
  return { s, c };
}
// corpo recortado para a tela de confronto
const TOP = { zeca: 2.16, maia: 2.04, tobias: 2.02, marina: 2.02, dante: 2.06, barao: 2.2 };
function bust(d, side) {
  const k = d.id + side; if (busts[k]) return busts[k]; const { s, c } = studio(), r = new Rig(d), z = d.scale, H = (d.boss ? 2.3 : 2.05) * z, y = TOP[d.id] * z - H / 2; R.setPixelRatio(1); R.setSize(720, 720, false); R.setClearColor(0, 0);
  s.add(r.root); r.update(1, d.boss ? POSES.slamT : side ? POSES.stance : POSES.block2, 99); r.root.rotation.y = side ? -0.62 : 0.62; c.fov = 28; c.updateProjectionMatrix(); c.position.set(0, y, H / 2 / Math.tan(0.2443)); c.lookAt(0, y, 0); R.render(s, c); busts[k] = R.domElement.toDataURL('image/png'); size(); return busts[k];
}
// o elenco reunido para a tela de abertura
function crew() {
  const { s, c } = studio(); R.setPixelRatio(1); R.setSize(1280, 1000, false); R.setClearColor(0, 0);
  for (const [id, x, z, w, p] of [['barao', 0.1, -1.7, 0, 'slamT'], ['tobias', 1.85, -0.6, -0.45, 'slamT'], ['dante', -1.5, -0.7, 0.35, 'castB'], ['marina', 1.2, 0.8, -0.5, 'stance'], ['maia', -0.95, 0.85, 0.5, 'stance'], ['zeca', 0.12, 1.5, 0.15, 'block2']]) { const r = new Rig(byId(id)); r.root.position.set(x, 0, z); r.update(1, POSES[p], 99); r.root.rotation.y = w; s.add(r.root); }
  c.aspect = 1.28; c.fov = 26; c.updateProjectionMatrix(); c.position.set(0.1, 1.5, 9.1); c.lookAt(0.1, 1.62, 0); R.render(s, c); $('#crew').src = R.domElement.toDataURL('image/png'); size();
}
// render de conferência usado pelas ferramentas de teste
function probe(d, yaw, mode, mood) {
  const { s, c } = studio(), r = new Rig(d), z = d.scale, ic = mode === 'icone', H = mode === 'rosto' || ic; R.setPixelRatio(1); R.setSize(640, 640, false); R.setClearColor(0, 0); s.add(r.root); r.t = 1; r.update(1, mode === 'guarda' || mode === 'maos' ? POSES.stance : POSES.proud, 99, null, mood || (mode === 'guarda' ? 'focus' : null)); r.root.rotation.y = yaw; r.root.updateMatrixWorld(true);
  const h = r.j.hd.getWorldPosition(V(0, 0, 0)); if (H) { c.fov = 22; c.position.set(h.x + (ic ? 0.02 : 0), h.y + (ic ? 0.13 : 0.12) * z, h.z + (ic ? 2.15 : 1.75) * z * (d.boss ? 1.5 : 1)); c.lookAt(h.x + (ic ? 0.02 : 0), h.y + (ic ? 0.13 : 0.1) * z, h.z); } else { c.fov = 28; c.position.set(0, 1.2 * z, 4.6 * z); c.lookAt(0, 0.98 * z, 0); } if (mode === 'maos') { const a = r.j.hL.getWorldPosition(V(0, 0, 0)).add(r.j.hR.getWorldPosition(V(0, 0, 0))).multiplyScalar(0.5); c.fov = 22; c.position.set(a.x, a.y + 0.25, a.z + 2.1 * z); c.lookAt(a.x, a.y - 0.03, a.z); } c.updateProjectionMatrix(); R.render(s, c); const u = R.domElement.toDataURL('image/png'); size(); return u;
}
// lutador da logo do app: rosto gritando e punho vindo para a câmera
function poster(d) {
  const { s, c } = studio(), r = new Rig(d), z = d.scale; R.setPixelRatio(1); R.setSize(900, 900, false); R.setClearColor(0, 0); s.add(r.root); r.t = 1;
  r.update(1, { ...POSES.stance, sp: [0.12, 0.25, 0], hd: [0.02, -0.3, 0.12], aR: [-0.62, 0, 0.1], eR: -1.75, aL: [-0.5, 0, -0.1], eL: -1.8 }, 99, null, 'roar'); r.root.updateMatrixWorld(true);
  const h = r.j.hd.getWorldPosition(V(0, 0, 0)); c.fov = 46; c.updateProjectionMatrix(); c.position.set(h.x - 0.08 * z, h.y + 0.1 * z, h.z + 1.2 * z); c.lookAt(h.x - 0.05 * z, h.y + 0.02 * z, h.z); R.render(s, c); const u = R.domElement.toDataURL('image/png'); size(); return u;
}
function portrait(d) {
    const { s, c } = studio(); R.setPixelRatio(1); R.setSize(320, 320, false); const r = new Rig(d); s.background = new THREE.Color(d.color).multiplyScalar(0.62); s.add(r.root); r.update(1, POSES.stance, 99); r.root.rotation.y = 0.45; r.root.updateMatrixWorld(true);
    const h = r.j.hd.getWorldPosition(V(0, 0, 0)); const q = { barao: 0.2 }[d.id] ?? 0.16; c.position.set(h.x, h.y + q, h.z + (d.boss ? 3.4 : 1.9)); c.lookAt(h.x, h.y + q, h.z); R.render(s, c); faces[d.id] = `url(${R.domElement.toDataURL('image/jpeg', 0.86)})`; s.remove(r.root);
}

// ------------------------------------------------------------ estado
const G = { scr: '', mode: 'arcade', fight: null, show: [], pick: 0, sel: [0, 1], step: 0, stage: 0, order: [], wins: [0, 0], round: 1, clock: 90, phase: '', pt: 0, slow: 1, t: 0, dummy: 'idle' };
function show(id) { G.scr = id; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id || (id === 'pause' && e.id === 'hud'))); }
function clearShow() { for (const r of G.show) scene.remove(r.root); G.show = []; }
function endFight() { if (G.fight) { G.fight.dispose(); G.fight = null; } fx.clear(); }
function stand(id, x, z, yaw, pose) { const r = new Rig(byId(id)); r.root.position.set(x, 0, z); r.root.rotation.y = yaw; r.hold = pose; scene.add(r.root); G.show.push(r); return r; }

const MENU = [['arcade', 'Arcade', 'zeca', 'Vença quatro rivais e derrube o Barão, o dono do que sobrou.'], ['versus', 'Versus CPU', 'maia', 'Escolha os dois lutadores e a dificuldade.'], ['pratica', 'Prática', 'tobias', 'Treine combos com energia infinita.'], ['galeria', 'Lutadores', 'marina', 'Conheça a história e os poderes de cada um.'], ['como', 'Como jogar', 'dante', 'Golpes na tela e no controle.'], ['opcoes', 'Opções', 'barao', 'Botões, som, gráficos e tempo de luta.']];
let mi = 0;
function splash() { endFight(); clearShow(); show('splash'); }
function start() { if (G.scr !== 'splash') return; sfx('ok'); title(); }
function title() { endFight(); clearShow(); show('title'); music('menu'); $('#list').innerHTML = MENU.map(([k, n, id], i) => `<button class="it" data-go="${k}" data-i="${i}" style="--c:${byId(id).css}">${n}</button>`).join(''); pickMenu(mi, true); }
function pickMenu(i, force) {
  if (i === mi && !force) return; mi = i; const [, , id, t] = MENU[i], d = byId(id), a = $('#art'); document.querySelectorAll('.it').forEach((e, k) => e.classList.toggle('on', k === i));
  a.style.setProperty('--c', d.css); a.querySelector('img').src = bust(d, 1); a.classList.remove('sw'); void a.offsetWidth; a.classList.add('sw'); $('#say2 p').textContent = t;
}
function enterMenu() { sfx('ok'); const g = MENU[mi][0]; g === 'opcoes' ? options() : g === 'como' ? how() : select(g); }
function how() { show('how'); $('#how').innerHTML = `<div class="menu"><h2>Como jogar</h2><button class="btn hot" data-h="1">Voltar</button></div><table><tr><th></th><th>Na tela</th><th>No controle</th></tr>${HELP.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`; }
$('#how').addEventListener('click', e => { if (e.target.dataset.h) { sfx('ok'); title(); } });
$('#splash').addEventListener('click', start);
const lockd = i => ROSTER[i].boss && !cfg.boss && G.mode !== 'pratica' && G.mode !== 'galeria' && G.step === 0;
function select(mode) { G.mode = mode; G.step = 0; G.pick = G.sel[0]; endFight(); show('select'); music('menu'); if (lockd(G.pick)) G.pick = 0; drawSelect(); }
function drawSelect() {
  const d = ROSTER[G.pick]; clearShow(); const r = stand(d.id, 0, 0, 0.35, POSES.proud); r.update(1, POSES.proud, 99);
  const gal = G.mode === 'galeria'; $('#who').textContent = gal ? 'Lutadores' : G.step ? 'Escolha o rival' : 'Escolha seu lutador'; $('#info').style.setProperty('--c', d.css);
  $('#info').innerHTML = `<h2>${d.name}</h2><div>${d.title}</div>${gal ? `<p class="lore">${d.lore}</p>` : ''}<dl${gal ? ' hidden' : ''}>${['Força', 'Velocidade', 'Poder'].map((n, i) => `<dt>${n}</dt><dd><i style="width:${d.stats[i] * 20}%"></i></dd>`).join('')}</dl><div class="pw">${ICON[d.id]}<p><b>${d.pName}</b><br>${d.pDesc}</p></div><div class="pw u">${ICON[d.id]}<p><b>${d.uName}</b><br>${d.uDesc}</p></div>`;
  $('#row').innerHTML = ROSTER.map((e, i) => `<button class="face${i === G.pick ? ' on' : ''}${lockd(i) ? ' lock' : ''}" aria-label="${e.name}" data-i="${i}" style="--c:${e.css}"><span style="background-image:${faces[e.id]}"></span><em>${lockd(i) ? '???' : (e.name.length > 9 ? e.name.split(' ').pop() : e.name)}</em></button>`).join('') + `<button class="btn dim" data-a="back">Voltar</button>${gal ? '' : '<button class="btn hot" data-a="ok">Confirmar</button>'}`; refocus();
}
$('#row').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.i) { const i = +b.dataset.i; if (lockd(i)) { $('#who').textContent = 'Vença o Arcade para liberar o Barão'; return sfx('block'); } G.pick = i; sfx('ui'); return drawSelect(); }
  if (b.dataset.a === 'back') { sfx('ui'); if (G.step) { G.step = 0; G.pick = G.sel[0]; drawSelect(); } else title(); } else confirmPick();
});
function confirmPick() {
  if (G.mode === 'galeria') return;
  sfx('ok'); G.sel[G.step] = G.pick;
  if (G.mode === 'arcade') { G.stage = 0; G.order = ROSTER.map((_, i) => i).filter(i => i !== G.pick && !ROSTER[i].boss).sort(() => Math.random() - 0.5); G.order.push(ROSTER.findIndex(r => r.boss)); return difficulty(); }
  if (G.step === 0) { G.step = 1; G.pick = G.sel[1]; return drawSelect(); } G.mode === 'pratica' ? versus() : difficulty();
}
const DIF = [['Rivais calmos. Bom para aprender.', '#5fe07a'], ['Uma luta equilibrada.', '#3fd0ff'], ['Defendem, esquivam e punem erros.', '#ffb02e'], ['Quase não perdoam. Boa sorte.', '#ff5a45']];
function difficulty() { show('diff'); $('#lv').innerHTML = LEVELS.map((n, i) => `<button class="lv${i === cfg.level ? ' on' : ''}" data-d="${i}" style="--c:${DIF[i][1]}"><b>${n}</b><span>${DIF[i][0]}</span><i>${[0, 1, 2, 3].map(k => `<s class="${k <= i ? 'f' : ''}"></s>`).join('')}</i></button>`).join(''); }
$('#lv').addEventListener('click', e => { const b = e.target.closest('.lv'); if (!b) return; cfg.level = +b.dataset.d; save(); sfx('ok'); versus(); });
$('#dback').addEventListener('click', () => { sfx('ui'); back(); });
function versus() {
  clearShow(); endFight(); arena.moon.position.set(-58, 52, -150); if (G.mode === 'arcade') G.sel[1] = G.order[G.stage]; const [a, b] = G.sel.map(i => ROSTER[i]); show('vs');
  for (const [q, d, s] of [['.a', a, 0], ['.b', b, 1]]) { const h = $('#vs ' + q); h.style.setProperty('--c', d.css); h.querySelector('img').src = bust(d, s); h.querySelector('div').innerHTML = `<b>${d.name}</b>${s && G.mode === 'arcade' ? `“${d.line}”` : d.title}`; }
  $('#say').innerHTML = G.mode === 'arcade' ? `Luta ${G.stage + 1} de ${G.order.length}<span>${G.order.map((o, i) => `<s class="${i === G.stage ? 'on' : i < G.stage ? 'ok' : ''}" style="background-image:${faces[ROSTER[o].id]}"></s>`).join('')}</span>${LEVELS[cfg.level]}` : G.mode === 'pratica' ? 'Prática' : `Versus CPU, ${LEVELS[cfg.level]}`;
  sheet(a); sheet(b); sfx('boom'); G.pt = 0; G.wins = [0, 0]; G.round = 1;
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
const BTN = [['punch', 'Soco', 13, 4, 3.5, '#e23b2a', '#b3261f'], ['kick', 'Chute', 12, 18.5, 3.5, '#f07a1c', '#c4570f'], ['jump', 'Pulo', 10.5, 3.5, 19, '#3a86d8', '#2766ad'], ['power', 'Poder', 11.5, 16, 17.5, '#8a45e0', '#6730b3', 'en3'], ['ult', 'Especial', 10, 30, 28, '#8a45e0', '#6730b3'], ['dash', 'Esquiva', 10, 32.5, 3.5, '#2f9e6c', '#1f7a51'], ['block', 'Defesa', 10, 30, 15.6, '#3a86d8', '#2766ad']];
// controle simples: três botões que fazem tudo
const BTN3 = [['attack', 'Golpe', 18, 4, 3.5, '#e23b2a', '#b3261f'], ['magic', 'Poder', 14, 12, 23.8, '#8a45e0', '#6730b3', 'en3'], ['guard', 'Defesa', 13, 26.5, 3.5, '#3a86d8', '#2766ad']];
let U = null;
function buildHud() {
  const f = G.fight.f; const bar = (i, s) => `<div class="bar ${s}" style="--c:${f[i].def.css}"><div class="pic" style="background-image:${sheet(f[i].def)};background-size:${MK.length * 100}% 100%"></div><div class="in"><b>${f[i].def.name}</b><span class="wins">${'<s></s>'.repeat(G.mode === 'pratica' ? 0 : cfg.rounds)}</span><div class="hp"><i class="lag"></i><i class="now"></i></div><div class="en"><i></i></div><div class="gd"><i></i></div></div></div>`;
  $('#hud').innerHTML = bar(0, 'l') + bar(1, 'r') + `<div id="clock"></div><div class="hits" id="h0"></div><div class="hits" id="h1" style="right:calc(var(--u)*${cfg.simple ? 30 : 41} + var(--sr))"></div><div id="msg"></div><div id="pad"><div id="zone"><div id="stick"><div id="knob"></div></div></div>${(cfg.simple ? BTN3 : BTN).map(([k, n, s, x, y, c, c2, cl]) => `<button class="k ${cl || ''}" data-k="${k}" style="--s:${s};--x:${x};--y:${y};--kc:${c};--kd:${c2}" aria-label="${n}">${ICON[k === 'attack' ? 'punch' : k === 'block' ? 'guard' : k === 'magic' || k === 'power' || k === 'ult' ? f[0].def.id : k]}<i>${n}</i></button>`).join('')}</div><button id="pz" aria-label="Pausa"></button>`;
  U = ['.l', '.r'].map(s => ({ pic: $(s + ' .pic'), lag: $(s + ' .lag'), now: $(s + ' .now'), hp: $(s + ' .hp'), en: $(s + ' .en'), e: $(s + ' .en i'), g: $(s + ' .gd i'), w: [...document.querySelectorAll(s + ' .wins s')] }));
  bindPad(); $('#pz').onclick = pause;
}
function drawHud() {
  const f = G.fight.f;
  f.forEach((p, i) => { const u = U[i], m = p.rig.mood; if (u.m !== m) { u.m = m; u.pic.style.backgroundPosition = `${Math.max(0, MK.indexOf(m)) / (MK.length - 1) * 100}% 0`; u.pic.classList.toggle('ouch', m === 'hurt' || m === 'fear'); } u.lag.style.transform = `scaleX(${p.shownHp / HP})`; u.now.style.transform = `scaleX(${p.hp / HP})`; u.hp.classList.toggle('low', p.hp < HP * 0.25); u.e.style.transform = `scaleX(${p.energy / 100})`; u.en.classList.toggle('full', p.energy >= 100); u.g.style.transform = `scaleX(${Math.max(0, p.guard) / 100})`; u.w.forEach((s, k) => s.classList.toggle('on', k < G.wins[i])); if (p.comboT <= 0) $('#h' + i).classList.remove('on'); });
  $('#clock').textContent = G.mode === 'pratica' || !cfg.time ? '∞' : Math.ceil(Math.max(0, G.clock));
  if (cfg.simple) { const m = $('[data-k=magic]'), e = f[0].energy, r = e >= 100; m.style.setProperty('--e', e + '%'); m.classList.toggle('off', e < POWER_COST); if (m.classList.contains('rdy') !== r) { m.classList.toggle('rdy', r); m.setAttribute('aria-label', r ? 'Especial' : 'Poder'); m.querySelector('i').textContent = r ? 'Especial' : 'Poder'; } return; }
  $('[data-k=power]').style.setProperty('--e', f[0].energy + '%'); $('[data-k=power]').classList.toggle('off', f[0].energy < POWER_COST); const u = $('[data-k=ult]'); u.classList.toggle('off', f[0].energy < 100); u.classList.toggle('rdy', f[0].energy >= 100);
}

// ------------------------------------------------------------ controles
const st = { id: null, x: 0, y: 0 }, keys = {}, held = {};
const CHAIN = { p1: 'punch', p2: 'kick', k1: 'kick' };
function press(k) {
  if (G.scr === 'hud' && G.fight) {
    const f = G.fight.f[0], I = f.in;
    if (k === 'attack') { if (f.st === 'atk') { const n = CHAIN[Object.keys(MOVES).find(m => MOVES[m] === f.move)]; if (n) f.queue = n; } else I[f.grounded ? 'punch' : 'kick'] = 0.22; return; }
    if (k === 'magic') { I[f.energy >= 100 ? 'ult' : 'power'] = 0.25; return; }
    if (k === 'leap') { I.jump = 0.2; G.leap = 0.24; return; }
  } if (G.scr === 'hud' && G.fight) { if (k === 'block') held.block = true; else G.fight.f[0].in[k] = 0.22; } }
function stickReset() { st.id = null; st.x = st.y = 0; held.block = held.attack = false; pad.was.LB = pad.was.LT = false; G.leap = 0; const k = $('#knob'); if (k) k.style.transform = ''; }
function bindPad() {
  const z = $('#zone'), s = $('#stick'), k = $('#knob');
  const mv = e => { const b = s.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } st.x = x; st.y = y; k.style.transform = `translate(${x * r * 0.75}px,${y * r * 0.75}px)`; };
  z.onpointerdown = e => { if (st.id !== null) return; st.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch { /* evento sintético */ } mv(e); }; z.onpointermove = e => { if (e.pointerId === st.id) mv(e); };
  z.onpointerup = z.onpointercancel = e => { if (e.pointerId === st.id) { st.id = null; st.x = st.y = 0; k.style.transform = ''; } };
  document.querySelectorAll('.k').forEach(b => { const n = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* idem */ } b.classList.add('d'); b._t = performance.now(); b._y = e.clientY; if (n === 'guard') held.block = true; else press(n); if (n === 'attack') { held.attack = true; held.at = 0.28; } };
    b.onpointermove = e => { if (n === 'attack' && held.attack && b._y - e.clientY > b.offsetHeight * 0.4) { held.attack = false; const I = G.fight.f[0].in; I.punch = I.kick = 0; G.fight.f[0].queue = null; press('leap'); } }; b.onpointerup = b.onpointercancel = e => { b.classList.remove('d'); if (n === 'attack') held.attack = false; if (n === 'block' || n === 'guard') held.block = false; if (n === 'guard' && e.type === 'pointerup' && performance.now() - b._t < 220) G.fight.f[0].in.dash = 0.22; }; });
}
const KM = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'power', KeyI: 'ult', Space: 'jump', ShiftLeft: 'dash', KeyU: 'block' };
const NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keydown', e => { if (e.repeat && !(NAV[e.code] && G.scr !== 'hud')) return; unlock(); if (G.scr !== 'hud') { if (G.scr === 'splash') { document.body.classList.add('nopad'); return start(); } if (NAV[e.code]) { e.preventDefault(); return nav(NAV[e.code]); } if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); return activate(); } } keys[e.code] = 1; if (KM[e.code] && G.scr === 'hud') { e.preventDefault(); document.body.classList.add('nopad'); press(KM[e.code]); } if (e.code === 'Escape' || e.code === 'KeyP') back(); });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'KeyU') held.block = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
addEventListener('pointerdown', e => { unlock(); if (e.pointerType === 'touch') { document.body.classList.remove('nopad'); refocus(); } }, true); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && G.scr === 'hud') pause(); });
// navegação dos menus por setas ou controle: vai para o botão mais próximo na direção
let fk = null; const scrEl = () => $('#' + G.scr), focused = () => (fk && scrEl()?.querySelector(fk)) || null;
function refocus() { document.querySelectorAll('.foc').forEach(e => e.classList.remove('foc')); if (document.body.classList.contains('nopad')) focused()?.classList.add('foc'); }
function setFocus(e) { const k = ['p', 'o', 'd', 'a', 'h', 'enter', 'i'].find(n => e.dataset[n] !== undefined); fk = k ? `[data-${k}="${e.dataset[k]}"]` : '#' + e.id; refocus(); }
function nav(dir) {
  document.body.classList.add('nopad'); if (G.scr === 'title') { if (dir === 'up' || dir === 'down') { sfx('ui'); pickMenu((mi + (dir === 'up' ? MENU.length - 1 : 1)) % MENU.length); } return; }
  const all = [...(scrEl()?.querySelectorAll('button') || [])].filter(b => b.offsetParent !== null); if (!all.length) return; let cur = focused(); if (!cur) return setFocus(scrEl().querySelector('.face.on,.lv.on,.btn.hot') || all[0]);
  const c = cur.getBoundingClientRect(), cx = c.x + c.width / 2, cy = c.y + c.height / 2, h = dir === 'left' || dir === 'right', s = dir === 'left' || dir === 'up' ? -1 : 1; let best = null, bd = 1e9;
  for (const b of all) if (b !== cur) { const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - cx, dy = r.y + r.height / 2 - cy, a = (h ? dx : dy) * s, o = Math.abs(h ? dy : dx); if (a > 4 && a + o * 2.2 < bd) { bd = a + o * 2.2; best = b; } }
  if (best) { sfx('ui'); setFocus(best); if (best.classList.contains('face')) best.click(); }
}
function activate() { if (G.scr === 'splash') return start(); if (G.scr === 'title') return enterMenu(); if (G.scr === 'vs') return $('#vs').click(); const f = focused() || scrEl()?.querySelector('.lv.on,.btn.hot'); if (!f) return; const s = G.scr; if (f.classList.contains('face')) confirmPick(); else f.click(); if (G.scr !== s) fk = null; refocus(); }
// controle: botões chegam pelo Android (MainActivity) ou pela API do navegador
const pad = { x: 0, y: 0, hx: 0, hy: 0, was: {}, dir: null, rep: 0 };
const PADK = { X: 'attack', Y: 'kick', B: 'magic', A: 'jump', RT: 'ult', RB: 'dash' }, PADD = { U: 'up', D: 'down', L: 'left', R: 'right' };
function padBtn(b, on) {
  on = !!on; if (!!pad.was[b] === on) return; pad.was[b] = on; if (PADD[b]) { pad.hx = (pad.was.R ? 1 : 0) - (pad.was.L ? 1 : 0); pad.hy = (pad.was.D ? 1 : 0) - (pad.was.U ? 1 : 0); return; }
  if (b === 'LB' || b === 'LT') { held.block = !!(pad.was.LB || pad.was.LT) && G.scr === 'hud'; }
  if (b === 'X' && !on) held.attack = false; if (!on) return; unlock(); document.body.classList.add('nopad');
  if (G.scr === 'splash') return start(); if (b === 'START') return G.scr === 'hud' || G.scr === 'pause' ? back() : activate();
  if (G.scr === 'hud') { if (PADK[b]) press(PADK[b]); if (b === 'X') { held.attack = true; held.at = 0.28; } return; }
  if (b === 'A' || b === 'X') activate(); if (b === 'B') { sfx('ui'); if (G.scr !== 'title') { fk = null; back(); } }
}
function padAxis(x, y, hx, hy, lt, rt) { pad.x = x; pad.y = y; if (hx !== undefined) { padBtn('L', hx < -0.5); padBtn('R', hx > 0.5); padBtn('U', hy < -0.5); padBtn('D', hy > 0.5); padBtn('LT', lt > 0.4); padBtn('RT', rt > 0.4); } }
const STD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '', 'START', '', '', 'U', 'D', 'L', 'R']; let gpSeen = false;
function pollPad(dt) {
  const g = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.connected); if (g) { gpSeen = true; g.buttons.forEach((b, i) => STD[i] && padBtn(STD[i], b.pressed || b.value > 0.4)); pad.x = g.axes[0] || 0; pad.y = g.axes[1] || 0; } else if (gpSeen) { gpSeen = false; padAxis(0, 0, 0, 0, 0, 0); for (const k in pad.was) padBtn(k, false); if (G.scr === 'hud') pause(); }
  if (G.scr === 'hud') return; const x = pad.hx || (Math.abs(pad.x) > 0.55 ? pad.x : 0), y = pad.hy || (Math.abs(pad.y) > 0.55 ? pad.y : 0), d = !x && !y ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
  if (d !== pad.dir) { pad.dir = d; pad.rep = 0.42; if (d && G.scr !== 'splash') nav(d); } else if (d && (pad.rep -= dt) <= 0) { pad.rep = 0.14; nav(d); }
}
window.__PAD = { btn: padBtn, axis: padAxis };
function readInput(dt) {
  const f = G.fight.f[0], I = f.in; if (G.fight.ai[0]) return; for (const k of ['punch', 'kick', 'power', 'ult', 'jump', 'dash']) I[k] = Math.max(0, I[k] - dt);
  let x = st.x, y = -st.y; const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
  if (pad.hx || pad.hy) { const l = Math.hypot(pad.hx, pad.hy); x = pad.hx / l; y = -pad.hy / l; } else if (Math.hypot(pad.x, pad.y) > 0.2) { x = pad.x; y = -pad.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } }
  if (Math.hypot(x, y) < 0.18) x = y = 0; const d = cam.getWorldDirection(V(0, 0, 0)); d.y = 0; d.normalize(); I.x = d.x * y - d.z * x; I.z = d.z * y + d.x * x; I.block = !!held.block;
  if (held.attack && (held.at -= dt) <= 0) { held.at = 0.12; press('attack'); }
  if (G.leap > 0 && (G.leap -= dt) <= 0) I.kick = 0.2;
}

// ------------------------------------------------------------ painéis
const moves = d => cfg.simple ? `<div class="mv"><b>Golpe</b><span>Toque várias vezes ou segure: combo</span><b>Golpe para cima</b><span>Deslize o dedo no botão: voadora</span><b>Poder</b><span>${d.pName}: ${d.pDesc}</span><b>Especial</b><span>${d.uName}: Poder com energia cheia</span><b>Segurar Defesa</b><span>Bloqueia. Muitos golpes quebram</span><b>Tocar Defesa</b><span>Esquiva: atravessa ataques</span></div>` : `<div class="mv"><b>Soco 4x</b><span>Combo que joga longe</span><b>Soco, Soco, Chute</b><span>Combo misto</span><b>Chute, Chute</b><span>Lança o rival para o alto</span><b>Pulo + Chute</b><span>Voadora</span><b>Poder</b><span>${d.pName}: ${d.pDesc}</span><b>Especial</b><span>${d.uName}: energia cheia</span><b>Defesa</b><span>Segure. Muitos golpes quebram</span><b>Esquiva</b><span>Atravessa ataques por um instante</span></div>`;
const DUM = { idle: 'Parado', block: 'Defendendo', 1: 'Lutando' };
function pause() {
  if (G.scr !== 'hud' || !G.fight) return; sfx('ui'); stickReset(); show('pause');
  $('#pause').innerHTML = `<div class="menu"><h2>Pausa</h2><button class="btn hot" data-p="go">Continuar</button>${G.mode === 'pratica' ? `<button class="btn" data-p="dummy">Rival: ${DUM[G.dummy]}</button>` : ''}<button class="btn" data-p="re">Recomeçar</button><button class="btn dim" data-p="sel">Trocar lutador</button><button class="btn dim" data-p="menu">Menu inicial</button></div>${moves(G.fight.f[0].def)}`;
}
$('#pause').addEventListener('click', e => { const p = e.target.dataset.p; if (!p) return; sfx('ok'); if (p === 'go') show('hud'); if (p === 'dummy') { G.dummy = G.dummy === 'idle' ? 'block' : G.dummy === 'block' ? 1 : 'idle'; const f = G.fight.f[1]; Object.assign(f.in, { x: 0, z: 0, block: false }); G.fight.ai[1] = new AI(G.fight, f, G.dummy); e.target.textContent = 'Rival: ' + DUM[G.dummy]; } if (p === 're') { G.wins = [0, 0]; G.round = 1; G.rage = false; show('hud'); newRound(); } if (p === 'sel') select(G.mode); if (p === 'menu') title(); });
function result(won) {
  const last = G.mode === 'arcade' && won && G.stage === G.order.length - 1, me = G.fight.f[0].def, foe = G.fight.f[1].def; let h = won ? 'Vitória' : 'Derrota', t = won ? `${me.name} venceu ${foe.name}.` : `${foe.name} venceu desta vez.`;
  if (last) { h = 'Cinzar respira'; t = `O Barão caiu. Entre as rachaduras, ${me.name} viu a primeira brasa esfriar e virar chão de novo.${cfg.boss ? '' : ' Barão liberado para jogar!'}`; cfg.boss = 1; save(); }
  const main = G.mode === 'arcade' ? (last ? ['menu', 'Menu inicial'] : won ? ['next', 'Próxima luta'] : ['re', 'Tentar de novo']) : ['re', 'Revanche'];
  $('#res').innerHTML = `<div class="menu"><h2>${h}</h2><p>${t}</p><button class="btn hot" data-p="${main[0]}">${main[1]}</button>${!won && G.mode !== 'pratica' ? '<button class="btn" data-p="dif">Mudar dificuldade</button>' : ''}<button class="btn" data-p="sel">Trocar lutador</button>${last ? '' : '<button class="btn dim" data-p="menu">Menu inicial</button>'}</div>`; show('res');
}
$('#res').addEventListener('click', e => { const p = e.target.dataset.p; if (!p) return; sfx('ok'); if (p === 'next') { G.stage++; versus(); } if (p === 're') versus(); if (p === 'dif') difficulty(); if (p === 'sel') select(G.mode); if (p === 'menu') title(); });
const OPT = [['simple', 'Botões', ['Completo: 7', 'Simples: 3']], ['rounds', 'Vitórias para ganhar', { 1: '1 round', 2: '2 rounds', 3: '3 rounds' }], ['time', 'Tempo do round', { 60: '60 segundos', 90: '90 segundos', 0: 'Sem limite' }], ['music', 'Música', [0, 1, 2, 3, 4, 5]], ['sfx', 'Efeitos', [0, 1, 2, 3, 4, 5]], ['quality', 'Gráficos', ['Leve', 'Médio', 'Alto']], ['shake', 'Tremor da câmera', ['Não', 'Sim']], ['vibra', 'Vibração', ['Não', 'Sim']]];
function options() { show('opts'); $('#opts').innerHTML = `<div class="menu"><h2>Opções</h2><button class="btn hot" data-o="back">Voltar</button></div><div class="opt">${OPT.map(([k, n, v]) => `<span>${n}</span><button data-o="${k}">${v[cfg[k]]}</button>`).join('')}</div>`; refocus(); }
$('#opts').addEventListener('click', e => { const o = e.target.dataset.o; if (!o) return; if (o === 'back') { sfx('ok'); return title(); } const v = OPT.find(x => x[0] === o)[2], ks = Object.keys(v).map(Number); cfg[o] = ks[(ks.indexOf(cfg[o]) + 1) % ks.length]; auto = 1; applyCfg(); sfx('ui'); options(); });
$('#vs').addEventListener('click', () => { if (G.pt > 0.8) G.pt = 9; });
$('#title').addEventListener('click', e => { const i = e.target.dataset.i; if (e.target.dataset.enter || (i && +i === mi)) return enterMenu(); if (i) { sfx('ui'); pickMenu(+i); } });
function back() { if (G.scr === 'hud') pause(); else if (G.scr === 'pause') show('hud'); else if (G.scr === 'splash') return 'exit'; else if (G.scr === 'title') splash(); else if (G.scr === 'diff') { if (G.fight) title(); else { show('select'); drawSelect(); } } else if (G.scr === 'select' && G.step) { G.step = 0; G.pick = G.sel[0]; drawSelect(); } else if (G.scr !== 'vs') title(); return 'ok'; }

// ------------------------------------------------------------ câmera
const cp = V(0, 3, 9), ct = V(0, 1, 0); let camYaw = 0;
function camera(dt) {
  let p, t, k = 4, fov = 50; const w = G.t;
  if (G.fight && ['hud', 'pause', 'res'].includes(G.scr)) {
    const [a, b] = G.fight.f, dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), c = G.fight.cine; if (d > 0.8) { const y = Math.atan2(dx, dz); camYaw += Math.atan2(Math.sin(y - camYaw), Math.cos(y - camYaw)) * Math.min(1, dt * (d < 2.2 ? 1.8 : 4.5)); if (G.camSnap) camYaw = y; }
    const s = Math.sin(camYaw), o = Math.cos(camYaw), big = Math.max(a.def.scale, b.def.scale);
    if (c) { const y = c.f.yaw + 0.5 - c.t * 0.5, z = c.f.def.scale; p = V(c.f.pos.x + Math.sin(y) * 3 * z, 1.1 * z, c.f.pos.z + Math.cos(y) * 3 * z); t = V(c.f.pos.x, 1.25 * z, c.f.pos.z); k = 11; fov = 46; }
    else if (G.phase === 'win') { const f = G.winner || a, y = f.yaw + 0.4 + G.pt * 0.15, z = f.def.scale; p = V(f.pos.x + Math.sin(y) * 3.6 * z, 1.4 * z, f.pos.z + Math.cos(y) * 3.6 * z); t = V(f.pos.x, 1.05 * z, f.pos.z); }
    else { const back = 3.6 + big * 0.7 + Math.min(3, d * 0.16), sd = 1.35 * a.def.scale ** 1.6 + Math.max(0, 2.6 - d) * 0.75; p = V(a.pos.x - s * back - o * sd, 2.35 + big * 0.35 + a.y * 0.4, a.pos.z - o * back + s * sd); const m = Math.min(0.62, 0.45 + d * 0.02); t = V(a.pos.x + dx * m, 1.05 + (a.y + b.y) * 0.2 + (big - 1) * 0.4, a.pos.z + dz * m); k = 9; if (G.phase === 'intro') { const e = Math.max(0, 1 - G.pt / 1.1); p.x += o * 5 * e; p.y += 2.5 * e; } }
    if (G.camSnap) { cp.copy(p); ct.copy(t); G.camSnap = false; }
  } else if (G.scr === 'select') { const z = ROSTER[G.pick].scale; p = V(-0.45 * z, 1.4 * z, 3.55 * z); t = V(-0.85 * z, 0.92 * z, 0); k = 7; }
  else { p = V(-0.75 + Math.sin(w * 0.22) * 0.4, 0.75, 5.1); t = V(0.05, 1.62, -1); k = 3; }
  const q = 1 - Math.exp(-dt * k); cp.lerp(p, q); ct.lerp(t, q); cam.position.copy(cp); if (cfg.shake && fx.shake > 0) { const s = fx.shake * fx.shake * 0.9; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; } cam.position.y = Math.max(0.35, cam.position.y); cam.lookAt(ct); if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * q; cam.updateProjectionMatrix(); }
}

// ------------------------------------------------------------ quadro
function tick(dt) {
  G.t += dt; pollPad(dt); if (msgT > 0 && (msgT -= dt) <= 0 && $('#msg')) $('#msg').textContent = '';
  if (G.scr === 'vs' && (G.pt += dt) > 3.2) startFight();
  if (G.fight && G.scr === 'hud') {
    const F = G.fight, [a, b] = F.f; G.pt += dt;
    if (G.phase === 'intro' && G.pt > 1.3) { G.phase = 'fight'; F.active = true; msg('Lutem!', false, 0.7); sfx('bell'); }
    if (G.phase === 'fight') {
      if (G.mode === 'pratica') { a.energy = Math.max(a.energy, 100); for (const p of [a, b]) if (F.foe(p).comboT <= 0 || p.hp < 260) p.hp = Math.min(HP, p.hp + dt * 900 + (p.hp < 260 ? 400 : 0)); }
      else if (cfg.time && !F.cine) { G.clock -= dt; if (G.clock <= 0) { G.phase = 'ko'; G.pt = 0; F.active = false; F.clearObjs(); msg('Tempo!', false, 1.4); sfx('bell'); } }
      if (G.isBoss && !G.rage && b.hp < HP * 0.5) { G.rage = true; b.energy = 100; F.o.dmg[1] *= 1.15; msg('O Barão entrou em fúria!', true, 1.6); fx.shake = 0.6; fx.ring(b.pos.clone().setY(0.1), 0xff5a2e, 0.5, 9, 0.7); sfx('boom'); }
    }
    if (G.phase === 'ko') { if (G.pt > 0.9) G.slow = 1; if (G.pt > 2) { const tie = Math.abs(a.hp - b.hp) < 0.5; G.phase = 'win'; G.pt = 0; if (tie) { G.wins[0]++; G.wins[1]++; if (G.wins[0] >= cfg.rounds) G.wins = [cfg.rounds - 1, cfg.rounds - 1]; G.winner = null; msg('Empate'); } else { G.winner = a.hp > b.hp ? a : b; G.wins[G.winner.side]++; G.winner.y = 0; G.winner.vy = 0; G.winner.rig.spin = 0; G.winner.set('win'); msg(G.winner.def.name + ' vence!', true, 2.2); } } }
    else if (G.phase === 'win' && G.pt > 2.6) { if (G.winner && G.wins[G.winner.side] >= cfg.rounds) { result(G.winner === a); } else { G.round++; newRound(); } }
    readInput(dt); if (F === G.fight) F.update(dt * G.slow);
  }
  for (const r of G.show) r.update(dt, r.hold, 6);
  if (G.scr !== 'pause') fx.update(dt * (G.fight?.stop > 0 ? 0.35 : G.slow));
}
let last = 0, slowN = 0;
function loop(t) {
  requestAnimationFrame(loop); if (G.manual) return; const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0.001, raw));
  if (raw < 0.2 && G.scr === 'hud') { slowN = Math.max(0, slowN + (raw > 0.027 ? 1 : -1)); if (slowN > 90 && auto > 0.55) { auto *= 0.82; slowN = 0; size(); } }
  tick(dt); draw(dt);
}
const OPAQUE = ['splash', 'title', 'vs', 'opts', 'how'];
function draw(dt) { camera(dt); arena.update(dt, G.t, G.fight ? G.fight.f[0].pos.clone().lerp(G.fight.f[1].pos, 0.5) : ct); if (G.fight && G.scr === 'hud') drawHud(); if (!OPAQUE.includes(G.scr)) R.render(scene, cam); }

// carregamento em etapas, com progresso de verdade
const TIPS = ['Segure o botão do punho para emendar o combo inteiro.', 'Um toque rápido no escudo atravessa ataques e poderes.', 'Quando o anel do poder se completa, ele vira o seu Especial.', 'Deslize o punho para cima para dar uma voadora.', 'Maia cruza a arena num salto. Esquive para o lado!', 'Conecte um controle no celular: os botões da tela somem sozinhos.'];
async function boot() {
  $('#tip').textContent = TIPS[Math.random() * TIPS.length | 0]; const [a, b] = document.querySelectorAll('#pct span'), n = ROSTER.length + 4; let i = 0;
  const step = async (t, f) => { a.textContent = t; await new Promise(r => setTimeout(r, 30)); await f(); i++; $('#prog i').style.transform = `scaleX(${i / n})`; b.textContent = Math.round(i / n * 100) + '%'; };
  await step('Carregando fontes', () => Promise.race([fonts, new Promise(r => setTimeout(r, 1500))]));
  await step('Quebrando o planeta', () => { arena = buildArena(scene); });
  for (const d of ROSTER) await step(`Chamando ${d.name}`, () => { portrait(d); bust(d, 1); });
  await step('Reunindo o elenco', crew);
  await step('Acendendo a lava', async () => { applyCfg(); addEventListener('resize', size); splash(); tick(0.016); draw(0.016); $('#load').classList.add('on'); });
  await new Promise(r => setTimeout(r, 350)); $('#load').classList.add('on', 'out'); setTimeout(() => $('#load')?.remove(), 500); requestAnimationFrame(loop);
  window.__CZ = { poster, probe, start, title, nav, activate, padBtn, padAxis, pickMenu, bust, G, cfg, back, androidBack: back, select, versus, startFight, press, tick, draw, ROSTER, confirmPick, AI, Fight, Fighter, fx, scene, R };
}
boot();
