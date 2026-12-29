// Fluxo do jogo: menus, câmera, controles, placar e modos.
import * as THREE from 'three';
import f5 from '../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-500-normal.woff2';
import f8 from '../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-800-normal.woff2';
import kn from '../node_modules/@fontsource/knewave/files/knewave-latin-400-normal.woff2';
import { ROSTER, byId, variante, preparar, montado, assa, Rig, POSES, MOODS, MOVES, detalhe } from './fighters.js';
import { buildArena, assaArena } from './arena.js';
import { MAPAS, mapa } from './mapas.js';
import { FX } from './fx.js';
import { Placar } from './placar.js';
import { Fight, Fighter, AI, HP, POWER_COST, RITMO, ITEM } from './fight.js';
import { ICON, HELP, CMDI } from './ui.js';
import { pausaHTML, fimHTML, trilhaDesafios, trilhaArcade, nota } from './telas.js';
import { traz } from './assado.js';
import { ESP, CMD, zone, Comando } from './golpes.js';
import { ABAS, PADRAO, criaOpcoes } from './opcoes.js';
import { DESAFIOS } from './desafios.js';
import { sfx, music, prepMusica, nowPlaying, musicaPedida, unlock, vol, setVol } from './audio.js';

for (const [u, w, n] of [[f5, 500, 'Saira'], [f8, 800, 'Saira'], [kn, 400, 'Knewave']]) new FontFace(n, `url(${u})`, { weight: w }).load().then(x => document.fonts.add(x));
const $ = s => document.querySelector(s), LEVELS = ['Fácil', 'Normal', 'Difícil', 'Brutal'], V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------ opções salvas
const cfg = { ...PADRAO, pad: { ...PADRAO.pad }, boss: 0, ch: 0, lvl: 0, mapa: -1, rec: 0, v: 20 };
try { const s = JSON.parse(localStorage.getItem('cinzar') || '{}'), velho = !(s.v >= 18); for (const k of Object.keys(cfg)) if (k !== 'v' && s[k] !== undefined && (k !== 'lvl' || s.v >= 20) && (!velho || ['simple', 'level', 'rounds', 'time', 'music', 'sfx', 'vibra', 'view', 'boss'].includes(k))) cfg[k] = s[k]; cfg.pad = { ...PADRAO.pad, ...cfg.pad }; } catch { /* sem armazenamento */ }
const save = () => { try { localStorage.setItem('cinzar', JSON.stringify(cfg)); } catch { /* idem */ } };

// #arte: modo da ferramenta que prerenderiza retratos e pôsteres (tools/arte.mjs)
const ARTE = location.hash === '#arte'; if (ARTE) detalhe(true);
let R = null, arena = null;
// o motor 3D é ligado aos pedaços, entre um toque e outro, com a abertura e o menu já funcionando; quem chegar antes liga na hora
const liga = [() => { R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: !!cfg.aa || ARTE, stencil: true, alpha: ARTE, powerPreference: 'high-performance' }); size(); }, () => { arena = buildArena(scene); size(); }];
function motor() { while (liga.length) liga.shift()(); return R; }
let tocou = 0; const calma = () => new Promise(ok => { const v = () => performance.now() - tocou < 350 || G.scr === 'hud' ? setTimeout(v, 120) : ok(); setTimeout(v, 30); });
async function monta() {
  await traz('malha-arena'); while (liga.length) { await calma(); liga.shift()?.(); }
  for (const d of ROSTER) { await calma(); await traz('malha-' + d.id); await calma(); preparar(d); }
  await calma(); if (!G.fight && !G.show.length && OPAQUE.includes(G.scr)) { const r = new Rig(ROSTER[0]), t = ensaio(); scene.add(r.root, t); r.update(1, POSES.stance, 99); cam.position.set(0, 1.5, 6); cam.lookAt(0, 1, 0); placar.m.visible = true; R.render(scene, cam); placar.m.visible = false; scene.remove(r.root, t); r.dispose(); } G.pronto = true;
}
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 2, 0.1, 400), fx = new FX(scene), placar = new Placar(scene); fx.cam = cam;
// degraus do ajuste automático: [nitidez, sombra, efeitos completos]
const NIVEL = [[1, true, true], [0.85, true, true], [0.72, true, true], [0.72, false, false], [0.6, false, false], [0.5, false, false]];
function size() {
  // nitidez pelo total de pontos na tela, para dar o mesmo peso em qualquer celular
  document.documentElement.style.setProperty('--bs', [0.8, 0.9, 1, 1.12, 1.25][cfg.bt - 1]); document.documentElement.style.setProperty('--bo', [0.35, 0.5, 0.65, 0.82, 1][cfg.op - 1]);
  const s = window.__SAFE || { l: 0, r: 0 }; document.documentElement.style.setProperty('--sl', s.l + 'px'); document.documentElement.style.setProperty('--sr', s.r + 'px'); if (!R) return;
  const w = innerWidth, h = innerHeight, q = Math.sqrt([0.42e6, 0.8e6, 1.7e6][cfg.quality] / (w * h)), n = cfg.auto ? NIVEL[cfg.lvl] : NIVEL[0]; R.setPixelRatio(Math.min(devicePixelRatio || 1, q) * cfg.esc / 100 * n[0]); fx.leve = !cfg.efx || !n[2]; if (arena) { arena.som = !!cfg.som && n[1]; arena.leve = fx.leve; } R.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix(); fx.mat.uniforms.h.value = h * R.getPixelRatio() * 1.05; if (U && G.fight) placeBars();
}
function applyCfg() { vol.music = cfg.music / 5; vol.sfx = cfg.sfx / 5; vol.geral = cfg.geral / 5; setVol(); size(); save(); }

// ------------------------------------------------------------ retratos dos lutadores
// já vêm prontos em arte/*.webp; aqui ficam as funções que os desenham
const webp = (n, q = 0.9) => R.domElement.toDataURL('image/webp', q), art = n => `arte/${n}.webp`, bust = (d, side) => art(`corpo-${d.art || d.id}-${side}`), sheet = d => `url(${art('caras-' + (d.art || d.id))})`, face = d => `url(${art('rosto-' + (d.art || d.id))})`;
// tira com todas as expressões de um lutador, usada no retrato da barra de vida
const MK = Object.keys(MOODS);
function drawSheet(d) {
  const N = 176, k = document.createElement('canvas'), x = k.getContext('2d'); k.width = N * MK.length; k.height = N; const { s, c } = studio(), r = new Rig(d), z = d.scale; s.background = new THREE.Color(d.color).multiplyScalar(0.62); s.add(r.root); R.setPixelRatio(1); R.setSize(N, N, false);
  r.t = 1; r.update(1, POSES.proud, 99); r.root.rotation.y = 0.3; r.root.updateMatrixWorld(true); const h = r.j.hd.getWorldPosition(V(0, 0, 0)); c.fov = 24; c.updateProjectionMatrix(); c.position.set(h.x + 0.02, h.y + 0.17 * z, h.z + 1.3 * z); c.lookAt(h.x + 0.02, h.y + 0.17 * z, h.z);
  MK.forEach((m, i) => { r.express(1, m); R.render(s, c); x.drawImage(R.domElement, i * N, 0, N, N); }); size(); return k.toDataURL('image/webp', 0.88);
}
function studio() {
  motor();
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 20); s.add(new THREE.HemisphereLight(0xffffff, 0x8a6a70, 2)); const l = new THREE.DirectionalLight(0xffffff, 2.6); l.position.set(3, 4, 4); s.add(l);
  return { s, c };
}
// corpo recortado para a tela de confronto
const TOP = { zeca: 2.16, maia: 2.04, tobias: 2.02, marina: 2.2, dante: 2.06, barao: 2.2 };
function drawBust(d, side) {
  const { s, c } = studio(), r = new Rig(d), z = d.scale, H = (d.boss ? 2.3 : 2.05) * z, y = TOP[d.id] * z - H / 2; R.setPixelRatio(1); R.setSize(720, 720, false); R.setClearColor(0, 0);
  s.add(r.root); r.update(1, d.boss ? POSES.slamT : side ? POSES.stance : POSES.block2, 99); r.root.rotation.y = side ? -0.62 : 0.62; c.fov = 28; c.updateProjectionMatrix(); c.position.set(0, y, H / 2 / Math.tan(0.2443)); c.lookAt(0, y, 0); R.render(s, c); const u = webp(); size(); return u;
}
// o lutador na tela de fim: braço erguido ou caído de joelhos
function drawFim(d, won) {
  const { s, c } = studio(), r = new Rig(d), z = d.scale, H = (won ? 2.5 : 1.75) * z; R.setPixelRatio(1); R.setSize(won ? 640 : 760, 760, false); R.setClearColor(0, 0); s.add(r.root); r.t = 1;
  r.update(1, won ? POSES.win : POSES.joelho, 99, null, won ? 'win' : 'ko'); r.root.rotation.y = won ? 0.4 : 0.75; c.aspect = won ? 640 / 760 : 1; c.fov = 28; c.updateProjectionMatrix(); c.position.set(0, H / 2 + 0.02, H / 2 / Math.tan(0.2443)); c.lookAt(0, H / 2 + 0.02, 0); R.render(s, c); const u = webp(); size(); return u;
}
// o elenco reunido para a tela de abertura
function drawCrew() {
  const { s, c } = studio(); R.setPixelRatio(1); R.setSize(1280, 1000, false); R.setClearColor(0, 0);
  for (const [id, x, z, w, p] of [['barao', 0.1, -1.7, 0, 'slamT'], ['tobias', 1.85, -0.6, -0.45, 'slamT'], ['dante', -1.5, -0.7, 0.35, 'castB'], ['marina', 1.2, 0.8, -0.5, 'stance'], ['maia', -0.95, 0.85, 0.5, 'stance'], ['zeca', 0.12, 1.5, 0.15, 'block2']]) { const r = new Rig(byId(id)); r.root.position.set(x, 0, z); r.update(1, POSES[p], 99); r.root.rotation.y = w; s.add(r.root); }
  c.aspect = 1.28; c.fov = 26; c.updateProjectionMatrix(); c.position.set(0.15, 1.45, 7.7); c.lookAt(0.15, 1.18, 0); R.render(s, c); const u = webp(); size(); return u;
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
function drawFace(d) {
    const { s, c } = studio(); R.setPixelRatio(1); R.setSize(320, 320, false); const r = new Rig(d); s.background = new THREE.Color(d.color).multiplyScalar(0.62); s.add(r.root); r.update(1, POSES.stance, 99); r.root.rotation.y = 0.45; r.root.updateMatrixWorld(true);
    const h = r.j.hd.getWorldPosition(V(0, 0, 0)); const q = { barao: 0.2 }[d.id] ?? 0.16; c.position.set(h.x, h.y + q, h.z + (d.boss ? 3.4 : 1.9)); c.lookAt(h.x, h.y + q, h.z); R.render(s, c); const u = webp(0, 0.86); size(); return u;
}

// miniatura de cada mapa para a tela de escolha
function drawMapa(id) {
  motor(); arena.troca(id); arena.leve = false; const c = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 400), a = { cidade: 0.5, praia: -2.35, vila: 0.4, porto: 0.7, neve: 0.9, deserto: 3.7 }[id] ?? 0.6; R.setPixelRatio(1); R.setSize(480, 270, false); R.setClearColor(0, 1); c.position.set(-Math.cos(a) * 11, 2.6, -Math.sin(a) * 11); c.lookAt(0, 3.1, 0); R.render(scene, c); const u = webp(0, 0.82); size(); return u;
}

// ------------------------------------------------------------ estado
const G = { scr: '', mode: 'arcade', fight: null, show: [], pick: 0, sel: [0, 1], step: 0, stage: 0, order: [], wins: [0, 0], round: 1, clock: 90, phase: '', pt: 0, slow: 1, t: 0, side: 0, punch: 0, dummy: 'idle' };
function show(id) { G.scr = id; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id)); }
const stat = () => ({ tempo: 0, combo: 0, perf: 0 });
function clearShow() { for (const r of G.show) { scene.remove(r.root); r.dispose(); } G.show = []; }
function endFight() { if (G.fight) { G.fight.dispose(); G.fight = null; } fx.clear(); }
function stand(d, x, z, yaw, pose) { const r = new Rig(d); r.root.position.set(x, 0, z); r.root.rotation.y = yaw; r.hold = pose; scene.add(r.root); G.show.push(r); return r; }

const MENU = [['arcade', 'Arcade', 'zeca', 'Vença quatro rivais e derrube o Barão, o dono do que sobrou.'], ['versus', 'Versus', 'maia', 'Escolha seu lutador e enfrente um rival escolhido ou surpresa.'], ['desafio', 'Desafio', 'dante', 'Doze provas, cada uma com uma regra diferente.'], ['sobrev', 'Sobrevivência', 'marina', 'Um rival atrás do outro, cada vez em um mapa. Até onde você chega?'], ['pratica', 'Prática', 'tobias', 'Treine combos com energia infinita.'], ['galeria', 'Lutadores', 'zeca', 'Conheça a história e os poderes de cada um.'], ['como', 'Como jogar', 'maia', 'Golpes na tela e no controle.'], ['opcoes', 'Opções', 'barao', 'Jogo, toque, controle, câmera, vídeo e áudio.']];
let mi = 0;
function splash() { endFight(); clearShow(); show('splash'); }
let engole = false; function start() { if (G.scr !== 'splash') return; tocou = performance.now(); sfx('ok'); title(); }
function title() { endFight(); clearShow(); show('title'); music('menu'); $('#list').innerHTML = MENU.map(([k, n, id], i) => `<button class="it" data-go="${k}" data-i="${i}" style="--c:${byId(id).css}">${n}</button>`).join(''); pickMenu(mi, true); }
function pickMenu(i, force) {
  if (i === mi && !force) return; mi = i; const [, , id, t] = MENU[i], d = byId(id), a = $('#art'); document.querySelectorAll('.it').forEach((e, k) => e.classList.toggle('on', k === i));
  a.style.setProperty('--c', d.css); a.querySelector('img').src = bust(d, 1); a.classList.remove('sw'); void a.offsetWidth; a.classList.add('sw'); $('#say2 p').textContent = t;
}
function enterMenu() { sfx('ok'); const g = MENU[mi][0]; g === 'opcoes' ? options() : g === 'desafio' ? desafios() : g === 'como' ? how() : select(g); }
function how() { show('how'); $('#how').innerHTML = `<div class="menu"><h2>Como jogar</h2><button class="btn hot" data-h="1">Voltar</button></div><table><tr><th></th><th>Na tela</th><th>No controle</th></tr>${HELP.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`; }
$('#how').addEventListener('click', e => { if (e.target.dataset.h) { sfx('ok'); title(); } });
// vale já no encostar do dedo; o clique que vem depois do mesmo toque é ignorado para não acertar o menu
addEventListener('pointerdown', () => { tocou = performance.now(); engole = false; if (G.scr === 'splash') { start(); engole = true; } }, true);
addEventListener('click', e => { if (engole) { e.stopPropagation(); e.preventDefault(); engole = false; } }, true);
// lista de desafios
const feitos = () => DESAFIOS.filter((_, i) => cfg.ch >> i & 1).length;
function desafios() { endFight(); clearShow(); G.mode = 'desafio'; show('chal'); music('menu'); $('#chal').innerHTML = `<header><h2>Desafio</h2><b>${feitos()} de ${DESAFIOS.length} cumpridos</b></header><div class="cg">${DESAFIOS.map((c, i) => `<button class="cd${cfg.ch >> i & 1 ? ' ok' : ''}" data-i="${i}" style="--c:${c.foe === 'eu' ? '#ffd23e' : ROSTER[c.foe].css}"><em>${i + 1}</em><span><b>${c.n}</b>${c.d}</span></button>`).join('')}</div><button class="btn dim" data-a="back">Voltar</button>`; const n = DESAFIOS.findIndex((_, i) => !(cfg.ch >> i & 1)); fk = `[data-i="${n < 0 ? 0 : n}"]`; refocus(); }
$('#chal').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) { sfx('ui'); return title(); } G.ci = +b.dataset.i; sfx('ok'); fk = null; select('desafio'); });
const need = () => ['desafio', 'sobrev'].includes(G.mode) ? 1 : cfg.rounds, regra = () => G.mode === 'desafio' ? DESAFIOS[G.ci] : null;
// rival surpresa: evita repetir o da última luta; pode cair o mesmo lutador, que aí vem com a outra roupa
function sorteia() { const l = ROSTER.map((_, i) => i).filter(i => (!ROSTER[i].boss || cfg.boss) && i !== G.lastFoe); return G.lastFoe = l[Math.random() * l.length | 0]; }
// quem luta de cada lado; se forem iguais, o rival usa a variante
const dupla = () => { const [a, b] = G.sel.map(i => ROSTER[i]); return [a, a === b ? variante(b) : b]; };
const lockd = i => ROSTER[i].boss && !cfg.boss && G.mode !== 'pratica' && G.mode !== 'galeria' && G.step === 0;
function select(mode) { G.mode = mode; G.step = 0; G.pick = G.sel[0]; endFight(); show('select'); music('escolha'); if (lockd(G.pick)) G.pick = 0; drawSelect(); }
function drawSelect() {
  const rnd = G.pick < 0, mir = G.step && G.pick === G.sel[0], d = rnd ? { ...ROSTER[0], name: 'Surpresa', title: 'O rival é sorteado a cada luta', css: '#ffd23e' } : mir ? variante(ROSTER[G.pick]) : ROSTER[G.pick]; clearShow(); if (!rnd) { const r = stand(d, 0, 0, 0.35, POSES.proud); r.update(1, POSES.proud, 99); }
  const gal = G.mode === 'galeria'; $('#who').textContent = gal ? 'Lutadores' : G.step ? 'Escolha o rival' : 'Escolha seu lutador'; $('#info').style.setProperty('--c', d.css);
  $('#info').innerHTML = rnd ? `<h2>Surpresa</h2><div>O rival é sorteado a cada luta.</div><p class="lore">Pode cair qualquer lutador. Se cair o mesmo que o seu, ele vem com a outra roupa.</p>` : `<h2>${d.name}</h2><div>${d.title}</div>${gal ? `<p class="lore">${d.lore}</p>` : ''}<dl${gal ? ' hidden' : ''}>${['Força', 'Velocidade', 'Poder'].map((n, i) => `<dt>${n}</dt><dd><i style="width:${d.stats[i] * 20}%"></i></dd>`).join('')}</dl><div class="pw">${ICON[d.id]}<p><b>${d.pName}</b><br>${d.pDesc}</p></div><div class="pw u">${ICON[d.id]}<p><b>${d.uName}</b><br>${d.uDesc}</p></div><div class="cmdl">${cmds(d)}</div>`;
  $('#row').innerHTML = (G.step && G.mode === 'versus' ? `<button class="face rnd${rnd ? ' on' : ''}" aria-label="Surpresa" data-i="-1" style="--c:#ffd23e"><span>?</span><em>Surpresa</em></button>` : '') + ROSTER.map((e, i) => `<button class="face${i === G.pick ? ' on' : ''}${lockd(i) ? ' lock' : ''}" aria-label="${e.name}" data-i="${i}" style="--c:${e.css}"><span style="background-image:${face(G.step && i === G.sel[0] ? variante(e) : e)}"></span><em>${lockd(i) ? '???' : (e.name.length > 9 ? e.name.split(' ').pop() : e.name)}</em></button>`).join('') + `<button class="btn dim" data-a="back">Voltar</button>${gal ? '' : '<button class="btn hot" data-a="ok">Confirmar</button>'}`; refocus();
}
$('#row').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.i) { const i = +b.dataset.i; if (i >= 0 && lockd(i)) { $('#who').textContent = 'Vença o Arcade para liberar o Barão'; return sfx('block'); } G.pick = i; sfx('ui'); return drawSelect(); }
  if (b.dataset.a === 'back') { sfx('ui'); if (G.step) { G.step = 0; G.pick = G.sel[0]; drawSelect(); } else G.mode === 'desafio' ? desafios() : title(); } else confirmPick();
});
function confirmPick() {
  if (G.mode === 'galeria') return;
  sfx('ok'); if (G.step) { G.rnd = G.pick < 0; if (!G.rnd) G.sel[1] = G.pick; } else G.sel[0] = G.pick; if (G.mode === 'desafio') return versus(); if (G.mode === 'sobrev') { G.serie = 0; G.vida = HP; G.novo = false; G.maps = null; return versus(); }
  if (G.mode === 'arcade') { G.stage = 0; G.maps = null; G.order = ROSTER.map((_, i) => i).filter(i => i !== G.pick && !ROSTER[i].boss).sort(() => Math.random() - 0.5); G.order.push(ROSTER.findIndex(r => r.boss)); return difficulty(); }
  if (G.step === 0) { G.step = 1; G.pick = G.mode === 'versus' ? -1 : G.sel[1]; return drawSelect(); } mapas();
}
// escolha do mapa (Versus e Prática); nos outros modos ele muda sozinho a cada luta
function mapas() { show('maps'); music('escolha'); $('#maps').innerHTML = `<h2>Escolha o mapa</h2><div class="mg"><button class="mp sp${cfg.mapa < 0 ? ' on' : ''}" data-i="-1" style="--c:#ffd23e"><span>?</span><b>Surpresa</b></button>${MAPAS.map((m, i) => `<button class="mp${i === cfg.mapa ? ' on' : ''}" data-i="${i}" style="--c:${m.cor}"><span style="background-image:url(${art('mapa-' + m.id)})"></span><b>${m.nome}</b></button>`).join('')}<button class="btn dim" data-a="back">Voltar</button></div>`; fk = `[data-i="${cfg.mapa}"]`; refocus(); }
$('#maps').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) { sfx('ui'); return back(); } cfg.mapa = +b.dataset.i; save(); sfx('ok'); fk = null; G.mode === 'pratica' ? versus() : difficulty(); });
const mistura = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [l[i], l[k]] = [l[k], l[i]]; } return l; };
function sorteiaMapa() {
  const outros = () => G.maps ||= mistura(MAPAS.slice(1).map(m => m.id)), sorte = () => { const l = MAPAS.filter(m => m.id !== G.map); return l[Math.random() * l.length | 0].id; };
  if (G.mode === 'arcade') return ROSTER[G.sel[1]].boss ? 'cinzar' : outros()[G.stage % 9]; if (G.mode === 'sobrev') return outros()[G.serie % 9]; if (G.mode === 'desafio') return MAPAS[(G.ci + 1) % 12 % MAPAS.length].id; return cfg.mapa < 0 ? sorte() : MAPAS[cfg.mapa].id;
}
const DIF = [['Rivais calmos. Bom para aprender.', '#5fe07a'], ['Uma luta equilibrada.', '#3fd0ff'], ['Defendem, esquivam e punem erros.', '#ffb02e'], ['Quase não perdoam. Boa sorte.', '#ff5a45']];
function difficulty() { show('diff'); $('#lv').innerHTML = LEVELS.map((n, i) => `<button class="lv${i === cfg.level ? ' on' : ''}" data-d="${i}" style="--c:${DIF[i][1]}"><b>${n}</b><span>${DIF[i][0]}</span><i>${[0, 1, 2, 3].map(k => `<s class="${k <= i ? 'f' : ''}"></s>`).join('')}</i></button>`).join(''); }
$('#lv').addEventListener('click', e => { const b = e.target.closest('.lv'); if (!b) return; cfg.level = +b.dataset.d; save(); sfx('ok'); versus(); });
$('#dback').addEventListener('click', () => { sfx('ui'); back(); });
function versus() {
  clearShow(); endFight(); const C = regra(); if (G.mode === 'arcade') G.sel[1] = G.order[G.stage]; if (G.mode === 'versus' && G.rnd) G.sel[1] = sorteia(); if (G.mode === 'sobrev') { const l = ROSTER.map((_, i) => i).filter(i => i !== G.lastFoe && (!ROSTER[i].boss || G.serie % 5 === 4)); G.sel[1] = G.lastFoe = G.serie % 5 === 4 ? 5 : l[Math.random() * l.length | 0]; } if (C) G.sel[1] = C.foe === 'eu' ? G.sel[0] : C.foe; G.map = sorteiaMapa(); const [a, b] = dupla(), mp = mapa(G.map); prepMusica(b.boss ? 'chefe' : mp.musica); show('vs');
  for (const [q, d, s] of [['.a', a, 0], ['.b', b, 1]]) { const h = $('#vs ' + q); h.style.setProperty('--c', d.css); h.querySelector('img').src = bust(d, s); h.querySelector('div').innerHTML = `<b>${d.name}</b>${s && G.mode === 'arcade' ? `“${d.line}”` : d.title}`; }
  $('#say').innerHTML = G.mode === 'arcade' ? `Luta ${G.stage + 1} de ${G.order.length}<span>${G.order.map((o, i) => `<s class="${i === G.stage ? 'on' : i < G.stage ? 'ok' : ''}" style="background-image:${face(ROSTER[o])}"></s>`).join('')}</span>${LEVELS[cfg.level]}` : C ? `Desafio ${G.ci + 1}: ${C.d}` : G.mode === 'pratica' ? 'Prática' : G.mode === 'sobrev' ? `Rival ${G.serie + 1}` : `Versus, ${LEVELS[cfg.level]}`; $('#say').innerHTML += `<em style="--c:${mp.cor}">${mp.nome}</em>`;
  setTimeout(() => warm(a, b), 160); sfx('boom'); G.pt = 0; G.wins = [0, 0]; G.round = 1;
}
// monta os dois lutadores escondidos atrás da tela de confronto, para a luta começar sem engasgo
function warm(a, b) { if (G.scr !== 'vs' || G.manual) return; motor(); arena.troca(G.map); arena.update(0, G.t); const q = [new Rig(a), new Rig(b)]; q.forEach((r, i) => { r.root.position.x = i ? 1 : -1; r.update(1, POSES.stance, 99); scene.add(r.root); }); cp.set(0, 1.5, 6); cam.position.copy(cp); cam.lookAt(0, 1, 0); q.forEach(r => { r.sh.visible = true; }); const t = ensaio(); scene.add(t); fx.part(0, 1, 0, 0, 0, 0, 0.01, 0.1, 0); fx.update(0.001); placar.m.visible = true; R.render(scene, cam); placar.m.visible = false; scene.remove(t); q.forEach(r => { scene.remove(r.root); r.dispose(); }); }
// uma amostra de cada tipo de material dos poderes, para nada ser preparado no meio da luta
let ENS; function ensaio() { if (ENS) return ENS; const g = new THREE.IcosahedronGeometry(0.01, 0), B = o => new THREE.MeshBasicMaterial({ fog: false, ...o }), t = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }; ENS = new THREE.Group(); for (const m of [B({}), B({ side: THREE.BackSide }), B(t), B({ ...t, blending: THREE.AdditiveBlending }), new THREE.MeshLambertMaterial({ flatShading: true })]) { const q = new THREE.Mesh(g, m); q.position.y = 1; ENS.add(q); } return ENS; }
function startFight() {
  clearShow(); motor(); arena.troca(G.map || 'cinzar');
  const C = regra(), [a, b] = dupla().map(d => new Fighter(d, 0)); b.side = 1; b.reset(); const boss = G.mode === 'arcade' && b.def.boss, lv = G.mode === 'arcade' ? Math.min(3, cfg.level + (G.stage > 2 ? 1 : 0)) : C ? C.lv : G.mode === 'sobrev' ? Math.min(3, G.serie >> 1) : cfg.level, rt = RITMO[lv];
  G.fight = new Fight(scene, fx, a, b, { cpu: [null, G.mode === 'pratica' ? G.dummy : lv], only: C?.only, dmg: [C?.tough || 1, rt[2]], vel: [1, rt[0]], golpe: [1, rt[1]], itens: !!cfg.itens && !C && G.mode !== 'pratica', on: event }); G.rage = false; G.stat = stat(); G.isBoss = boss; music(b.def.boss ? 'chefe' : mapa(G.map).musica); buildHud(); show('hud'); newRound();
}
function newRound() { const C = regra(); G.fight.resetRound(); if (C?.hp) G.fight.f[0].hp = G.fight.f[0].shownHp = C.hp; if (G.mode === 'sobrev') G.fight.f[0].hp = G.fight.f[0].shownHp = G.vida; G.first = false; G.goal = 0; G.force = null; G.clock = C ? C.time || 0 : cfg.time; G.phase = 'intro'; G.pt = 0; G.slow = 1; G.fight.active = false; fx.clear(); G.camSnap = true; stickReset(); msg(C ? C.n : G.mode === 'pratica' ? 'Prática' : G.mode === 'sobrev' ? `Rival ${G.serie + 1}` : cfg.rounds > 1 && G.wins[0] + 1 === cfg.rounds && G.wins[1] + 1 === cfg.rounds ? 'Round final' : `Round ${G.round}`); }
let msgT = 0;
function msg(t, sm, dur = 1.1) { const m = $('#msg'); m.className = sm ? 'sm' : ''; void m.offsetWidth; m.classList.add('pop'); m.textContent = t; msgT = dur; }
const buzz = n => { if (cfg.vibra && navigator.vibrate) try { navigator.vibrate(n); } catch { /* sem vibração */ } };
function event(k, f, heavy) {
  if (k === 'cai') return sfx('cai');
  const C = regra(); if (C?.goal && !f.side && G.phase === 'fight') { if (C.goal === 'combo' && k === 'hit') G.goal = Math.max(G.goal, f.combo); if (C.goal === k) G.goal++; }
  if (!f.side && k === 'hit') G.stat.combo = Math.max(G.stat.combo, f.combo); if (!f.side && (k === 'parry' || k === 'dodge')) G.stat.perf++;
  if (k === 'hit') { const e = $('#h' + f.side); if (f.combo > 1) { e.innerHTML = `<em>${f.combo}</em> golpes`; e.classList.add('on'); } if (heavy) buzz(f.side ? 60 : 25); }
  if (k === 'hit' && heavy) G.punch = 1; if (!f.side) { if (k === 'esp') msg(heavy, true, 0.9); if (k === 'parry') msg('Defesa perfeita!', true, 0.8); if (k === 'dodge') msg('Esquiva perfeita!', true, 0.8); if (k === 'counter') msg('Contra-ataque!', true, 0.8); }
  if (k === 'hit' && !f.side && G.phase === 'fight' && G.mode !== 'pratica') { if (!G.first) { G.first = true; f.energy = Math.min(100, f.energy + 10); msg('Primeiro golpe!', true, 0.7); } else { const g = { 4: 'Boa sequência!', 7: 'Arrasador!', 10: 'Imparável!', 14: 'Lendário!' }[f.combo]; if (g) msg(g, true, 0.8); } }
  if (k === 'hit' && f.side) G.first = true; if (k === 'item') { msg(f.side ? `O rival pegou ${ITEM[heavy].n}` : `${ITEM[heavy].n}!`, true, 0.9); buzz(20); } if (k === 'virada') msg('Virada! Mais força e energia', true, 1.3);
  if (k === 'wall') { G.punch = 1; buzz(40); }
  if (k === 'ult') msg(f.def.uName, true, 1.3); if (k === 'guard') msg('Defesa quebrada', true, 0.8);
  if (k === 'ko' && G.phase === 'fight') { G.phase = 'ko'; G.pt = 0; G.fight.active = false; G.fight.clearObjs(); G.slow = 0.25; msg('Nocaute!', false, 1.6); sfx('bell'); buzz(150); }
}

// ------------------------------------------------------------ placar e botões
const BTN = [['punch', 'Soco', 13, 4, 3.5, '#e23b2a', '#b3261f'], ['kick', 'Chute', 12, 18.5, 3.5, '#f07a1c', '#c4570f'], ['jump', 'Pulo', 10.5, 3.5, 19, '#3a86d8', '#2766ad'], ['power', 'Poder', 11.5, 16, 17.5, '#8a45e0', '#6730b3', 'en3'], ['ult', 'Especial', 10, 30, 28, '#8a45e0', '#6730b3'], ['dash', 'Esquiva', 10, 32.5, 3.5, '#2f9e6c', '#1f7a51'], ['block', 'Defesa', 10, 30, 15.6, '#3a86d8', '#2766ad']];
// controle simples: três botões que fazem tudo
const BTN3 = [['attack', 'Golpe', 18, 4, 3.5, '#e23b2a', '#b3261f'], ['magic', 'Poder', 14, 12, 23.8, '#8a45e0', '#6730b3', 'en3'], ['guard', 'Defesa', 13, 26.5, 3.5, '#3a86d8', '#2766ad']];
const cmds = d => ESP[d.id].map(([n], i) => `<div>${CMDI[i]}<b>${n}</b></div>`).join('');
let U = null;
function buildHud() {
  const f = G.fight.f; const bar = (i, s) => `<div class="bar ${s}" style="--c:${f[i].def.css}"><div class="pic" style="background-image:${sheet(f[i].def)};background-size:${MK.length * 100}% 100%"></div><div class="in"><b>${f[i].def.name}</b><span class="wins">${'<s></s>'.repeat(G.mode === 'pratica' ? 0 : need())}</span><div class="hp"></div><div class="en"></div><div class="gd"></div></div></div>`;
  $('#hud').innerHTML = bar(0, 'l') + bar(1, 'r') + `<div id="clock"></div><div class="hits" id="h0"></div><div class="hits" id="h1" style="right:calc(var(--u)*${cfg.simple ? 30 : 41} + var(--sr))"></div><div id="msg"></div>${regra() ? `<div id="goal"></div>` : ''}${G.mode === 'pratica' ? `<div id="cmds">${cmds(f[0].def)}</div>` : ''}<div id="pad"><div id="zone"><div id="stick"><div id="knob"></div></div></div>${(cfg.simple ? BTN3 : BTN).map(([k, n, s, x, y, c, c2, cl]) => `<button class="k ${cl || ''}" data-k="${k}" style="--s:${s};--x:${x};--y:${y};--kc:${c};--kd:${c2}" aria-label="${n}">${ICON[k === 'attack' ? 'punch' : k === 'block' ? 'guard' : k === 'magic' || k === 'power' || k === 'ult' ? f[0].def.id : k]}<i>${n}</i></button>`).join('')}</div><button id="pz" aria-label="Pausa"></button>`;
  U = ['.l', '.r'].map(s => ({ pic: $(s + ' .pic'), hits: 0, b: ['.hp', '.en', '.gd'].map(q => $(s + ' ' + q)), w: [...document.querySelectorAll(s + ' .wins s')] }));
  U.b1 = $(cfg.simple ? '[data-k=magic]' : '[data-k=power]'); U.b2 = $('[data-k=ult]'); U.b2?.classList.add('off'); bindPad(); $('#pz').onclick = pause; placeBars();
}
function placeBars() { placar.place(U.map(u => u.b)); }
// só mexe na página quando o valor muda
const put = (o, k, v, f) => { if (o[k] !== v) { o[k] = v; f(v); } };
function drawHud() {
  const f = G.fight.f; placar.set(f.map(p => [p.shownHp / HP, p.hp / HP, p.energy / 100, Math.max(0, p.guard) / 100]));
  f.forEach((p, i) => {
    const u = U[i]; put(u, 'm', p.rig.mood, m => { u.pic.style.backgroundPosition = `${Math.max(0, MK.indexOf(m)) / (MK.length - 1) * 100}% 0`; u.pic.classList.toggle('ouch', m === 'hurt' || m === 'fear'); });
    put(u, 'win', G.wins[i], v => u.w.forEach((s, k) => s.classList.toggle('on', k < v))); if (p.comboT <= 0) put(u, 'hits', 0, () => $('#h' + i).classList.remove('on')); else u.hits = 1;
  });
  const C = regra(); if (C) put(U, 'gl', C.q ? `${C.d.split(':')[0].replace(/\.$/, '')}: ${Math.min(G.goal, C.q)} de ${C.q}` : C.d, v => { $('#goal').textContent = v; });
  put(U, 'clk', G.mode === 'pratica' || !(C ? C.time : cfg.time) ? '∞' : Math.ceil(Math.max(0, G.clock)), v => { $('#clock').textContent = v; });
  const e = f[0].energy, rdy = e >= 100, off = e < POWER_COST; if (document.body.classList.contains('nopad')) return;
  if (cfg.simple) { const m = U.b1; put(U, 'e', Math.round(e / 5) * 5, v => m.style.setProperty('--e', v + '%')); put(U, 'off', off, v => m.classList.toggle('off', v)); put(U, 'rdy', rdy, v => { m.classList.toggle('rdy', v); m.setAttribute('aria-label', v ? 'Especial' : 'Poder'); m.querySelector('i').textContent = v ? 'Especial' : 'Poder'; }); return; }
  put(U, 'e', Math.round(e / 5) * 5, v => U.b1.style.setProperty('--e', v + '%')); put(U, 'off', off, v => U.b1.classList.toggle('off', v)); put(U, 'rdy', rdy, v => { U.b2.classList.toggle('off', !v); U.b2.classList.toggle('rdy', v); });
}

// ------------------------------------------------------------ controles
const st = { id: null, x: 0, y: 0 }, keys = {}, held = {};
const CHAIN = { p1: 'punch', p2: 'kick', k1: 'kick', k2: 'punch', a1: 'punch', a2: 'punch' }, cmd = new Comando(); let sideX = 1;
const clock = () => G.manual ? G.t : performance.now() / 1000, feed = (x, y) => cmd.push(zone(x * sideX, y), clock());
function press(k) {
  if (G.scr === 'hud' && G.fight) {
    const f = G.fight.f[0], I = f.in;
    if ((k === 'attack' || k === 'punch' || k === 'kick') && !held.rep && f.espCd <= 0) { const c = cmd.read(clock()); if (c >= 0) { I.esp = 0.25; I.espK = c; I.punch = I.kick = 0; f.queue = null; held.attack = false; const z = $('#stick'); if (z) { z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit'); } return; } }
    if (k === 'attack') { if (f.st === 'atk') { const n = CHAIN[Object.keys(MOVES).find(m => MOVES[m] === f.move)]; if (n) f.queue = n; } else I[f.grounded ? 'punch' : 'kick'] = 0.22; return; }
    if (k === 'magic') { I[f.energy >= 100 ? 'ult' : 'power'] = 0.25; return; }
    if (k === 'leap') { I.jump = 0.2; G.leap = 0.24; return; }
  } if (G.scr === 'hud' && G.fight) { if (k === 'block') held.block = true; else G.fight.f[0].in[k] = 0.22; } }
function stickReset() { st.id = null; st.x = st.y = 0; held.block = held.attack = false; pad.was.LB = pad.was.LT = false; G.leap = 0; const k = $('#knob'); if (k) { k.style.transform = ''; const s = $('#stick'); s.style.transform = ''; s.classList.remove('on'); } }
function bindPad() {
  const z = $('#zone'), s = $('#stick'), k = $('#knob');
  // a base nasce debaixo do dedo e vai atrás dele: não precisa olhar nem acertar o lugar
  let bx = 0, by = 0, r = 1, top = 0; const DZ = 0.14;
  const mv = e => {
    let dx = e.clientX - bx, dy = e.clientY - by, l = Math.hypot(dx, dy); if (l > r * 1.25) { const q = (l - r * 1.25) / l; bx += dx * q; by += dy * q; dx = e.clientX - bx; dy = e.clientY - by; l = Math.hypot(dx, dy); s.style.transform = `translate(${bx - r}px,${by - r - top}px)`; }
    const m = Math.min(1, l / (r * [1.35, 1.17, 1, 0.84, 0.7][cfg.sens - 1])), v = m < DZ ? 0 : Math.min(1, (m - DZ) / (0.8 - DZ)); st.x = l ? dx / l * v : 0; st.y = l ? dy / l * v : 0; k.style.transform = `translate(${l ? dx / l * m * r * 0.72 : 0}px,${l ? dy / l * m * r * 0.72 : 0}px)`; feed(st.x, -st.y);
  };
  z.onpointerdown = e => { if (st.id !== null) return; st.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch { /* evento sintético */ } r = s.offsetWidth / 2; top = z.getBoundingClientRect().top; bx = Math.max(r * 0.9, e.clientX); by = Math.min(innerHeight - r * 0.9, e.clientY); s.classList.add('on'); s.style.transform = `translate(${bx - r}px,${by - r - top}px)`; mv(e); };
  z.onpointermove = e => { if (e.pointerId === st.id) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) mv(q); };
  z.onpointerup = z.onpointercancel = e => { if (e.pointerId === st.id) { st.id = null; st.x = st.y = 0; k.style.transform = ''; s.style.transform = ''; s.classList.remove('on'); feed(0, 0); } };
  document.querySelectorAll('.k').forEach(b => { const n = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* idem */ } b.classList.add('d'); b._t = performance.now(); b._y = e.clientY; if (n === 'guard') held.block = true; else press(n); if (n === 'attack') { held.attack = true; held.at = 0.28; } };
    b.onpointermove = e => { if (n === 'attack' && held.attack && b._y - e.clientY > b.offsetHeight * 0.4) { held.attack = false; const I = G.fight.f[0].in; I.punch = I.kick = 0; G.fight.f[0].queue = null; press('leap'); } }; b.onpointerup = b.onpointercancel = e => { b.classList.remove('d'); if (n === 'attack') held.attack = false; if (n === 'block' || n === 'guard') held.block = false; if (n === 'guard' && e.type === 'pointerup' && performance.now() - b._t < 220) G.fight.f[0].in.dash = 0.22; }; });
}
const KM = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'power', KeyI: 'ult', Space: 'jump', ShiftLeft: 'dash', KeyU: 'block' };
const NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keydown', e => { if (e.repeat && !(NAV[e.code] && G.scr !== 'hud')) return; unlock(); if (G.scr !== 'hud') { if (G.scr === 'splash') { document.body.classList.add('nopad'); return start(); } if (NAV[e.code]) { e.preventDefault(); return nav(NAV[e.code]); } if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); return activate(); } } keys[e.code] = 1; if (KM[e.code] && G.scr === 'hud') { e.preventDefault(); document.body.classList.add('nopad'); press(KM[e.code]); } if (e.code === 'Escape' || e.code === 'KeyP') back(); });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'KeyU') held.block = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
addEventListener('pointerdown', e => { setTimeout(unlock, 60); if (e.pointerType === 'touch' && !pad.on && !gpSeen) { document.body.classList.remove('nopad'); refocus(); } else if (e.pointerType === 'touch' && G.scr === 'hud' && clock() - pad.last > 5) document.body.classList.remove('nopad'); }, true); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && G.scr === 'hud') pause(); });
// navegação dos menus por setas ou controle: vai para o botão mais próximo na direção
let fk = null; const scrEl = () => $('#' + G.scr), focused = () => (fk && scrEl()?.querySelector(fk)) || null;
function refocus() { document.querySelectorAll('.foc').forEach(e => e.classList.remove('foc')); if (document.body.classList.contains('nopad')) focused()?.classList.add('foc'); }
function setFocus(e) { const k = ['p', 'o', 'd', 'a', 'h', 'enter', 'i'].find(n => e.dataset[n] !== undefined); fk = k ? `[data-${k}="${e.dataset[k]}"]` : '#' + e.id; refocus(); }
function nav(dir) {
  document.body.classList.add('nopad'); if (G.scr === 'opts') return opc.nav(dir); if (G.scr === 'title') { if (dir === 'up' || dir === 'down') { sfx('ui'); pickMenu((mi + (dir === 'up' ? MENU.length - 1 : 1)) % MENU.length); } return; }
  const all = [...(scrEl()?.querySelectorAll('button') || [])].filter(b => b.offsetParent !== null); if (!all.length) return; let cur = focused(); if (!cur) return setFocus(scrEl().querySelector('.face.on,.mp.on,.cd,.lv.on,.btn.hot,.tl.hot') || all[0]);
  const c = cur.getBoundingClientRect(), cx = c.x + c.width / 2, cy = c.y + c.height / 2, h = dir === 'left' || dir === 'right', s = dir === 'left' || dir === 'up' ? -1 : 1; let best = null, bd = 1e9;
  for (const b of all) if (b !== cur) { const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - cx, dy = r.y + r.height / 2 - cy, a = (h ? dx : dy) * s, o = Math.abs(h ? dy : dx); if (a > 4 && a + o * 2.2 < bd) { bd = a + o * 2.2; best = b; } }
  if (best) { sfx('ui'); setFocus(best); if (best.classList.contains('face')) best.click(); }
}
function activate() { if (G.scr === 'splash') return start(); if (G.scr === 'opts') return opc.next(); if (G.scr === 'title') return enterMenu(); if (G.scr === 'vs') return $('#vs').click(); const f = focused() || scrEl()?.querySelector('.lv.on,.btn.hot,.tl.hot'); if (!f) return; const s = G.scr, k = fk; if (f.classList.contains('face')) confirmPick(); else f.click(); if (G.scr !== s && fk === k) fk = null; refocus(); }
// controle: botões chegam pelo Android (MainActivity) ou pela API do navegador
const pad = { on: false, last: -99, x: 0, y: 0, hx: 0, hy: 0, was: {}, dir: null, rep: 0 };
const PADK = b => Object.keys(cfg.pad).find(k => cfg.pad[k] === b) || (b === 'LT' || b === 'LB' ? 'block' : null), PADD = { U: 'up', D: 'down', L: 'left', R: 'right' };
// com controle em uso os botões da tela somem e só voltam se ele for desligado (ou se a pessoa largar o controle e tocar na luta)
function usePad() { pad.on = true; pad.last = clock(); if (!document.body.classList.contains('nopad')) { document.body.classList.add('nopad'); refocus(); } }
function padConn(on) { if (on) pad.on = true; else if (pad.on) { pad.on = false; padAxis(0, 0, 0, 0, 0, 0); for (const k in pad.was) if (pad.was[k]) { pad.was[k] = false; } pad.on = false; held.block = held.attack = false; document.body.classList.remove('nopad'); refocus(); if (G.scr === 'hud') pause(); } }
function padBtn(b, on) {
  on = !!on; if (!!pad.was[b] === on) return; pad.was[b] = on; usePad(); if (PADD[b]) { pad.hx = (pad.was.R ? 1 : 0) - (pad.was.L ? 1 : 0); pad.hy = (pad.was.D ? 1 : 0) - (pad.was.U ? 1 : 0); return; }
  const act = PADK(b); if (act === 'block') held.block = on && G.scr === 'hud';
  if (act === 'attack' && !on) held.attack = false; if (!on) return; unlock(); document.body.classList.add('nopad');
  if (G.scr === 'splash') return start(); if (b === 'START') return G.scr === 'hud' || G.scr === 'pause' ? back() : activate();
  if (G.scr === 'hud') { if (act && act !== 'block') press(act); if (act === 'attack') { held.attack = true; held.at = 0.28; } return; }
  if (G.scr === 'opts' && (b === 'LB' || b === 'RB')) return opc.tabs(b === 'LB' ? -1 : 1);
  if (b === 'A' || b === 'X') activate(); if (b === 'B') { sfx('ui'); if (G.scr !== 'title') { fk = null; back(); } }
}
function padAxis(x, y, hx, hy, lt, rt) { pad.x = x; pad.y = y; if (Math.hypot(x, y) > 0.35) usePad(); if (hx !== undefined) { padBtn('L', hx < -0.5); padBtn('R', hx > 0.5); padBtn('U', hy < -0.5); padBtn('D', hy > 0.5); padBtn('LT', lt > 0.4); padBtn('RT', rt > 0.4); } }
const STD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '', 'START', '', '', 'U', 'D', 'L', 'R']; let gpSeen = false;
function pollPad(dt) {
  const g = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.connected); if (g) { gpSeen = true; g.buttons.forEach((b, i) => STD[i] && padBtn(STD[i], b.pressed || b.value > 0.4)); pad.x = g.axes[0] || 0; pad.y = g.axes[1] || 0; if (Math.hypot(pad.x, pad.y) > 0.35) usePad(); } else if (gpSeen) { gpSeen = false; pad.on = true; padConn(0); }
  if (G.scr === 'hud') return; const x = pad.hx || (Math.abs(pad.x) > 0.55 ? pad.x : 0), y = pad.hy || (Math.abs(pad.y) > 0.55 ? pad.y : 0), d = !x && !y ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
  if (d !== pad.dir) { pad.dir = d; pad.rep = 0.42; if (d && G.scr !== 'splash') nav(d); } else if (d && (pad.rep -= dt) <= 0) { pad.rep = 0.14; nav(d); }
}
window.__PAD = { btn: padBtn, axis: padAxis, conn: padConn };
function readInput(dt) {
  if (regra()?.ban) { const q = G.fight.f[0].in; q.power = q.ult = 0; }
  const f = G.fight.f[0], I = f.in; if (G.fight.ai[0]) return; for (const k of ['punch', 'kick', 'power', 'ult', 'jump', 'dash', 'esp']) I[k] = Math.max(0, I[k] - dt);
  let x = st.x, y = -st.y; const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
  if (pad.hx || pad.hy) { const l = Math.hypot(pad.hx, pad.hy); x = pad.hx / l; y = -pad.hy / l; } else if (Math.hypot(pad.x, pad.y) > 0.2) { x = pad.x; y = -pad.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } }
  { const o = G.fight.f[1].pos, e = cam.matrixWorld.elements, s = (o.x - f.pos.x) * e[0] + (o.z - f.pos.z) * e[2]; if (Math.abs(s) > 0.15) sideX = Math.sign(s); } feed(x, y);
  if (Math.hypot(x, y) < 0.18) x = y = 0; const d = cam.getWorldDirection(V(0, 0, 0)); d.y = 0; d.normalize(); I.x = d.x * y - d.z * x; I.z = d.z * y + d.x * x; I.block = !!held.block;
  if (held.attack && (held.at -= dt) <= 0) { held.at = 0.12; held.rep = true; press('attack'); held.rep = false; }
  if (G.leap > 0 && (G.leap -= dt) <= 0) I.kick = 0.2;
}

// ------------------------------------------------------------ painéis
const DUM = { idle: 'Parado', block: 'Defendendo', 1: 'Lutando' };
const modoTxt = () => { const C = regra(); return C ? `Desafio ${G.ci + 1}: ${C.d}` : G.mode === 'arcade' ? `Arcade, luta ${G.stage + 1} de ${G.order.length}` : G.mode === 'pratica' ? 'Prática' : G.mode === 'sobrev' ? `Sobrevivência, rival ${G.serie + 1}` : `Versus, ${LEVELS[cfg.level]}`; };
function pause() {
  if (G.scr !== 'hud' || !G.fight) return; sfx('ui'); stickReset(); fk = null; show('pause'); const f = G.fight.f, [a, b] = f.map(q => q.def);
  $('#pause').innerHTML = pausaHTML({ a, b, hp: f.map(q => q.hp / HP), wins: G.wins, need: G.mode === 'pratica' ? 0 : need(), cara: [face(a), face(b)], corpo: bust(a, 0), modo: G.mode === 'pratica' ? modoTxt() : `${modoTxt()}<br>Round ${G.round}`, golpes: ESP[a.id], botoes: [...(G.mode === 'pratica' ? [['dummy', DUM[G.dummy]]] : []), ['re', 'Recomeçar'], ['opt', 'Opções'], ['sel', 'Trocar'], ['menu', 'Sair']] }); refocus();
}
$('#pause').addEventListener('click', e => { const q = e.target.closest('[data-p]'), p = q?.dataset.p; if (!p) return; sfx('ok'); if (p === 'go') show('hud'); if (p === 'opt') options(); if (p === 'dummy') { G.dummy = G.dummy === 'idle' ? 'block' : G.dummy === 'block' ? 1 : 'idle'; const f = G.fight.f[1]; Object.assign(f.in, { x: 0, z: 0, block: false }); G.fight.ai[1] = new AI(G.fight, f, G.dummy); q.querySelector('b').textContent = DUM[G.dummy]; } if (p === 're') { G.wins = [0, 0]; G.round = 1; G.rage = false; G.stat = stat(); G.fight.f[0].dealt = 0; show('hud'); newRound(); } if (p === 'sel') select(G.mode); if (p === 'menu') title(); });
function result(won) {
  const rec = G.mode === 'sobrev' && G.novo; won = won || rec;
  const C = regra(), f = G.fight.f, a = f[0].def, b = f[1].def, s = { ...G.stat, vida: won ? f[0].hp / HP : 0 }, x = { a, arte: art(`${won ? 'venceu' : 'perdeu'}-${a.id}`), nota: nota(won, s) }; let extra = [['sel', 'Trocar']];
  const mm = Math.floor(s.tempo / 60), ss = String(Math.floor(s.tempo % 60)).padStart(2, '0');
  x.numeros = [['tempo', 'Tempo', `${mm}:${ss}`], ['combo', 'Maior combo', s.combo], ['dano', 'Dano', Math.round(f[0].dealt || 0)], won ? ['vida', 'Vida', Math.round(s.vida * 100) + '%'] : ['vida', 'Vida do rival', Math.round(f[1].hp / HP * 100) + '%'], ['perf', 'Perfeitas', s.perf]];
  if (C) {
    if (won) { cfg.ch |= 1 << G.ci; save(); } const all = feitos() === DESAFIOS.length, nx = won && G.ci < DESAFIOS.length - 1;
    x.titulo = won ? 'Cumprido!' : 'Quase!'; x.texto = won && all ? 'Você cumpriu todos os desafios!' : `<b>${C.n}</b> ${won ? `${feitos()} de ${DESAFIOS.length} desafios cumpridos` : C.d}`; x.trilha = trilhaDesafios(DESAFIOS.length, G.ci, i => cfg.ch >> i & 1);
    x.main = nx ? ['cnext', 'Próximo', 'next'] : ['re', won ? 'De novo' : 'Tentar de novo', 're']; extra = [...(nx ? [['re', 'De novo']] : []), ['sel', 'Trocar'], ['clist', 'Desafios', 'lista']];
  } else {
    const last = G.mode === 'arcade' && won && G.stage === G.order.length - 1; x.titulo = won ? 'Vitória!' : 'Derrota'; x.texto = won ? `${a.name} venceu ${b.name}` : `${b.name} venceu desta vez`;
    if (last) { x.titulo = 'Campeão!'; x.texto = `O Barão caiu e Cinzar respira.${cfg.boss ? '' : ' <b>Barão liberado!</b>'}`; cfg.boss = 1; save(); }
    if (G.mode === 'arcade') x.trilha = trilhaArcade(G.order.map(i => ROSTER[i]), G.stage, won, face);
    x.main = G.mode === 'arcade' ? (last ? ['menu', 'Menu inicial', 'menu'] : won ? ['next', 'Próxima luta', 'next'] : ['re', 'Tentar de novo', 're']) : G.rnd && G.mode === 'versus' ? ['re', 'Próximo rival', 'next'] : ['re', 'Revanche', 're'];
    extra = [...(!won && G.mode !== 'pratica' ? [['dif', 'Nível']] : []), ['sel', 'Trocar'], ...(last ? [] : [['menu', 'Sair']])];
  }
  if (G.mode === 'sobrev') { x.titulo = 'Fim da linha'; x.texto = `<b>${G.serie}</b> ${G.serie === 1 ? 'rival vencido' : 'rivais vencidos'}. ${G.novo ? '<b>Novo recorde!</b>' : `Recorde: ${cfg.rec}`}`; x.main = ['re', 'De novo', 're']; extra = [['sel', 'Trocar'], ['menu', 'Sair']]; x.numeros[3] = ['vida', 'Rivais', G.serie]; if (rec) x.titulo = 'Recorde!'; }
  music(won ? 'vitoria' : 'derrota'); x.botoes = extra; fk = null; $('#res').className = `scr ${won ? 'won' : 'lost'}`; $('#res').innerHTML = fimHTML(x); show('res'); refocus();
}
$('#res').addEventListener('click', e => { const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return; sfx('ok'); if (p === 'next') { G.stage++; versus(); } if (p === 'cnext') { G.ci++; versus(); } if (p === 'clist') desafios(); if (p === 're') { if (G.mode === 'sobrev') { G.serie = 0; G.vida = HP; G.novo = false; G.maps = null; } versus(); } if (p === 'dif') difficulty(); if (p === 'sel') select(G.mode); if (p === 'menu') title(); });
const opc = criaOpcoes({ el: $('#opts'), cfg, sfx, sair: () => { if (cfg.aa !== opcAA && !G.fight) { save(); return location.reload(); } if (G.fight) show('pause'); else title(); }, mudou: k => {
  if (k === 'quality') { const q = cfg.quality; cfg.som = q > 0 ? 1 : 0; cfg.efx = q > 0 ? 1 : 0; cfg.aa = q > 1 ? 1 : 0; cfg.esc = 100; } if (ABAS[4][1].some(e => e[0] === k) || k === 'tudo') { cfg.lvl = 0; medidor.reset(); } if (k === 'simple' && G.fight) buildHud(); if (!cfg.fps) $('#fps')?.remove(); applyCfg(); } }), opcAA = cfg.aa;
function options() { show('opts'); opc.open(); }
$('#vs').addEventListener('click', () => { if (G.pt > 0.4) G.pt = 9; });
$('#title').addEventListener('click', e => { const i = e.target.dataset.i; if (e.target.dataset.enter || (i && +i === mi)) return enterMenu(); if (i) { sfx('ui'); pickMenu(+i); } });
function back() { if (G.scr === 'hud') pause(); else if (G.scr === 'pause') show('hud'); else if (G.scr === 'opts') $('#opts [data-o=back]').click(); else if (G.scr === 'splash') return 'exit'; else if (G.scr === 'title') splash(); else if (G.scr === 'diff') { if (G.fight) title(); else if (G.mode === 'versus') mapas(); else { show('select'); drawSelect(); } } else if (G.scr === 'maps') { show('select'); drawSelect(); } else if (G.scr === 'select' && G.mode === 'desafio') desafios(); else if (G.scr === 'res' && G.mode === 'desafio') desafios(); else if (G.scr === 'select' && G.step) { G.step = 0; G.pick = G.sel[0]; drawSelect(); } else if (G.scr !== 'vs') title(); return 'ok'; }

// ------------------------------------------------------------ câmera
const cp = V(0, 3, 9), ct = V(0, 1, 0); let camYaw = 0;
function camera(dt) {
  let p, t, k = 4, fov = 50; const w = G.t;
  if (G.fight && ['hud', 'pause', 'res'].includes(G.scr)) {
    const [a, b] = G.fight.f, dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), c = G.fight.cine; if (d > 0.8) { const y = Math.atan2(dx, dz); camYaw += Math.atan2(Math.sin(y - camYaw), Math.cos(y - camYaw)) * Math.min(1, dt * (d < 2.2 ? 1.8 : 4.5)); if (G.camSnap) camYaw = y; }
    const s = Math.sin(camYaw), o = Math.cos(camYaw), big = Math.max(a.def.scale, b.def.scale);
    if (c) { const y = c.f.yaw + 0.5 - c.t * 0.5, z = c.f.def.scale; p = V(c.f.pos.x + Math.sin(y) * 3 * z, 1.1 * z, c.f.pos.z + Math.cos(y) * 3 * z); t = V(c.f.pos.x, 1.25 * z, c.f.pos.z); k = 11; fov = 46; }
    else if (G.phase === 'win') { const f = G.winner || a, y = f.yaw + 0.4 + G.pt * 0.15, z = f.def.scale; p = V(f.pos.x + Math.sin(y) * 3.6 * z, 1.4 * z, f.pos.z + Math.cos(y) * 3.6 * z); t = V(f.pos.x, 1.05 * z, f.pos.z); }
    else if (!cfg.view) {
      // de lado, como nos jogos de luta clássicos; escolhe o lado mais perto de onde já está para não girar quando os dois se cruzam
      const base = Math.atan2(dx, dz) - Math.PI / 2, df = q => Math.atan2(Math.sin(q - G.side), Math.cos(q - G.side)); if (G.camSnap) G.side = base; else if (d > 0.7) { const g = Math.abs(df(base)) <= Math.PI / 2 ? df(base) : df(base + Math.PI); G.side += g * Math.min(1, dt * 3.2); }
      const y = G.side + 0.13 * Math.sign(-(dx * Math.cos(G.side) - dz * Math.sin(G.side)) || -1), D = Math.min(13, Math.max(4.3 + (big - 1) * 2, (d + (document.body.classList.contains('nopad') ? 2.9 : 4.6)) / Math.min(1.95, cam.aspect * 0.93))) * [0.88, 0.94, 1, 1.12, 1.25][cfg.dist - 1], up = Math.max(a.y, b.y), mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2;
      p = V(mx + Math.sin(y) * D, 1.45 + D * 0.09 + up * 0.3, mz + Math.cos(y) * D); t = V(mx, 1.02 + (big - 1) * 0.4 + up * 0.32, mz); k = 8; if (G.phase === 'intro') { const e = Math.max(0, 1 - G.pt / 0.75); p.x += Math.sin(y) * 4 * e; p.z += Math.cos(y) * 4 * e; p.y += 1.6 * e; }
    } else { const back = 3.6 + big * 0.7 + Math.min(3, d * 0.16), sd = 1.35 * a.def.scale ** 1.6 + Math.max(0, 2.6 - d) * 0.75; p = V(a.pos.x - s * back - o * sd, 2.35 + big * 0.35 + a.y * 0.4, a.pos.z - o * back + s * sd); const m = Math.min(0.62, 0.45 + d * 0.02); t = V(a.pos.x + dx * m, 1.05 + (a.y + b.y) * 0.2 + (big - 1) * 0.4, a.pos.z + dz * m); k = 9; if (G.phase === 'intro') { const e = Math.max(0, 1 - G.pt / 0.75); p.x += o * 5 * e; p.y += 2.5 * e; } }
    if (G.camSnap) { cp.copy(p); ct.copy(t); G.camSnap = false; }
  } else if (G.scr === 'select') { const z = ROSTER[Math.max(0, G.pick)].scale; p = V(-0.45 * z, 1.4 * z, 3.55 * z); t = V(-0.85 * z, 0.92 * z, 0); k = 7; }
  else { p = V(-0.75 + Math.sin(w * 0.22) * 0.4, 0.75, 5.1); t = V(0.05, 1.62, -1); k = 3; }
  if (G.punch > 0) { G.punch = Math.max(0, G.punch - dt * 5); if (cfg.zoom) fov -= 5 * G.punch; }
  const q = 1 - Math.exp(-dt * k); cp.lerp(p, q); ct.lerp(t, q); cam.position.copy(cp); if (cfg.shake && fx.shake > 0) { const s = fx.shake * fx.shake * 0.3 * cfg.shake; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; } cam.position.y = Math.max(0.35, cam.position.y); cam.lookAt(ct); if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * q; cam.updateProjectionMatrix(); }
}

// ------------------------------------------------------------ quadro
function tick(dt) {
  G.t += dt; pollPad(dt); if (msgT > 0 && (msgT -= dt) <= 0 && $('#msg')) $('#msg').textContent = '';
  if (G.scr === 'vs' && (G.pt += dt) > 1.9) startFight();
  if (G.fight && G.scr === 'hud') {
    const F = G.fight, [a, b] = F.f; G.pt += dt;
    if (G.phase === 'intro' && G.pt > 0.85) { G.phase = 'fight'; F.active = true; msg('Lutem!', false, 0.7); sfx('bell'); }
    if (G.phase === 'fight') {
      if (G.mode === 'pratica') { a.energy = Math.max(a.energy, 100); for (const p of [a, b]) if (F.foe(p).comboT <= 0 || p.hp < 260) p.hp = Math.min(HP, p.hp + dt * 900 + (p.hp < 260 ? 400 : 0)); }
      else if (G.stat.tempo += dt, regra()) {
        const C = regra(); if (C.full) b.energy = 100; if (C.goal) { if (b.hp < 300) b.hp = Math.min(HP, b.hp + 700); if (C.q && G.goal >= C.q) G.force = a; }
        if (C.time && !F.cine) { G.clock -= dt; if (G.clock <= 0) G.force = C.goal === 'time' ? a : b; }
        if (G.force) { G.phase = 'ko'; G.pt = 0; F.active = false; F.clearObjs(); msg(G.force === a ? 'Conseguiu!' : 'Tempo!', false, 1.4); sfx('bell'); }
      } else if (cfg.time && !F.cine) { G.clock -= dt; if (G.clock <= 0) { G.phase = 'ko'; G.pt = 0; F.active = false; F.clearObjs(); msg('Tempo!', false, 1.4); sfx('bell'); } }
      if (G.isBoss && !G.rage && b.hp < HP * 0.5) { G.rage = true; b.energy = 100; F.o.dmg[1] *= 1.15; msg('O Barão entrou em fúria!', true, 1.6); fx.shake = 0.6; fx.ring(b.pos.clone().setY(0.1), 0xff5a2e, 0.5, 9, 0.7); sfx('boom'); }
    }
    if (G.phase === 'ko') { if (G.pt > 0.6) G.slow = 1; if (G.pt > 1.5) { const tie = !G.force && Math.abs(a.hp - b.hp) < 0.5; G.phase = 'win'; G.pt = 0; if (tie) { G.wins[0]++; G.wins[1]++; if (G.wins[0] >= need()) G.wins = [need() - 1, need() - 1]; G.winner = null; msg('Empate'); } else { G.winner = G.force || (a.hp > b.hp ? a : b); G.wins[G.winner.side]++; G.winner.y = 0; G.winner.vy = 0; G.winner.rig.spin = 0; G.winner.set('win'); msg(G.winner.def.name + ' vence!', true, 2.2); } } }
    else if (G.phase === 'win' && G.pt > 1.9) { if (G.mode === 'sobrev' && G.winner === a) { G.serie++; G.vida = Math.min(HP, a.hp + 350); if (G.serie > cfg.rec) { cfg.rec = G.serie; G.novo = true; save(); } versus(); } else if (G.winner && G.wins[G.winner.side] >= need()) { result(G.winner === a); } else { G.round++; newRound(); } }
    if (F === G.fight) { readInput(dt); F.update(dt * G.slow); }
  }
  for (const r of G.show) r.update(dt, r.hold, 6);
  if (G.scr !== 'pause') fx.update(dt * G.slow);
}
// Mede a velocidade de verdade e desce um degrau por vez até ficar fluido. No fim, se nada disso ajudou,
// o peso não está na imagem: devolve a nitidez.
const medidor = {
  n: 0, s: 0, ini: 0, hold: 1, fps: 0, cpu: 0, fim: false,
  reset() { this.n = this.s = this.ini = 0; this.hold = 1; this.fim = false; },
  frame(ms) {
    if (ms > 250) return; this.n++; this.s += ms; if (this.n < 24) return; const a = this.s / this.n; this.n = this.s = 0; this.fps = Math.round(1000 / a); if (cfg.fps) this.show(); if (this.hold-- > 0 || this.fim || !cfg.auto || cfg.lim < 60) return; this.ini ||= a;
    if (a < 18.6) return; if (cfg.lvl < NIVEL.length - 1) { cfg.lvl = Math.min(NIVEL.length - 1, cfg.lvl + (a > 50 ? 3 : a > 34 ? 2 : 1)); this.hold = 1; } else { this.fim = true; if (a > this.ini * 0.9) cfg.lvl = 1; } size(); save();
  },
  show() { let e = $('#fps'); if (!e) { e = document.createElement('div'); e.id = 'fps'; document.body.append(e); } const c = R.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); e.textContent = `${this.fps} quadros/s | ${c.drawingBufferWidth}x${c.drawingBufferHeight} | conta ${this.cpu.toFixed(1)} ms | degrau ${cfg.auto ? cfg.lvl : '-'} | ${x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL).slice(0, 40) : ''}`; },
};
let last = 0, suave = 16.7;
// telas de 120 Hz ou mais rodam a 60; nas de 60 e 90 nenhum quadro é pulado, a não ser que a pessoa escolha 30
function loop(t) {
  requestAnimationFrame(loop); if (G.manual || t - last < (cfg.lim < 60 ? 26 : 9.5)) return; const raw = t - last; last = t;
  if (G.scr === 'hud') medidor.frame(raw); suave = Math.abs(raw - suave) > 14 ? raw : suave + (raw - suave) * 0.2; /* passo regular: o movimento não treme com a variação do relógio */ const dt = Math.min(0.05, Math.max(0.001, suave / 1000)), c = performance.now(); tick(dt); draw(dt); medidor.cpu += (performance.now() - c - medidor.cpu) * 0.05;
}
const OPAQUE = ['splash', 'title', 'vs', 'opts', 'how', 'chal', 'res', 'maps']; let parado = 0;
function draw(dt) { if (OPAQUE.includes(G.scr)) return; motor(); parado = G.scr === 'pause' ? parado + 1 : 0; if (parado > 3 && !G.manual) return; // pausado: a imagem já está na tela
  camera(dt); arena.shade(G.fight ? G.fight.f.map(f => f.rig) : G.show); arena.update(dt, G.t); placar.m.visible = !!G.fight && G.scr === 'hud'; if (G.fight && G.scr === 'hud') drawHud(); R.render(scene, cam); }

// sem tela de carregamento: a abertura já está no HTML e a arena se monta por trás dela
cfg.lvl = Math.max(0, Math.min(NIVEL.length - 1, cfg.lvl)); applyCfg(); addEventListener('resize', size); show('splash');
if (ARTE) { motor(); window.__ARTE = { MAPAS, drawMapa, detalhe, drawFim, assa, assaArena, drawFace, drawBust, drawSheet, drawCrew }; }
window.__CZ = { MAPAS, mapa, mapas, nowPlaying, musicaPedida, RITMO, get arena() { return arena; }, montado, medidor, variante, dupla, opc, desafios, DESAFIOS, poster, probe, start, title, nav, activate, padBtn, padAxis, pickMenu, bust, G, cfg, back, androidBack: back, select, versus, startFight, press, tick, draw, ROSTER, confirmPick, AI, Fight, Fighter, fx, scene, get R() { return motor(); }, st, cmd, camera, event };
requestAnimationFrame(loop);
if (window.__toque) start(); // tocou antes de o jogo acabar de abrir
if (!ARTE) setTimeout(monta, 60);
