// Ponto de entrada: estilos, mundo 3D, entrada por toque, aplicativo e atalhos de depuração.
import { injectStyles } from './ui/style.js';
import { prepareTeams } from './meta/crest.js';
import { World3D } from './game/world3d.js';
import { SwipeInput, SwipeOverlay } from './engine/input.js';
import { sfx } from './engine/audio.js';
import { loadSave } from './meta/save.js';
import { LEVELS, makeJogada } from './meta/levels.js';
import { App } from './app.js';

function showError(msg) {
  const ui = document.getElementById('ui');
  if (!ui) return;
  let el = document.getElementById('err');
  if (!el) {
    el = document.createElement('div'); el.id = 'err';
    Object.assign(el.style, { position: 'fixed', left: '8px', right: '8px', bottom: '8px', zIndex: 99, background: 'rgba(120,0,0,.85)', color: '#fff', font: '12px monospace', padding: '6px 8px', borderRadius: '8px', pointerEvents: 'auto', whiteSpace: 'pre-wrap', maxHeight: '30vh', overflow: 'auto' });
    el.onclick = () => el.remove();
    document.body.append(el);
  }
  el.textContent = 'Erro: ' + msg;
}
window.addEventListener('error', (e) => showError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason && (e.reason.stack || e.reason))));

function boot() {
  injectStyles();
  prepareTeams();
  const save = loadSave();
  const q = new URLSearchParams(location.search);
  const quality = q.get('q') || save.settings.quality;
  const canvas = document.getElementById('gl');
  const world = new World3D(canvas, { quality });
  const input = new SwipeInput(canvas);
  const overlay = new SwipeOverlay();
  world.updaters.add((dt) => overlay.update(dt));
  const app = new App({ world, input, overlay });
  // aparelho lento mesmo no mínimo: na próxima abertura já começa no gráfico Baixo
  world.onSlow = () => { const st = app.save.settings; if (st.quality !== 'baixa' && !q.get('q')) { st.quality = 'baixa'; app.persist(); } };
  window.__CC = {
    app, world,
    androidBack: () => app.back(),
    ballScreen: () => (app.match ? app.match.ballScreen() : null),
    state: () => (app.match ? app.match.state : 'menu'),
  };
  window.__CC.onAppPause = () => { if (app.match) app.pause(); if (sfx.ctx) sfx.ctx.suspend(); };
  // recorte da tela (entalhe/câmera) informado pelo app Android
  const applySafe = () => { const s = window.__SAFE; if (!s) return; const st = document.documentElement.style; st.setProperty('--st', `max(env(safe-area-inset-top, 0px), ${s.t}px)`); st.setProperty('--sb', `max(env(safe-area-inset-bottom, 0px), ${s.b}px)`); };
  window.addEventListener('safearea', applySafe); applySafe();
  // tablets: interface proporcionalmente maior (o layout é pensado para ~430 px de largura)
  const applyZoom = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const z = Math.max(1, Math.min(1.8, Math.min(w / 430, h / 860)));
    const ui = document.getElementById('ui'); if (ui) ui.style.zoom = z.toFixed(3);
    window.__uiZoom = z;
  };
  window.addEventListener('resize', applyZoom); applyZoom();
  // o primeiro toque destrava o áudio (regra dos navegadores)
  window.addEventListener('pointerdown', () => sfx.ensure(), { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.match) app.pause(); });

  const dbg = q.get('debug');
  if (dbg) {
    if (!app.save.team) { app.save.team = q.get('team') || 'aguias'; }
    if (q.get('level')) { app.save.level = +q.get('level'); app.save.coins = 9999; }
    const T = { kind: 'falta', x: -7, z: 23, wall: 4, jump: 0.3, keeper: 0.45 };
    const go = {
      falta: () => app.startMatch({ opp: app.oppFor(3), attempts: [T, { ...T, x: 9, z: 22 }, { ...T, x: 0, z: 27 }], title: 'Teste', onEnd: () => app.home() }),
      penalti: () => app.startMatch({ opp: app.oppFor(3), attempts: [{ kind: 'penalti', keeper: 0.5 }], onEnd: () => app.home() }),
      jogada: () => app.startMatch({ opp: app.oppFor(3), attempts: [{ kind: 'jogada', x: 3, z: 32, defenders: [[2, 22], [-5, 20]], defSkill: 0.4, keeper: 0.5, time: 16 }], onEnd: () => app.home() }),
      escanteio: () => app.startMatch({ opp: app.oppFor(3), attempts: [makeJogada('escanteio', Math.random, { nDef: 2, side: 1 }), makeJogada('escanteio', Math.random, { nDef: 2, side: -1 })], onEnd: () => app.home() }),
      lateral: () => app.startMatch({ opp: app.oppFor(3), attempts: [makeJogada('lateral', Math.random, { nDef: 2, side: 1 })], onEnd: () => app.home() }),
      ponta: () => app.startMatch({ opp: app.oppFor(3), attempts: [makeJogada('ponta', Math.random, { nDef: 2, side: -1 })], onEnd: () => app.home() }),
      fase: () => app.startCareer(LEVELS[(+q.get('n') || 1) - 1]),
      home: () => app.home(), title: () => app.title(), team: () => app.teamSelect(true), visual: () => app.appearance(true),
      career: () => app.career(), cups: () => app.cups(), training: () => app.training(), profile: () => app.profile(),
      shop: () => app.shop(q.get('cat') || 'hat'), settings: () => { app.home(); app.settings(); },
    }[dbg];
    (go || (() => app.title()))();
  } else app.title();

  world.start();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const b = document.getElementById('boot');
    if (b) { b.style.pointerEvents = 'none'; b.style.opacity = '0'; setTimeout(() => b.remove(), 450); }
    window.__ready = true;
  }));
}
// deixa o navegador pintar a tela de carregamento antes do trabalho pesado
requestAnimationFrame(() => setTimeout(boot, 30));
