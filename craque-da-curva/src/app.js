import logoJpg from './assets/logo.jpg';
// Aplicativo: telas (título, times, menu, carreira, campeonatos, treino, loja, perfil) e partidas.
import * as THREE from 'three';
import { h, icon, coinPill, starsEl, levelBadge, modal as baseModal, toast } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import { thumbAsync } from './ui/thumbs.js';
import { Match } from './game/match.js';
import { TEAMS, teamById, kitOf, randomLook } from './meta/teams.js';
import { loadSave, writeSave, resetSave } from './meta/save.js';
import { grant, rewardsFor, xpToNext, SKILL_INFO, MAX_SKILL, checkDaily } from './meta/progress.js';
import { SHOP, findItem, bootColor, trailColor } from './meta/shop.js';
import { WORLDS, LEVELS, MAX_STARS, starsFor, isUnlocked, makeJogada } from './meta/levels.js';
import { CUPS, ROUNDS, newCupRun, opponentOf, advance, oppChance } from './meta/cups.js';
import { HAIR_STYLES, BEARD_STYLES } from './chars/player.js';
import { sfx } from './engine/audio.js';
import { PHOTO } from './ui/photos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// enquadramentos da vitrine (jogador em x=0, z=18, de frente para +Z)
const VIEWS = {
  title: { pos: V(1.5, 0.75, 21.7), look: V(0, 1.2, 18) },
  home: { pos: V(0.7, 1.3, 22.4), look: V(0, 0.55, 18) },
  team: { pos: V(0.7, 1.25, 23.3), look: V(0, 0.12, 18) },
  profile: { pos: V(0.7, 1.25, 23.0), look: V(0, 0.2, 18) },
  face: { pos: V(0.3, 1.72, 19.55), look: V(0, 1.33, 18) },
  hat: { pos: V(0.35, 1.8, 19.45), look: V(0, 1.36, 18) },
  mask: { pos: V(0.3, 1.72, 19.3), look: V(0, 1.38, 18) },
  boots: { pos: V(0.6, 0.62, 19.6), look: V(0.05, -0.32, 18.1) },
  ball: { pos: V(1.05, 0.68, 19.85), look: V(0.45, -0.2, 18.5) },
  trail: { pos: V(0.7, 1.25, 23.0), look: V(0, 0.2, 18) },
};
const SKINS = ['#f1c7a5', '#e3b08a', '#c68a5a', '#a8754e', '#8a5a3a', '#6b4226', '#4e2f1b'];
const HAIR_COLORS = ['#1a120c', '#2b1b10', '#4a2c18', '#7a4a22', '#c99a4a', '#e0c070', '#8a8a8a', '#d7d7d7', '#b91c1c', '#1d4ed8', '#16a34a', '#9be15d'];
const IRIS = ['#3b2414', '#4a2e1a', '#2a1a0e', '#3a6ea5', '#4f7a3a', '#6b4f2a', '#6b7280'];
const HAIR_NAMES = { careca: 'Careca', curto: 'Curto', raspado: 'Raspado', topete: 'Topete', blackpower: 'Black Power', moicano: 'Moicano', cacheado: 'Cacheado', coque: 'Coque', longo: 'Longo' };
const BEARD_NAMES = { nenhuma: 'Sem barba', barba: 'Barba', cavanhaque: 'Cavanhaque', bigode: 'Bigode' };
const CAT_ORDER = ['hat', 'mask', 'boots', 'ball', 'trail'];

// ------------------------------------------------------------------ desenho de mini-campo (SVG)
function pitchDiagram(attempts, { w = 150, hh = 104, targets = true } = {}) {
  const s = 2.25, cx = w / 2, top = 9;
  const X = (x) => (cx + x * s).toFixed(1), Y = (z) => (top + z * s).toFixed(1);
  let g = `<svg viewBox="0 0 ${w} ${hh}" xmlns="http://www.w3.org/2000/svg">`;
  g += `<rect width="${w}" height="${hh}" rx="8" fill="#1d6b35"/>`;
  for (let i = 0; i < 6; i++) if (i % 2) g += `<rect x="0" y="${top + i * 16}" width="${w}" height="16" fill="#227a3d"/>`;
  g += `<g fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1">`;
  g += `<line x1="0" y1="${top}" x2="${w}" y2="${top}"/>`;
  g += `<rect x="${X(-20.16)}" y="${top}" width="${(40.32 * s).toFixed(1)}" height="${(16.5 * s).toFixed(1)}"/>`;
  g += `<rect x="${X(-9.16)}" y="${top}" width="${(18.32 * s).toFixed(1)}" height="${(5.5 * s).toFixed(1)}"/>`;
  g += `<path d="M ${X(-7.3)} ${Y(16.5)} A ${(9.15 * s).toFixed(1)} ${(9.15 * s).toFixed(1)} 0 0 0 ${X(7.3)} ${Y(16.5)}"/>`;
  g += `</g><rect x="${X(-3.66)}" y="${top - 6}" width="${(7.32 * s).toFixed(1)}" height="6" fill="rgba(255,255,255,.25)" stroke="#fff" stroke-width="1.2"/>`;
  g += `<circle cx="${X(0)}" cy="${Y(11)}" r="1" fill="#fff"/>`;
  for (const a of attempts) {
    if (a.kind === 'falta') {
      const d = Math.hypot(a.x, a.z), dx = -a.x / d, dz = -a.z / d;
      if (a.wall) {
        const wx = a.x + dx * 9.15, wz = a.z + dz * 9.15, half = a.wall * 0.3 + 0.3;
        g += `<line x1="${X(wx - dz * half)}" y1="${Y(wz + dx * half)}" x2="${X(wx + dz * half)}" y2="${Y(wz - dx * half)}" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>`;
      }
      g += `<circle cx="${X(a.x)}" cy="${Y(a.z)}" r="3.4" fill="#fff" stroke="#0b1a10" stroke-width="1.2"/>`;
      if (targets && a.targets) for (const t of a.targets) g += `<circle cx="${X(t.x)}" cy="${top - 3}" r="2.2" fill="#facc15"/>`;
    } else if (a.kind === 'penalti') {
      g += `<circle cx="${X(0)}" cy="${Y(11)}" r="3.4" fill="#fff" stroke="#0b1a10" stroke-width="1.2"/>`;
    } else if (a.kind === 'jogada') {
      for (const d of a.defenders || []) g += `<circle cx="${X(d[0])}" cy="${Y(d[1])}" r="2.6" fill="#ef4444" stroke="#3a0b0b" stroke-width="1"/>`;
      if (a.from) g += `<line x1="${X(a.from[0])}" y1="${Y(a.from[1])}" x2="${X(a.x)}" y2="${Y(a.z)}" stroke="#fff" stroke-width="1" stroke-dasharray="2 2"/><circle cx="${X(a.from[0])}" cy="${Y(a.from[1])}" r="2.8" fill="#fff" stroke="#0b1a10" stroke-width="1"/>`;
      g += `<circle cx="${X(a.x)}" cy="${Y(a.z)}" r="3.4" fill="#22d3ee" stroke="#0b1a10" stroke-width="1.2"/>`;
    }
  }
  return g + '</svg>';
}
const diagramEl = (attempts, opts) => { const d = h('div', { class: 'diagram', html: pitchDiagram(attempts, opts) }); return d; };

function kindSummary(attempts) {
  const c = { falta: 0, penalti: 0, jogada: 0, escanteio: 0, lateral: 0 };
  attempts.forEach((a) => { if (a.kind === 'jogada' && (a.start === 'escanteio' || a.start === 'lateral')) c[a.start]++; else c[a.kind]++; });
  const out = [];
  if (c.falta) out.push(`${c.falta} falta${c.falta > 1 ? 's' : ''}`);
  if (c.penalti) out.push(`${c.penalti} pênalti${c.penalti > 1 ? 's' : ''}`);
  if (c.jogada) out.push(`${c.jogada} jogada${c.jogada > 1 ? 's' : ''}`);
  if (c.escanteio) out.push(`${c.escanteio} escanteio${c.escanteio > 1 ? 's' : ''}`);
  if (c.lateral) out.push(`${c.lateral} lateral${c.lateral > 1 ? 'is' : ''}`);
  return out.join(', ');
}
const rnd = (a, b) => a + Math.random() * (b - a);
function fkSpot(minD, maxD, maxAng) {
  const d = Math.min(40, rnd(minD, maxD) * 1.3), ang = rnd(-maxAng, maxAng);   // ~30% mais longe
  let x = Math.sin(ang) * d, z = Math.cos(ang) * d;
  if (z < 17.5 && Math.abs(x) < 21) z = 17.6 + Math.random() * 1.5;
  return { x: +x.toFixed(2), z: +z.toFixed(2) };
}
const STARTS = ['meio', 'ponta', 'lateral', 'escanteio'];
function jogadaSpec(nDef, defSkill, keeper, start) {
  const st = start || STARTS[Math.floor(Math.random() * STARTS.length)];
  return makeJogada(st, Math.random, { nDef: st === 'escanteio' ? Math.min(3, nDef) : nDef, defSkill, keeper });
}

// ------------------------------------------------------------------ modos de treino
const TRAINING = [
  { id: 'faltas', name: 'Faltas', desc: 'Cobranças de vários pontos, com barreira e goleiro.' },
  { id: 'impossivel', name: 'Chutes Impossíveis', desc: 'Ângulo fechado e muito longe. Curva extra liberada.' },
  { id: 'alvos', name: 'Tiro ao Alvo', desc: 'Acerte os alvos nos cantos para pontos extras.' },
  { id: 'penaltis', name: 'Pênaltis', desc: 'Você contra o goleiro, da marca da cal.' },
  { id: 'jogadas', name: 'Jogadas', desc: 'Pelo meio, pelas pontas e de lateral: drible, tabele e finalize.' },
  { id: 'escanteios', name: 'Escanteios', desc: 'O cruzamento vem e você chuta de primeira.' },
];
function trainingAttempts(id) {
  const out = [];
  if (id === 'faltas') for (let i = 0; i < 10; i++) out.push({ kind: 'falta', ...fkSpot(18, 30, 0.6), wall: 3 + Math.floor(Math.random() * 3), jump: 0.35, keeper: 0.6 });
  if (id === 'impossivel') for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) { const sx = Math.random() < 0.5 ? -1 : 1; out.push({ kind: 'falta', x: +(sx * rnd(17, 26)).toFixed(1), z: +rnd(4, 10).toFixed(1), wall: 5, jump: 0.5, keeper: 0.62, note: 'Quase na linha de fundo!' }); }
    else out.push({ kind: 'falta', ...fkSpot(32, 40, 0.35), wall: 6, jump: 0.55, keeper: 0.62, wallMove: Math.random() < 0.5 ? 1.1 : 0, note: 'De muito longe' });
  }
  if (id === 'alvos') for (let i = 0; i < 8; i++) out.push({ kind: 'falta', ...fkSpot(19, 26, 0.45), wall: 4, jump: 0.3, keeper: 0.5, targets: [{ x: (Math.random() < 0.5 ? -1 : 1) * rnd(2.4, 3.1), y: rnd(1.3, 2.05), r: 0.5 }] });
  if (id === 'penaltis') for (let i = 0; i < 10; i++) out.push({ kind: 'penalti', keeper: 0.68 });
  if (id === 'jogadas') for (let i = 0; i < 8; i++) out.push(jogadaSpec(3 + (i > 3 ? 1 : 0), 0.55, 0.62, ['meio', 'ponta', 'lateral', 'escanteio'][i % 4]));
  if (id === 'escanteios') for (let i = 0; i < 8; i++) out.push(jogadaSpec(2 + (i > 3 ? 1 : 0), 0.55, 0.62, 'escanteio'));
  return out;
}

function cupAttempts(cup, round) {
  const ci = CUPS.indexOf(cup), t = round / 2;
  const keeper = +(cup.keeper[0] + (cup.keeper[1] - cup.keeper[0]) * t).toFixed(2);
  const wall = Math.round(cup.wall[0] + (cup.wall[1] - cup.wall[0]) * t);
  const jump = 0.25 + 0.09 * ci;
  const fk = () => ({ kind: 'falta', ...fkSpot(19, 28 + ci, 0.6), wall, jump, keeper, wallMove: ci >= 3 && Math.random() < 0.35 ? 1 : 0 });
  const jg = () => jogadaSpec(Math.min(4, 2 + ci + (round > 1 ? 1 : 0)), 0.4 + ci * 0.09, keeper);
  return [jg(), jg(), Math.random() < 0.5 ? fk() : { kind: 'penalti', keeper: Math.min(0.95, keeper + 0.1) }, jg(), jg()];
}

// ==================================================================== App
export class App {
  constructor({ world, input, overlay }) {
    this.w = world; this.input = input; this.overlay = overlay;
    this.root = document.getElementById('ui');
    this.save = loadSave();
    sfx.setVolume(this.save.settings.sound ? 1 : 0);
    this.match = null; this.hud = null; this.backFn = null;
    this.scYaw = 0.15;
    this.scUpd = (dt) => this.showcaseUpdate(dt);
    // depois da partida: jogadores continuam animando atrás da tela de resultado
    this.afterUpd = (dt) => { const w = this.w; if (w.kicker) w.kicker.update(dt); if (w.keeper && w.keeper.root.visible) w.keeper.update(dt); };
  }
  // ---------------------------------------------------------------- utilidades
  persist() { writeSave(this.save); }
  team() { return teamById(this.save.team || 'aguias'); }
  myLook(o = {}) {
    const s = this.save, t = teamById(o.team || s.team || 'aguias');
    return {
      skin: s.look.skin, hair: s.look.hair, hairColor: s.look.hairColor, beard: s.look.beard, iris: s.look.iris,
      kit: kitOf(t), boots: bootColor(o.boots ?? s.equipped.boots), gloves: null,
      number: s.number, name: (s.name || '').toUpperCase(), crest: t.crestImg, sponsor: t.sponsor,
      cosmetics: { hat: o.hat ?? s.equipped.hat, mask: o.mask ?? s.equipped.mask },
    };
  }
  clear() { this.root.querySelectorAll('.screen, .modal').forEach((e) => e.remove()); }
  show(el, back = null) { this.clear(); this.root.append(el); this.backFn = back; }
  modal(content, onClose) {
    const m = baseModal(content, { onClose });
    m.el.__close = () => { m.close(); onClose && onClose(); };
    return m;
  }
  owned(cat, id) { return this.save.owned.includes(`${cat}:${id}`); }
  totalStars() { return Object.values(this.save.career.stars).reduce((a, b) => a + b, 0); }
  header(title, back, right = null) {
    return h('div', { class: 'topbar' }, back ? h('div', { class: 'iconbtn', onclick: () => { sfx.click(); back(); } }, icon('back')) : null, h('div', { class: 'h1 title-m grow' }, title), right);
  }
  // área transparente que gira o jogador com o dedo
  rotator(el) {
    let last = null;
    el.addEventListener('pointerdown', (e) => { last = e.clientX; this.dragging = true; try { el.setPointerCapture(e.pointerId); } catch (_) { /* */ } });
    el.addEventListener('pointermove', (e) => { if (last === null) return; this.scYaw += (e.clientX - last) * 0.012; last = e.clientX; });
    const up = () => { last = null; this.dragging = false; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return el;
  }
  back() {
    const m = this.root.querySelector('.modal');
    if (m) { (m.__close || (() => m.remove()))(); return 'ok'; }
    if (this.match) { this.pause(); return 'ok'; }
    if (this.backFn) { this.backFn(); return 'ok'; }
    return 'exit';
  }
  // ---------------------------------------------------------------- vitrine 3D
  showcase(view = 'home', snap = false) {
    const w = this.w;
    w.hidden = false;
    if (!w.showcaseOn) {
      w.showcase(this.myLook());
      w.ball.setSkin(this.save.equipped.ball);
      w.stadium.setCrowdColors([this.team().shirt, this.team().shirt2, this.team().trim]);
      this.scYaw = 0.15; w.updaters.delete(this.afterUpd); w.updaters.add(this.scUpd); snap = true;
    }
    this.view(view, snap);
  }
  view(name, snap = false) { const v = VIEWS[name] || VIEWS.home; this.w.rig.frame(v.pos, v.look, snap); }
  hide3D() { this.w.hidden = true; }
  showcaseUpdate(dt) {
    const w = this.w, k = w.kicker;
    if (!w.showcaseOn || !k) return;
    if (k.state === 'celebrate' && k.t > 2.8) { k.state = 'idle'; k.t = 0; k.pos.set(0, 0, 18); }
    if (k.state === 'idle' || k.state === 'after') k.faceYaw = this.scYaw;
    k.update(dt);
  }
  refreshLook(o) { if (this.w.kicker) this.w.kicker.player.setLook(this.myLook(o)); }

  // ================================================================ TÍTULO
  title() {
    this.showcase('title', true);
    const el = h('div', { class: 'screen scrim' },
      h('div', { class: 'logo fx', style: { marginTop: '3vh' } },
        h('div', { class: 'artwrap' },
          h('div', { class: 'rays' }),
          h('img', { class: 'art', src: logoJpg, alt: '' }),
          h('div', { class: 'shine' }),
          ...[[8, 12, 0], [86, 6, 0.7], [94, 64, 1.3], [4, 78, 0.4], [50, -4, 1.0], [70, 96, 1.7]].map(([x, y, d]) => h('i', { class: 'spark', style: { left: x + '%', top: y + '%', animationDelay: d + 's' } })),
          h('div', { class: 'ballpop' }, icon('ball'))),
        h('div', { class: 'a' }, ...'CRAQUE DA'.split('').map((c, i) => h('span', { style: { animationDelay: (0.05 * i) + 's' } }, c === ' ' ? '\u00a0' : c))),
        h('div', { class: 'b' }, ...'CURVA'.split('').map((c, i) => h('span', { style: { animationDelay: (0.4 + 0.08 * i) + 's' } }, c)))),
      h('div', { class: 'grow' }),
      h('button', { class: 'btn big', onclick: () => { sfx.ensure(); sfx.click(); sfx.crowd(0.5); this.save.team ? this.home() : this.teamSelect(true); } }, icon('play'), 'JOGAR'),
      h('div', { class: 'muted', style: { textAlign: 'center', marginTop: '12px', fontWeight: 700, fontSize: '13px' } }, 'Times e escudos fictícios   v1.8'),
    );
    this.show(el, null);
  }

  // ================================================================ ESCOLHA DE TIME
  teamSelect(first = false) {
    const s = this.save;
    let sel = s.team || TEAMS[0].id;
    this.showcase('team');
    this.refreshLook({ team: sel });
    const info = h('div', { class: 'panel', style: { padding: '10px 12px' } });
    const grid = h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' } });
    const renderInfo = () => {
      const t = teamById(sel); info.innerHTML = '';
      const bar = h('div', { class: 'xpbar', style: { width: '120px', height: '8px' } }, h('i', { style: { width: `${((t.rating - 60) / 25) * 100}%` } }));
      info.append(h('div', { class: 'row' }, h('img', { src: t.crestURL, class: 'crest' }),
        h('div', { class: 'col grow', style: { gap: '3px' } }, h('div', { class: 'h1 title-m' }, t.name), h('div', { class: 'muted', style: { fontWeight: 700, fontSize: '14px' } }, t.city), bar),
        h('div', { class: 'col center', style: { gap: '0' } }, h('div', { class: 'h1', style: { fontSize: '32px', color: 'var(--lime)' } }, t.rating), h('div', { class: 'muted', style: { fontSize: '11px', fontWeight: 800 } }, 'FORÇA'))));
    };
    TEAMS.forEach((t) => {
      const c = h('div', { class: 'card' + (t.id === sel ? ' sel' : ''), style: { padding: '6px' }, onclick: () => {
        sel = t.id; grid.querySelectorAll('.card').forEach((x) => x.classList.remove('sel')); c.classList.add('sel');
        renderInfo(); this.refreshLook({ team: t.id }); this.w.stadium.setCrowdColors([t.shirt, t.shirt2, t.trim]); sfx.click();
      } }, h('img', { src: t.crestURL, style: { width: '100%', aspectRatio: '1', objectFit: 'contain' } }), h('div', { class: 'nm', style: { minHeight: '0', fontSize: '12px' } }, t.short));
      grid.append(c);
    });
    renderInfo();
    const done = () => {
      sfx.click();
      if (s.team && s.team !== sel && s.cups.run) { s.cups.run = null; toast('Campeonato em andamento cancelado'); }
      s.team = sel; this.persist();
      this.refreshLook();
      first ? this.home() : this.profile();
    };
    const el = h('div', { class: 'screen scrim' },
      this.header('Escolha seu time', first ? null : () => { this.refreshLook(); this.w.stadium.setCrowdColors([this.team().shirt, this.team().shirt2, this.team().trim]); this.profile(); }),
      this.rotator(h('div', { class: 'grow' })),
      info,
      h('div', { class: 'scroll', style: { maxHeight: '31vh', marginTop: '8px', padding: '2px' } }, grid),
      h('button', { class: 'btn big', style: { marginTop: '10px' }, onclick: done }, 'CONFIRMAR'),
    );
    this.show(el, first ? null : () => this.profile());
  }

  // ================================================================ VISUAL DO JOGADOR
  appearance(first = false) {
    const s = this.save;
    this.showcase('face');
    this.refreshLook({ hat: 'nenhum', mask: 'nenhuma' });
    const base = () => ({ ...this.myLook({ hat: 'nenhum', mask: 'nenhuma' }) });
    const upd = () => { this.refreshLook({ hat: 'nenhum', mask: 'nenhuma' }); };
    const body = h('div', { class: 'col', style: { gap: '12px' } });
    const section = (label, content) => h('div', { class: 'col', style: { gap: '6px' } }, h('div', { class: 'sect' }, label), content);
    const swatches = (list, key, after) => {
      const row = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '8px' } });
      list.forEach((c) => {
        const sw = h('div', { class: 'swatch' + (s.look[key] === c ? ' sel' : ''), style: { background: c }, onclick: () => { s.look[key] = c; row.querySelectorAll('.swatch').forEach((x) => x.classList.remove('sel')); sw.classList.add('sel'); upd(); sfx.click(); after && after(); } });
        row.append(sw);
      });
      return row;
    };
    const thumbsRow = (kind, list, key, names) => {
      const row = h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(4, 1fr)', gap: '7px' } });
      const fill = () => {
        row.innerHTML = '';
        list.forEach((id) => {
          const img = h('img', { class: 'thumb' });
          const c = h('div', { class: 'card' + (s.look[key] === id ? ' sel' : ''), style: { padding: '5px' }, onclick: () => { s.look[key] = id; row.querySelectorAll('.card').forEach((x) => x.classList.remove('sel')); c.classList.add('sel'); upd(); sfx.click(); } }, img, h('div', { class: 'nm', style: { minHeight: '0', fontSize: '11px' } }, names[id] || id));
          const L = base(); L.hair = kind === 'hair' ? id : L.hair;
          thumbAsync(kind, id, L, { key: `${s.look.skin}|${s.look.hairColor}|${kind === 'beard' ? s.look.hair : ''}` }, img);
          row.append(c);
        });
      };
      fill(); row.refill = fill;
      return row;
    };
    const nameInp = h('input', { class: 'inp', maxlength: '12', value: s.name, oninput: (e) => { s.name = e.target.value.replace(/[^\p{L}\p{N} .'-]/gu, '').slice(0, 12); upd(); } });
    const numInp = h('input', { class: 'inp', type: 'number', min: '1', max: '99', value: s.number, style: { width: '86px', textAlign: 'center' }, oninput: (e) => { const n = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 10)); s.number = n; upd(); } });
    const hairRow = thumbsRow('hair', HAIR_STYLES().filter((x) => HAIR_NAMES[x]), 'hair', HAIR_NAMES);
    const beardRow = thumbsRow('beard', BEARD_STYLES(), 'beard', BEARD_NAMES);
    body.append(
      section('NOME E NÚMERO', h('div', { class: 'row' }, nameInp, numInp)),
      section('PELE', swatches(SKINS, 'skin', () => { hairRow.refill(); beardRow.refill(); })),
      section('CABELO', hairRow),
      section('COR DO CABELO', swatches(HAIR_COLORS, 'hairColor', () => { hairRow.refill(); beardRow.refill(); })),
      section('BARBA', beardRow),
      section('OLHOS', swatches(IRIS, 'iris')),
    );
    const finish = () => {
      sfx.click();
      if (!s.name.trim()) s.name = 'Craque';
      this.persist(); this.refreshLook();
      if (first) { s.tutorial = true; this.persist(); this.home(); } else this.profile();
    };
    const el = h('div', { class: 'screen' },
      this.header(first ? 'Crie seu craque' : 'Visual', first ? null : finish),
      this.rotator(h('div', { class: 'grow', style: { minHeight: '12vh' } })),
      h('div', { class: 'panel col fitpanel', style: { flex: '0 1 auto', maxHeight: '64vh', padding: '12px', gap: '10px' } },
        h('div', { class: 'scroll', style: { flex: '1', minHeight: '0', paddingRight: '2px' } }, body),
        h('button', { class: 'btn', onclick: finish }, first ? 'COMEÇAR A JOGAR' : 'SALVAR')),
    );
    this.show(el, finish);
  }

  // ================================================================ MENU PRINCIPAL
  topbar() {
    const s = this.save, frac = s.xp / xpToNext(s.level);
    return h('div', { class: 'topbar' }, levelBadge(s.level, frac),
      h('div', { class: 'col grow', style: { gap: '4px' } }, h('div', { class: 'h1 title-s' }, s.name || 'Craque'), h('div', { class: 'xpbar' }, h('i', { style: { width: `${frac * 100}%` } })), h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 800 } }, `NÍVEL ${s.level}   ${s.xp}/${xpToNext(s.level)} XP`)),
      coinPill(s.coins), h('div', { class: 'iconbtn', onclick: () => { sfx.click(); this.settings(); } }, icon('gear')));
  }
  home() {
    const s = this.save, t = this.team();
    this.showcase('home');
    this.refreshLook();
    const run = s.cups.run && !s.cups.run.done ? s.cups.run : null;
    const el = h('div', { class: 'screen scrim' },
      this.topbar(),
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('img', { src: t.crestURL, class: 'crest', style: { width: '46px', height: '46px' } }),
        h('div', { class: 'col', style: { gap: '1px' } }, h('div', { class: 'h1 title-s' }, t.name), h('div', { class: 'muted', style: { fontSize: '13px', fontWeight: 700 } }, `Camisa ${s.number}, ${t.city}`)),
        h('div', { class: 'grow' }),
        s.skillPts > 0 ? h('div', { class: 'tag', style: { cursor: 'pointer', pointerEvents: 'auto' }, onclick: () => this.profile() }, `+${s.skillPts} HABILIDADE`) : null),
      this.rotator(h('div', { class: 'grow' })),
      h('div', { class: 'col', style: { gap: '11px' } },
        h('div', { class: 'photocard', style: { backgroundImage: `url(${PHOTO.career})` }, onclick: () => { sfx.click(); this.career(); } }, h('i', { class: 'edge' }),
          h('div', { class: 't' }, 'Carreira'), h('div', { class: 's' }, icon('star', 'mini'), `${this.totalStars()} de ${MAX_STARS} estrelas`)),
        h('div', { class: 'photocard gold', style: { backgroundImage: `url(${PHOTO.cups})` }, onclick: () => { sfx.click(); this.cups(); } }, h('i', { class: 'edge' }),
          h('div', { class: 't' }, 'Campeonatos'), h('div', { class: 's' }, icon('trophy', 'mini'), run ? `Em andamento: ${ROUNDS[run.round]}` : 'Mata-mata com 8 times')),
        h('div', { class: 'row', style: { gap: '8px' } },
          h('button', { class: 'btn sec grow small tall', onclick: () => { sfx.click(); this.training(); } }, icon('target'), 'TREINO'),
          h('button', { class: 'btn sec grow small tall', onclick: () => { sfx.click(); this.shop(); } }, icon('bag'), 'LOJA'),
          h('button', { class: 'btn sec grow small tall', onclick: () => { sfx.click(); this.profile(); } }, icon('user'), 'PERFIL'))),
    );
    this.show(el, null);
    const d = checkDaily(s);
    if (d) { this.persist(); setTimeout(() => this.dailyModal(d), 350); }
  }
  dailyModal(d) {
    const days = h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', width: '100%' } });
    for (let i = 1; i <= 7; i++) days.append(h('div', { class: 'daycell' + (i < d.streak ? ' got' : i === d.streak ? ' today' : '') }, h('div', {}, `DIA ${i}`), icon('coin'), h('b', {}, 80 * i)));
    const m = this.modal(h('div', { class: 'col center', style: { gap: '12px' } },
      h('div', { class: 'h1 title-l' }, 'Recompensa diária'), h('div', { class: 'muted' }, 'Aumenta a cada dia seguido, até o dia 7.'),
      days, h('div', { class: 'price', style: { fontSize: '30px' } }, icon('coin'), `+${d.coins}`),
      h('button', { class: 'btn', style: { width: '100%' }, onclick: () => { m.close(); sfx.coin(); this.home(); } }, 'PEGAR')), () => this.home());
  }

  // ================================================================ CONFIGURAÇÕES
  credits() {
    const it = (t, d) => h('p', {}, h('b', {}, t), h('br'), d);
    const body = h('div', { class: 'col', style: { gap: '10px' } },
      h('div', { class: 'h1 title-l', style: { textAlign: 'center' } }, 'Créditos'),
      h('div', { class: 'scroll credits', style: { maxHeight: '58vh' } },
        it('Estádio do jogo, céu e reflexos', 'Panorama "Stadium 01", foto de Sergej Majboroda. Poly Haven (polyhaven.com), licença CC0. Faixas de publicidade apagadas.'),
        it('Gramado', 'Chão do mesmo panorama "Stadium 01", reprojetado de cima. Poly Haven, CC0.'),
        it('Fotos do menu', 'Panorama "Orlando Stadium", fotos de Dimitrios Savva e processamento de Greg Zaal. Poly Haven, CC0. Cartão de campeonatos: "Stadium 01".'),
        it('Bola Retrô de Couro', 'Modelo 3D escaneado "Football", de Amal Kumar. Poly Haven, CC0.'),
        it('Som da torcida', '"Arrowhead Stadium crowd noise", de Kj1595, Wikimedia Commons, licença CC BY-SA 4.0. Reação "Ohhh ahhh", de starlite, Wikimedia Commons, domínio público.'),
        it('Torcida nas arquibancadas', 'Desenhada pelo próprio jogo sobre a foto do estádio.'),
        it('Fontes', 'Barlow e Barlow Condensed, de Jeremy Tribby. SIL Open Font License.'),
        it('Motor 3D', 'three.js (licença MIT).'),
        it('Times e marcas', 'Todos os times, escudos, jogadores e patrocinadores são fictícios e desenhados pelo próprio jogo.')),
      h('button', { class: 'btn small', onclick: () => m.close() }, 'FECHAR'));
    const m = this.modal(body, () => {});
  }
  settings() {
    const s = this.save;
    const chip = (label, on, fn) => h('div', { class: 'tab' + (on ? ' on' : ''), onclick: fn }, label);
    const body = h('div', { class: 'col', style: { gap: '12px' } });
    const render = () => {
      body.innerHTML = '';
      body.append(h('div', { class: 'h1 title-l', style: { textAlign: 'center' } }, 'Ajustes'),
        h('div', { class: 'sect' }, 'GRÁFICOS'),
        h('div', { class: 'row' }, ...[['alta', 'ALTA'], ['media', 'MÉDIA'], ['baixa', 'BAIXA']].map(([q, l]) => chip(l, s.settings.quality === q, () => { if (s.settings.quality === q) return; s.settings.quality = q; this.persist(); toast('Aplicando gráficos...'); setTimeout(() => location.reload(), 500); }))),
        h('div', { class: 'sect' }, 'SOM'),
        h('div', { class: 'row' }, chip('LIGADO', !!s.settings.sound, () => { s.settings.sound = 1; sfx.setVolume(1); this.persist(); render(); sfx.click(); }), chip('DESLIGADO', !s.settings.sound, () => { s.settings.sound = 0; sfx.setVolume(0); this.persist(); render(); })),
        h('div', { class: 'sect' }, 'VIBRAÇÃO'),
        h('div', { class: 'row' }, chip('LIGADA', !!s.settings.vibrate, () => { s.settings.vibrate = true; this.persist(); render(); navigator.vibrate && navigator.vibrate(40); }), chip('DESLIGADA', !s.settings.vibrate, () => { s.settings.vibrate = false; this.persist(); render(); })),
        h('button', { class: 'btn sec small', onclick: () => { m.close(); this.credits(); } }, 'CRÉDITOS DAS IMAGENS'),
        h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Times, escudos e patrocinadores do jogo são fictícios.'),
        h('div', { class: 'row' }, h('button', { class: 'btn red small grow', onclick: () => this.confirmReset() }, 'APAGAR PROGRESSO'), h('button', { class: 'btn small grow', onclick: () => m.close() }, 'FECHAR')));
    };
    render();
    const m = this.modal(body, () => {});
  }
  confirmReset() {
    const m = this.modal(h('div', { class: 'col center', style: { gap: '12px' } }, h('div', { class: 'h1 title-m' }, 'Apagar tudo?'), h('div', { class: 'muted', style: { fontWeight: 700 } }, 'Nível, moedas, itens e estrelas serão perdidos.'),
      h('div', { class: 'row', style: { width: '100%' } }, h('button', { class: 'btn sec small grow', onclick: () => m.close() }, 'CANCELAR'), h('button', { class: 'btn red small grow', onclick: () => { resetSave(); location.reload(); } }, 'APAGAR'))), () => {});
  }

  // ================================================================ PARTIDA (genérico)
  startMatch(o) {
    const s = this.save, me = this.team(), opp = o.opp;
    this.endMatch();
    this.clear();
    this.w.hidden = false; this.w.paused = false;
    this.w.updaters.delete(this.scUpd); this.w.updaters.delete(this.afterUpd);
    const seed = Math.floor(Math.random() * 1e6);
    const keeperLook = randomLook(seed + 1, opp, { keeper: true });
    const wallLooks = [0, 1, 2, 3, 4, 5].map((i) => randomLook(seed + 10 + i, opp));
    const defLooks = Array.from({ length: 11 }, (_, i) => randomLook(seed + 30 + i, opp, { number: [3, 4, 2, 6, 5, 8, 14, 15, 13, 16, 18][i] }));
    const mateLooks = [0, 1].map((i) => randomLook(seed + 50 + i, me, { number: [7, 9][i] }));
    const hud = new Hud(this.root, { onPause: () => this.pause() });
    this.hud = hud; this.matchOpts = o;
    const cfg = {
      myLook: this.myLook(), keeperLook, wallLooks, defLooks, mateLooks, myTeam: me, oppTeam: opp,
      ballSkin: s.equipped.ball, trailColor: trailColor(s.equipped.trail), stats: s.skills,
      attempts: o.attempts, objectiveText: o.objectiveText || '', hudExtra: o.hudExtra, between: o.between, stopWhen: o.stopWhen,
      curveMul: o.curveMul || 1, noError: o.noError,
      celebration: s.settings.celebration ?? null,
      onCelebration: (k) => { s.settings.celebration = k; this.persist(); },
      vibrate: (ms) => { if (s.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); },
      onAttemptResult: (res, m) => {
        s.stats.shots++;
        if (res.outcome === 'gol') { s.stats.goals++; if (s.settings.vibrate && navigator.vibrate) navigator.vibrate([40, 40, 80]); }
        s.stats.bestStreak = Math.max(s.stats.bestStreak, m.combo);
        o.onAttemptResult && o.onAttemptResult(res, m);
      },
      onEnd: (sum, m) => { setTimeout(() => { this.endMatch(); o.onEnd(sum, m); }, 300); },
    };
    this.match = new Match(this.w, { ui: hud, overlay: this.overlay, input: this.input }, cfg);
    this.match.start();
    this.backFn = () => this.pause();
  }
  endMatch() {
    if (this.match) { this.match.destroy(); this.match = null; this.w.updaters.add(this.afterUpd); }
    if (this.hud) { this.hud.destroy(); this.hud = null; }
    this.w.paused = false;
  }
  pause() {
    if (!this.match || this.root.querySelector('.modal')) return;
    this.w.paused = true; this.input.cancel(); this.overlay.clear();
    const o = this.matchOpts;
    const resume = () => { this.w.paused = false; };
    const m = this.modal(h('div', { class: 'col', style: { gap: '12px' } },
      h('div', { class: 'h1 title-l', style: { textAlign: 'center' } }, 'Pausa'),
      o.title ? h('div', { class: 'muted', style: { textAlign: 'center', fontWeight: 800 } }, o.title) : null,
      h('button', { class: 'btn', onclick: () => { m.close(); resume(); } }, icon('play'), 'CONTINUAR'),
      h('button', { class: 'btn sec', onclick: () => { m.close(); this.endMatch(); o.retry ? o.retry() : this.home(); } }, 'RECOMEÇAR'),
      h('button', { class: 'btn red', onclick: () => { m.close(); this.endMatch(); o.quit ? o.quit() : this.home(); } }, 'SAIR')), resume);
  }
  // tela de resultado (por cima do estádio)
  results(r) {
    const s = this.save, frac = s.xp / xpToNext(s.level);
    const stat = (k, v) => h('div', { class: 'col center', style: { gap: '0' } }, h('div', { class: 'h1', style: { fontSize: '30px' } }, v), h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 800 } }, k));
    const bar = h('i', { style: { width: '0%' } });
    const panel = h('div', { class: 'panel col center', style: { gap: '12px', animation: 'pop .35s ease' } },
      h('div', { class: 'h1 title-l', style: { color: r.good ? 'var(--lime)' : '#fca5a5' } }, r.title),
      r.subtitle ? h('div', { class: 'h1 title-m' }, r.subtitle) : null,
      r.stars !== undefined ? starsEl(r.stars, 3, true, true) : null,
      r.note ? h('div', { class: 'muted', style: { fontWeight: 800, fontSize: '14px' } }, r.note) : null,
      h('div', { class: 'row center', style: { gap: '26px' } }, stat('GOLS', `${r.sum.goals}/${r.sum.results.length}`), stat('PONTOS', r.sum.points.toLocaleString('pt-BR'))),
      h('div', { class: 'row center', style: { gap: '18px' } }, h('div', { class: 'price', style: { fontSize: '26px' } }, icon('coin'), `+${r.coins}`), h('div', { class: 'h1', style: { fontSize: '24px', color: 'var(--cyan)' } }, `+${r.xp} XP`)),
      h('div', { class: 'row', style: { width: '100%' } }, levelBadge(s.level, frac), h('div', { class: 'xpbar grow' }, bar)),
      h('div', { class: 'col', style: { width: '100%', gap: '9px' } }, ...r.buttons.map(([label, fn, cls]) => h('button', { class: 'btn ' + (cls || ''), onclick: () => { sfx.click(); fn(); } }, label))),
    );
    const el = h('div', { class: 'screen scrim', style: { justifyContent: 'center' } }, panel);
    this.show(el, r.buttons[r.buttons.length - 1][1]);
    setTimeout(() => (bar.style.width = `${frac * 100}%`), 350);
    setTimeout(() => sfx.coin(), 500);
    if (r.ups && r.ups.length) setTimeout(() => this.levelUpModal(r.ups), 1100);
  }
  levelUpModal(ups) {
    const last = ups[ups.length - 1];
    const coins = ups.reduce((a, u) => a + u.coins, 0);
    const unlocks = [];
    for (const cat of CAT_ORDER) for (const it of SHOP[cat].items) if (it.level && ups.some((u) => u.level === it.level)) unlocks.push(it.name);
    const cupUnlock = CUPS.filter((c) => ups.some((u) => u.level === c.level)).map((c) => c.name);
    sfx.levelUp();
    const m = this.modal(h('div', { class: 'col center', style: { gap: '10px' } },
      h('div', { class: 'muted h1', style: { fontSize: '18px' } }, 'Subiu de nível'),
      h('div', { style: { transform: 'scale(1.6)', margin: '16px' } }, levelBadge(last.level, 1)),
      h('div', { class: 'h1 title-l' }, `Nível ${last.level}`),
      h('div', { class: 'price', style: { fontSize: '24px' } }, icon('coin'), `+${coins}`),
      h('div', { class: 'tag' }, `+${ups.length} ponto${ups.length > 1 ? 's' : ''} de habilidade`),
      unlocks.length ? h('div', { class: 'muted', style: { fontWeight: 700, fontSize: '14px' } }, 'Liberado na loja: ' + unlocks.join(', ')) : null,
      cupUnlock.length ? h('div', { style: { fontWeight: 800, color: 'var(--gold)' } }, 'Novo campeonato: ' + cupUnlock.join(', ')) : null,
      h('button', { class: 'btn', style: { width: '100%' }, onclick: () => m.close() }, 'CONTINUAR')), () => {});
  }
  oppFor(seedN) { const others = TEAMS.filter((t) => t.id !== this.save.team); return others[seedN % others.length]; }

  // ================================================================ CARREIRA
  career(worldIdx) {
    const s = this.save;
    this.hide3D();
    if (worldIdx === undefined) {
      const firstOpen = LEVELS.find((L) => isUnlocked(s, L) && !(s.career.stars[L.id] > 0));
      worldIdx = firstOpen ? firstOpen.world - 1 : 3;
    }
    const W = WORLDS[worldIdx];
    const levels = LEVELS.filter((L) => L.world === W.id);
    const wStars = levels.reduce((a, L) => a + (s.career.stars[L.id] || 0), 0);
    const tabs = h('div', { class: 'tabs' }, ...WORLDS.map((w2, i) => {
      const open = isUnlocked(s, LEVELS[i * 10]);
      return h('div', { class: 'tab' + (i === worldIdx ? ' on' : ''), style: { display: 'flex', alignItems: 'center', gap: '5px' }, onclick: () => { if (!open) { toast('Complete o mundo anterior'); return; } sfx.click(); this.career(i); } }, open ? null : icon('lock', 'mini'), `${i + 1}. ${w2.name}`);
    }));
    const grid = h('div', { class: 'grid lvlgrid' });
    let nextMarked = false;
    levels.forEach((L) => {
      const open = isUnlocked(s, L), st = s.career.stars[L.id] || 0;
      const isNext = open && !st && !nextMarked; if (isNext) nextMarked = true;
      grid.append(h('div', { class: 'lvlcell' + (open ? '' : ' locked') + (isNext ? ' next' : ''), onclick: () => { if (!open) { toast('Complete a fase anterior'); return; } sfx.click(); this.levelModal(L); } },
        open ? h('div', {}, L.id) : icon('lock', 'mid'), open ? starsEl(st) : null));
    });
    const el = h('div', { class: 'screen dark' },
      this.header('Carreira', () => this.home(), h('span', { class: 'pill' }, icon('star'), h('span', {}, `${this.totalStars()}/${MAX_STARS}`))),
      h('div', { style: { marginTop: '10px' } }, tabs),
      h('div', { class: 'panel', style: { marginTop: '8px', borderColor: W.color, background: `linear-gradient(135deg, ${W.color}55, rgba(8,22,16,.9) 60%)` } },
        h('div', { class: 'row' }, h('div', { class: 'col grow', style: { gap: '3px' } }, h('div', { class: 'h1 title-l' }, `Mundo ${W.id}: ${W.name}`), h('div', { class: 'muted', style: { fontWeight: 700 } }, W.desc)),
          h('div', { class: 'col center', style: { gap: '0' } }, h('div', { class: 'h1', style: { fontSize: '26px' } }, `${wStars}/30`), icon('star', 'mid')))),
      h('div', { class: 'scroll grow', style: { marginTop: '12px' } }, grid,
        h('div', { class: 'muted', style: { marginTop: '14px', fontWeight: 700, fontSize: '13px', textAlign: 'center' } }, 'Até 3 estrelas por fase.')),
    );
    this.show(el, () => this.home());
  }
  levelModal(L) {
    const s = this.save, st = s.career.stars[L.id] || 0;
    const need = (n, k) => h('div', { class: 'col center', style: { gap: '2px' } }, starsEl(k), h('div', { style: { fontWeight: 900 } }, `${n} gol${n > 1 ? 's' : ''}`));
    const m = this.modal(h('div', { class: 'col', style: { gap: '10px' } },
      h('div', { class: 'row' }, h('div', { class: 'col grow', style: { gap: '2px' } }, h('div', { class: 'muted h1', style: { fontSize: '16px' } }, `Fase ${L.id}   ${WORLDS[L.world - 1].name}`), h('div', { class: 'h1 title-l' }, L.title)), starsEl(st)),
      diagramEl(L.attempts),
      h('div', { style: { fontWeight: 800, textAlign: 'center' } }, kindSummary(L.attempts)),
      L.note ? h('div', { class: 'muted', style: { fontWeight: 700, textAlign: 'center' } }, L.note) : null,
      h('div', { class: 'row', style: { justifyContent: 'space-around' } }, need(L.need, 1), need(L.need2, 2), need(L.need3, 3)),
      h('div', { class: 'row center', style: { gap: '14px' } }, h('div', { class: 'price' }, icon('coin'), `+${L.reward} por estrela nova`), s.career.best[L.id] ? h('div', { class: 'muted', style: { fontWeight: 800 } }, `Recorde: ${s.career.best[L.id]}`) : null),
      h('div', { class: 'row' }, h('button', { class: 'btn sec small grow', onclick: () => m.close() }, 'VOLTAR'), h('button', { class: 'btn grow', onclick: () => { m.close(); this.startCareer(L); } }, icon('play'), 'JOGAR'))), () => {});
  }
  startCareer(L) {
    this.startMatch({
      opp: this.oppFor(L.id * 5), attempts: L.attempts, title: `Fase ${L.id}: ${L.title}`,
      objectiveText: `Fase ${L.id}  |  ${L.need} gol${L.need > 1 ? 's' : ''} = 1 estrela`,
      onEnd: (sum) => this.careerEnd(L, sum), retry: () => this.startCareer(L), quit: () => this.career(L.world - 1),
    });
  }
  careerEnd(L, sum) {
    const s = this.save, stars = starsFor(L, sum.goals), prev = s.career.stars[L.id] || 0;
    const r = rewardsFor(sum.points);
    let coins = r.coins, xp = r.xp + stars * 15;
    if (stars > prev) coins += L.reward * (stars - prev);
    s.career.stars[L.id] = Math.max(prev, stars);
    s.career.best[L.id] = Math.max(s.career.best[L.id] || 0, sum.points);
    s.stats.matches++;
    const ups = grant(s, { xp, coins }); this.persist();
    const next = LEVELS[L.id];
    const buttons = [];
    if (stars > 0 && next) buttons.push(['PRÓXIMA FASE', () => this.levelModal2(next), '']);
    buttons.push(['JOGAR DE NOVO', () => this.startCareer(L), stars > 0 ? 'sec' : '']);
    buttons.push(['MAPA DA CARREIRA', () => this.career(L.world - 1), 'sec']);
    this.results({ title: stars > 0 ? 'Fase concluída' : 'Não foi dessa vez', good: stars > 0, stars, sum, coins, xp, ups, buttons,
      note: stars === 0 ? `Faça ${L.need} gol${L.need > 1 ? 's' : ''} para passar. Contorne a barreira com a curva.` : null });
  }
  levelModal2(L) { this.career(L.world - 1); this.levelModal(L); }

  // ================================================================ CAMPEONATOS
  cups() {
    const s = this.save;
    if (s.cups.run && !s.cups.run.done) return this.cupBracket();
    this.hide3D();
    const list = h('div', { class: 'col', style: { gap: '10px' } });
    CUPS.forEach((c) => {
      const locked = s.level < c.level, tro = s.cups.trophies[c.id] || 0;
      const card = h('div', { class: 'panel row', style: { gap: '12px', cursor: 'pointer', pointerEvents: 'auto', position: 'relative', borderColor: c.color, background: `linear-gradient(120deg, ${c.color}50, rgba(20,60,180,.95) 55%)` }, onclick: () => {
        if (locked) { toast(`Chegue ao nível ${c.level}`); return; }
        sfx.click(); this.confirmCup(c);
      } },
        h('div', { class: 'trophy-s' + (tro ? '' : ' off') }, icon('trophy')),
        h('div', { class: 'col grow', style: { gap: '3px' } }, h('div', { class: 'h1 title-m' }, c.name),
          h('div', { class: 'muted', style: { fontWeight: 700, fontSize: '13px' } }, '8 times, mata-mata, pênaltis no empate'),
          h('div', { class: 'row', style: { gap: '10px', flexWrap: 'wrap' } },
            h('div', { class: 'col', style: { gap: '0' } }, h('span', { class: 'muted', style: { fontSize: '11px', fontWeight: 800 } }, 'INSCRIÇÃO'), h('div', { class: 'price', style: { color: '#fff' } }, icon('coin'), c.fee.toLocaleString('pt-BR'))),
            h('div', { class: 'col', style: { gap: '0' } }, h('span', { class: 'muted', style: { fontSize: '11px', fontWeight: 800 } }, 'PRÊMIO'), h('div', { class: 'price' }, icon('coin'), c.prize.toLocaleString('pt-BR'))), c.reward ? h('div', { class: 'tag' }, 'Coroa de Louros') : null, tro ? h('div', { class: 'tag gray' }, `${tro}x campeão`) : null)),
        locked ? h('div', { class: 'lock' }, icon('lock'), `NÍVEL ${c.level}`) : null);
      list.append(card);
    });
    const el = h('div', { class: 'screen dark' },
      this.header('Campeonatos', () => this.home(), coinPill(s.coins)),
      h('div', { class: 'muted', style: { margin: '8px 2px 10px', fontWeight: 700 } }, '5 chutes por jogo. Faça mais gols que o rival para avançar.'),
      h('div', { class: 'scroll grow' }, list));
    this.show(el, () => this.home());
  }
  cupBracket() {
    const s = this.save, run = s.cups.run, cup = CUPS.find((c) => c.id === run.cupId);
    this.hide3D();
    const me = run.teams[0];
    const tile = (a, b, res) => {
      const row = (id, g, lost) => { const t = teamById(id); return h('div', { class: 'tm' + (id === me ? ' me' : '') + (lost ? ' lost' : '') }, h('img', { src: t.crestURL }), h('span', { class: 'grow' }, t.short), h('b', {}, g ?? '')); };
      const aLost = res && (res.ga < res.gb || (res.ga === res.gb && res.pens === 'b'));
      const bLost = res && (res.gb < res.ga || (res.ga === res.gb && res.pens === 'a'));
      return h('div', { class: 'match' }, row(a, res ? res.ga + (res.pens === 'a' ? '*' : '') : null, aLost), row(b, res ? res.gb + (res.pens === 'b' ? '*' : '') : null, bLost));
    };
    const cols = [0, 1, 2].map((r) => {
      const col = h('div', { class: 'col', style: { gap: r === 0 ? '6px' : r === 1 ? '46px' : '0', justifyContent: 'center' } });
      const list = run.bracket[r];
      if (!list) { for (let i = 0; i < [4, 2, 1][r]; i++) col.append(h('div', { class: 'match', style: { opacity: 0.4 } }, h('div', { class: 'tm' }, '—'), h('div', { class: 'tm' }, '—'))); return col; }
      for (let i = 0; i < list.length; i += 2) col.append(tile(list[i], list[i + 1], run.results[r] && run.results[r][i / 2]));
      return col;
    });
    const oppId = opponentOf(run), opp = teamById(oppId), mine = teamById(me);
    const el = h('div', { class: 'screen dark' },
      this.header(cup.name, () => this.home(), coinPill(s.coins)),
      h('div', { class: 'row', style: { justifyContent: 'space-around', marginTop: '10px' } }, ...ROUNDS.map((r, i) => h('div', { class: 'muted h1', style: { fontSize: '13px', color: i === run.round ? 'var(--lime)' : '' } }, r))),
      h('div', { class: 'bracket', style: { marginTop: '6px' } }, ...cols),
      h('div', { class: 'grow' }),
      h('div', { class: 'panel col center', style: { gap: '10px', borderColor: cup.color } },
        h('div', { class: 'h1 title-m', style: { color: 'var(--lime)' } }, ROUNDS[run.round]),
        h('div', { class: 'row center', style: { gap: '18px' } },
          h('div', { class: 'col center', style: { gap: '2px' } }, h('img', { src: mine.crestURL, class: 'crest', style: { width: '74px', height: '74px' } }), h('b', {}, mine.short)),
          h('div', { class: 'h1', style: { fontSize: '30px' } }, 'X'),
          h('div', { class: 'col center', style: { gap: '2px' } }, h('img', { src: opp.crestURL, class: 'crest', style: { width: '74px', height: '74px' } }), h('b', {}, opp.short))),
        h('div', { class: 'muted', style: { fontWeight: 700, fontSize: '13px' } }, `${opp.name}  |  força ${opp.rating}`),
        h('button', { class: 'btn big', style: { width: '100%' }, onclick: () => { sfx.click(); this.cupMatch(); } }, icon('play'), 'JOGAR'),
        h('button', { class: 'btn sec small', style: { width: '100%' }, onclick: () => this.confirmAbandon() }, 'ABANDONAR CAMPEONATO')),
    );
    this.show(el, () => this.home());
  }
  // inscrição: as moedas são descontadas na hora, antes de começar a copa
  confirmCup(c) {
    const s = this.save, can = s.coins >= c.fee;
    const m = this.modal(h('div', { class: 'col center', style: { gap: '12px' } }, h('div', { class: 'h1 title-m' }, c.name),
      h('div', { class: 'row center', style: { gap: '22px' } },
        h('div', { class: 'col center', style: { gap: '2px' } }, h('span', { class: 'muted', style: { fontWeight: 800, fontSize: '12px' } }, 'INSCRIÇÃO'), h('div', { class: 'price', style: { fontSize: '24px', color: '#fff' } }, icon('coin'), c.fee.toLocaleString('pt-BR'))),
        h('div', { class: 'col center', style: { gap: '2px' } }, h('span', { class: 'muted', style: { fontWeight: 800, fontSize: '12px' } }, 'PRÊMIO DO CAMPEÃO'), h('div', { class: 'price', style: { fontSize: '24px' } }, icon('coin'), c.prize.toLocaleString('pt-BR')))),
      h('div', { class: 'muted', style: { fontWeight: 700 } }, can ? `Você tem ${s.coins.toLocaleString('pt-BR')} moedas.` : `Moedas insuficientes: você tem ${s.coins.toLocaleString('pt-BR')}.`),
      h('div', { class: 'row', style: { width: '100%' } },
        h('button', { class: 'btn sec small grow', onclick: () => m.close() }, 'VOLTAR'),
        h('button', { class: 'btn gold small grow', disabled: !can, onclick: () => {
          if (this.save.coins < c.fee) { toast('Moedas insuficientes'); return; }
          this.save.coins -= c.fee; this.save.cups.run = newCupRun(c.id, this.save.team); this.persist();
          sfx.coin(); m.close(); toast(`Inscrição paga: -${c.fee.toLocaleString('pt-BR')} moedas`); this.cupBracket();
        } }, icon('coin', 'mid'), 'PAGAR E JOGAR'))), () => {});
  }
  confirmAbandon() {
    const m = this.modal(h('div', { class: 'col center', style: { gap: '12px' } }, h('div', { class: 'h1 title-m' }, 'Abandonar o campeonato?'), h('div', { class: 'muted', style: { fontWeight: 700 } }, 'Você perde o progresso desta copa.'),
      h('div', { class: 'row', style: { width: '100%' } }, h('button', { class: 'btn sec small grow', onclick: () => m.close() }, 'CONTINUAR'), h('button', { class: 'btn red small grow', onclick: () => { m.close(); this.save.cups.run = null; this.persist(); this.cups(); } }, 'ABANDONAR'))), () => {});
  }
  cupMatch() {
    const s = this.save, run = s.cups.run, cup = CUPS.find((c) => c.id === run.cupId);
    const me = this.team(), opp = teamById(opponentOf(run));
    const chance = oppChance(cup, s.team, opp.id, run.round);
    let oppGoals = 0;
    this.startMatch({
      opp, attempts: cupAttempts(cup, run.round), title: `${cup.name}  |  ${ROUNDS[run.round]}`,
      hudExtra: (m) => ({ board: { myCrest: me.crestURL, oppCrest: opp.crestURL, my: m.goals, opp: oppGoals, sub: `${ROUNDS[run.round].toUpperCase()}  |  CHANCE ${Math.min(m.i + 1, 5)}/5` } }),
      between: (m, go) => {
        const scored = Math.random() < chance;
        if (scored) { oppGoals++; sfx.ooh(); } else sfx.cheer();
        this.hud && this.hud.message(scored ? `Gol do ${opp.short}` : `${opp.short} perdeu`, scored ? 'O adversário marcou no ataque dele' : 'Seu goleiro defendeu o ataque deles', !scored);
        m.ui.hud(m.hudData());
        setTimeout(go, 1900);
      },
      onEnd: (sum) => {
        if (sum.goals === oppGoals) this.shootoutIntro(sum, oppGoals);
        else this.cupFinalize(sum.goals, oppGoals, false, sum);
      },
      retry: () => this.cupMatch(), quit: () => this.cupBracket(),
    });
  }
  shootoutIntro(sum, oppGoals) {
    const m = this.modal(h('div', { class: 'col center', style: { gap: '12px' } }, h('div', { class: 'h1 title-l' }, `Empate: ${sum.goals} x ${oppGoals}`), h('div', { style: { fontWeight: 800 } }, 'Pênaltis: cinco cobranças para cada lado.'),
      h('button', { class: 'btn', style: { width: '100%' }, onclick: () => { m.close(); this.shootout(sum, oppGoals); } }, 'BATER OS PÊNALTIS')), () => this.shootout(sum, oppGoals));
  }
  shootout(sum, oppGoals) {
    const s = this.save, run = s.cups.run, cup = CUPS.find((c) => c.id === run.cupId);
    const me = this.team(), opp = teamById(opponentOf(run));
    const kr = Math.min(0.92, cup.keeper[0] + (cup.keeper[1] - cup.keeper[0]) * run.round / 2 + 0.1);
    let po = 0;
    this.startMatch({
      opp, attempts: Array.from({ length: 10 }, () => ({ kind: 'penalti', keeper: kr })), title: 'Disputa de pênaltis',
      hudExtra: (m) => ({ board: { myCrest: me.crestURL, oppCrest: opp.crestURL, my: m.goals, opp: po, sub: `PÊNALTIS  |  ${m.results.length}/${Math.max(5, m.results.length)}` } }),
      between: (m, go) => {
        const sc = Math.random() < 0.7; if (sc) { po++; sfx.ooh(); } else sfx.cheer();
        this.hud && this.hud.message(sc ? `${opp.short} converteu` : `${opp.short} errou`, sc ? 'Gol do adversário' : 'Pra fora', !sc);
        m.ui.hud(m.hudData()); setTimeout(go, 1700);
      },
      stopWhen: (m) => { const n = m.results.length, g = m.goals; if (n < 5) return g + (5 - n) < po || po + (5 - n) < g; return g !== po; },
      onEnd: (s2) => { let win = s2.goals > po; if (s2.goals === po) win = Math.random() < 0.5; this.cupFinalize(sum.goals, oppGoals, win, { ...sum, points: sum.points + s2.points }, `${s2.goals} x ${po} nos pênaltis`); },
      retry: () => this.shootout(sum, oppGoals), quit: () => this.cupBracket(),
    });
  }
  cupFinalize(my, opp, wonPens, sum, pensText = '') {
    const s = this.save, run = s.cups.run, cup = CUPS.find((c) => c.id === run.cupId);
    const oppT = teamById(opponentOf(run)), me = this.team();
    const round = run.round;
    const iWon = my > opp || (my === opp && wonPens);
    advance(run, my, opp, wonPens);
    // moedas por partida de copa equilibradas com a inscrição (o grande prêmio é o título)
    const r = rewardsFor(sum.points); r.coins = Math.round(r.coins * 0.5);
    let coins = r.coins + (iWon ? 60 * (round + 1) : 15), xp = r.xp + (iWon ? 40 * (round + 1) : 10);
    const champion = run.champion === s.team;
    let note = pensText || null;
    if (champion) {
      coins += cup.prize; xp += 150;
      s.cups.trophies[cup.id] = (s.cups.trophies[cup.id] || 0) + 1; s.stats.cupWins++;
      if (cup.reward && !s.owned.includes(cup.reward)) { s.owned.push(cup.reward); note = 'Prêmio: Coroa de Louros, já na loja.'; }
    }
    s.stats.matches++;
    const ups = grant(s, { xp, coins });
    if (run.done) { s.cups.lastRun = run; s.cups.run = null; }
    this.persist();
    const buttons = [];
    if (champion) buttons.push(['COMEMORAR', () => this.champion(cup), 'gold']);
    else if (iWon) buttons.push([`IR PARA ${ROUNDS[run.round].toUpperCase()}`, () => this.cupBracket(), '']);
    else buttons.push(['TENTAR DE NOVO', () => { s.cups.run = newCupRun(cup.id, s.team); this.persist(); this.cupBracket(); }, '']);
    buttons.push(['MENU', () => this.home(), 'sec']);
    this.results({ title: champion ? 'Campeão!' : iWon ? 'Vitória!' : 'Eliminado', good: iWon, subtitle: `${me.short} ${my} x ${opp} ${oppT.short}`, note, sum, coins, xp, ups, buttons });
  }
  champion(cup) {
    this.showcase('home');
    const k = this.w.kicker; k.celebrate(); k.celebrateKind = 0;
    this.w.confetti.burst(new THREE.Vector3(0, 1.5, 18), [this.team().shirt, this.team().shirt2, this.team().trim, '#facc15']);
    sfx.cheer();
    const el = h('div', { class: 'screen scrim', style: { alignItems: 'center' } },
      h('div', { class: 'h1 title-l', style: { marginTop: '6vh', color: 'var(--gold)', textAlign: 'center' } }, 'Campeão'),
      h('div', { class: 'h1 title-xl', style: { textAlign: 'center' } }, cup.name),
      h('div', { class: 'trophy' }, icon('trophy')),
      h('div', { class: 'grow' }),
      h('button', { class: 'btn big', style: { width: '100%' }, onclick: () => this.home() }, 'CONTINUAR'));
    this.show(el, () => this.home());
  }

  // ================================================================ TREINO
  training() {
    this.hide3D();
    const list = h('div', { class: 'col', style: { gap: '10px' } });
    TRAINING.forEach((t) => {
      const sample = trainingAttempts(t.id).slice(0, t.id === 'penaltis' ? 1 : 5);
      list.append(h('div', { class: 'panel row', style: { gap: '12px', cursor: 'pointer', pointerEvents: 'auto', padding: '10px' }, onclick: () => { sfx.click(); this.startTraining(t); } },
        h('div', { class: 'diagram small', html: pitchDiagram(sample, { targets: true }) }),
        h('div', { class: 'col grow', style: { gap: '4px' } }, h('div', { class: 'h1 title-m' }, t.name), h('div', { class: 'muted', style: { fontWeight: 700, fontSize: '14px' } }, t.desc))));
    });
    const el = h('div', { class: 'screen dark' },
      this.header('Treino', () => this.home(), coinPill(this.save.coins)),
      h('div', { class: 'muted', style: { margin: '8px 2px 10px', fontWeight: 700 } }, 'Treino rende menos moedas e XP que a carreira.'),
      h('div', { class: 'scroll grow' }, list));
    this.show(el, () => this.home());
  }
  startTraining(t) {
    const attempts = trainingAttempts(t.id);
    this.startMatch({
      opp: this.oppFor(Math.floor(Math.random() * 15)), attempts, title: `Treino: ${t.name}`, objectiveText: `Treino  |  ${t.name}`,
      curveMul: t.id === 'impossivel' ? 1.45 : 1,
      onEnd: (sum) => {
        const s = this.save, r = rewardsFor(sum.points, 0.35);
        const ups = grant(s, r); this.persist();
        this.results({ title: 'Treino concluído', good: true, sum, coins: r.coins, xp: r.xp, ups, buttons: [['TREINAR DE NOVO', () => this.startTraining(t), ''], ['OUTRO TREINO', () => this.training(), 'sec'], ['MENU', () => this.home(), 'sec']] });
      },
      retry: () => this.startTraining(t), quit: () => this.training(),
    });
  }

  // ================================================================ LOJA
  shop(cat = 'hat') {
    const s = this.save;
    this.showcase(cat);
    let sel = s.equipped[cat];
    const preview = () => {
      const o = {}; if (cat === 'hat' || cat === 'mask' || cat === 'boots') o[cat] = sel;
      this.refreshLook(o);
      this.w.ball.setSkin(cat === 'ball' ? sel : s.equipped.ball);
    };
    preview();
    const coinEl = h('span', {}, coinPill(s.coins));
    const tabs = h('div', { class: 'tabs' }, ...CAT_ORDER.map((c) => h('div', { class: 'tab' + (c === cat ? ' on' : ''), onclick: () => { sfx.click(); this.leaveShopPreview(); this.shop(c); } }, SHOP[c].title)));
    const grid = h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' } });
    const action = h('div', { class: 'row', style: { gap: '10px', flex: '0 0 auto' } });
    const base = this.myLook({ hat: 'nenhum', mask: 'nenhuma' });
    const lookKey = `${s.look.skin}|${s.look.hair}|${s.look.hairColor}|${s.look.beard}`;
    const cards = new Map();
    const lockedOf = (it) => (it.special && !this.owned(cat, it.id) ? it.special : it.level && s.level < it.level && !this.owned(cat, it.id) ? `Nível ${it.level}` : null);
    const renderAction = () => {
      const it = findItem(cat, sel); action.innerHTML = '';
      if (!it) return;
      const owned = this.owned(cat, it.id), eq = s.equipped[cat] === it.id, lock = lockedOf(it);
      action.append(h('div', { class: 'col grow', style: { gap: '2px' } }, h('div', { class: 'h1 title-s' }, it.name), h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 800 } }, SHOP[cat].title.toUpperCase())));
      let btn;
      if (eq) btn = h('button', { class: 'btn sec', disabled: true }, icon('check', 'mid'), 'EQUIPADO');
      else if (owned) btn = h('button', { class: 'btn', onclick: () => { s.equipped[cat] = it.id; this.persist(); sfx.click(); this.w.kicker.celebrate(); renderAll(); } }, 'EQUIPAR');
      else if (lock) btn = h('button', { class: 'btn sec', disabled: true }, icon('lock', 'mid'), lock);
      else {
        const can = s.coins >= it.price;
        btn = h('button', { class: 'btn gold', onclick: () => {
          if (!can) { toast('Moedas insuficientes'); return; }
          s.coins -= it.price; s.owned.push(`${cat}:${it.id}`); s.equipped[cat] = it.id; this.persist();
          sfx.coin(); this.w.kicker.celebrate(); toast(`${it.name} comprado`);
          coinEl.innerHTML = ''; coinEl.append(coinPill(s.coins)); renderAll();
        } }, icon('coin', 'mid'), it.price.toLocaleString('pt-BR'));
        if (!can) btn.style.filter = 'grayscale(.6) brightness(.8)';
      }
      action.append(btn);
    };
    const renderAll = () => {
      for (const [id, c] of cards) {
        const it = findItem(cat, id);
        c.classList.toggle('sel', id === sel);
        const foot = c.querySelector('.foot'); foot.innerHTML = '';
        if (s.equipped[cat] === id) foot.append(h('span', { class: 'tag' }, 'EQUIPADO'));
        else if (this.owned(cat, id)) foot.append(h('span', { class: 'tag gray' }, 'SEU'));
        else foot.append(h('span', { class: 'price' }, icon('coin'), it.price ? it.price.toLocaleString('pt-BR') : 'PRÊMIO'));
      }
      renderAction();
    };
    SHOP[cat].items.forEach((it) => {
      const img = h('img', { class: 'thumb' });
      const lock = lockedOf(it);
      const c = h('div', { class: 'card', onclick: () => { sel = it.id; preview(); renderAll(); sfx.click(); } }, img, h('div', { class: 'nm' }, it.name), h('div', { class: 'foot' }),
        lock ? h('div', { class: 'lock' }, icon('lock'), h('div', { style: { padding: '0 6px', textAlign: 'center' } }, lock)) : null);
      if (cat === 'hat' || cat === 'mask') thumbAsync(cat, it.id, base, { key: lookKey }, img);
      else if (cat === 'boots') thumbAsync('boots', it.id, base, { color: it.color, key: it.color }, img);
      else if (cat === 'ball') thumbAsync('ball', it.id, base, {}, img);
      else thumbAsync('trail', it.id, base, { color: it.color, key: it.color }, img);
      cards.set(it.id, c); grid.append(c);
    });
    renderAll();
    const leave = () => { this.leaveShopPreview(); this.home(); };
    const el = h('div', { class: 'screen' },
      this.header('Loja', leave, coinEl),
      this.rotator(h('div', { class: 'grow', style: { minHeight: '12vh' } })),
      h('div', { class: 'panel col fitpanel', style: { flex: '0 1 62vh', padding: '10px', gap: '8px' } },
        tabs, h('div', { class: 'scroll grow', style: { padding: '2px', minHeight: '0' } }, grid), action));
    this.show(el, leave);
  }
  leaveShopPreview() { this.refreshLook(); this.w.ball.setSkin(this.save.equipped.ball); }

  // ================================================================ PERFIL
  profile() {
    const s = this.save, t = this.team();
    this.showcase('profile');
    this.refreshLook();
    const skills = h('div', { class: 'col', style: { gap: '10px' } });
    const renderSkills = () => {
      skills.innerHTML = '';
      skills.append(h('div', { class: 'row' }, h('div', { class: 'sect grow' }, 'HABILIDADES'), h('div', { class: s.skillPts ? 'tag' : 'tag gray' }, `${s.skillPts} ponto${s.skillPts === 1 ? '' : 's'}`)));
      for (const k of ['power', 'curve', 'precision']) {
        const v = s.skills[k], info = SKILL_INFO[k];
        const bar = h('div', { class: 'bar' }); for (let i = 0; i < MAX_SKILL; i++) bar.append(h('i', { class: i < v ? 'on' : '' }));
        const can = s.skillPts > 0 && v < MAX_SKILL;
        skills.append(h('div', { class: 'col', style: { gap: '3px' } },
          h('div', { class: 'skill' }, h('div', { class: 'h1', style: { width: '84px', fontSize: '17px' } }, info.name), bar, h('button', { class: 'btn small', style: { padding: '6px 9px' }, disabled: !can, onclick: () => { if (!can) return; s.skills[k]++; s.skillPts--; this.persist(); sfx.levelUp(); renderSkills(); } }, icon('plus', 'mid'))),
          h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 700 } }, info.desc)));
      }
    };
    renderSkills();
    const st = s.stats, acc = st.shots ? Math.round((st.goals / st.shots) * 100) : 0;
    const statBox = (k, v) => h('div', { class: 'col center statbox' }, h('div', { class: 'h1', style: { fontSize: '22px' } }, v), h('div', { class: 'muted', style: { fontSize: '11px', fontWeight: 800 } }, k));
    const trophies = h('div', { class: 'row', style: { justifyContent: 'space-around' } }, ...CUPS.map((c) => {
      const n = s.cups.trophies[c.id] || 0;
      return h('div', { class: 'col center', style: { gap: '2px', width: '72px' } }, h('div', { class: 'trophy-s' + (n ? '' : ' off') }, icon('trophy')), h('div', { style: { fontSize: '11px', fontWeight: 800, textAlign: 'center', lineHeight: 1.05 } }, c.name), h('b', { style: { color: n ? 'var(--gold)' : 'var(--muted)' } }, `${n}x`));
    }));
    const frac = s.xp / xpToNext(s.level);
    const el = h('div', { class: 'screen' },
      this.header('Perfil', () => this.home(), coinPill(s.coins)),
      this.rotator(h('div', { class: 'grow', style: { minHeight: '12vh' } })),
      h('div', { class: 'panel col fitpanel', style: { flex: '0 1 auto', maxHeight: '66vh', padding: '12px', gap: '10px' } },
        h('div', { class: 'row' }, levelBadge(s.level, frac), h('div', { class: 'col grow', style: { gap: '2px' } }, h('div', { class: 'h1 title-m' }, `${s.name}  #${s.number}`), h('div', { class: 'row', style: { gap: '6px' } }, h('img', { src: t.crestURL, style: { width: '22px', height: '22px' } }), h('span', { class: 'muted', style: { fontWeight: 800 } }, t.name)))),
        h('div', { class: 'row' }, h('button', { class: 'btn sec small grow', onclick: () => { sfx.click(); this.teamSelect(false); } }, icon('shirt', 'mid'), 'TROCAR TIME')),
        h('div', { class: 'scroll', style: { flex: '1', minHeight: '0' } },
          skills,
          h('div', { class: 'sect', style: { marginTop: '14px' } }, 'CONQUISTAS'), trophies,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '10px' } },
            statBox('GOLS', st.goals), statBox('CHUTES', st.shots), statBox('APROVEITAMENTO', `${acc}%`), statBox('MELHOR SEQUÊNCIA', st.bestStreak), statBox('PARTIDAS', st.matches), statBox('ESTRELAS', `${this.totalStars()}/${MAX_STARS}`)))),
    );
    this.show(el, () => this.home());
  }
}
