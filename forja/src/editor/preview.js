// =============================================================================
// editor/preview.js — Testar o jogo dentro do editor (tela cheia).
// =============================================================================
import { h, icon, choose } from './ui.js';
import { Runtime } from '../runtime/runtime.js';
import { audio } from '../runtime/audio.js';
import { clone } from '../core/util.js';
import { vibrate, setOrientation } from './native.js';

let current = null;

export function openPreview(project, sceneId = null) {
  if (current) current.close();
  const canvas = h('canvas.pv-canvas');
  const err = h('div.pv-err');
  const bar = h('div.pv-bar');
  const ov = h('div.preview', canvas, bar, err);
  document.body.appendChild(ov);
  document.body.classList.add('previewing');
  setOrientation(project.settings.orientation);

  let rt = null;
  let errTimer = 0;
  // sem copiar as imagens: vídeos grandes travariam a cópia (o jogo só lê as imagens)
  const { images, ...rest } = project;
  const data = { ...clone(rest), images };

  async function run(sc) {
    if (rt) rt.stop();
    err.classList.remove('show');
    rt = new Runtime(canvas, data, { preview: true, startScene: sc, onExit: () => api.close(), vibrate });
    window.__forja = rt;
    {
      rt.debugBoxes = st.boxes;
      if (st.slow) rt.timeScale = 0.25;
      st.paused = false;
      if (el.b_pause) { el.b_pause.textContent = 'Pausar'; el.b_pause.classList.remove('on'); }
      if (el.varInputs) { el.varInputs = {}; el.vars.innerHTML = ''; el.vars.dataset.empty = ''; }
    }
    try {
      await rt.init();
      rt.start();
    } catch (e) {
      showErr(String(e && e.message || e));
    }
    clearInterval(errTimer);
    errTimer = setInterval(() => { if (rt && rt.errors.length) { showErr(rt.errors[0]); rt.errors.length = 0; } }, 500);
  }
  function showErr(m) {
    err.textContent = 'Erro: ' + String(m).split('\n')[0];
    err.classList.add('show');
  }

  const menuBtn = h('button.pv-b', { type: 'button', title: 'Pausar / voltar ao editor' }, icon('pause', 18));
  menuBtn.addEventListener('click', async () => {
    if (!rt) return;
    rt.pause(true);
    const v = await choose('Jogo pausado', [
      { value: 'resume', label: 'Continuar', icon: 'play' },
      { value: 'restart', label: 'Reiniciar cena', icon: 'restart' },
      { value: 'scene', label: 'Testar outra cena', icon: 'map' },
      { value: 'close', label: 'Voltar ao editor', icon: 'back' },
    ]);
    if (v === 'restart') run(rt.scene.id);
    else if (v === 'scene') {
      const id = await choose('Testar a partir da cena', data.scenes.map((s) => ({ value: s.id, label: s.name, icon: 'scene', desc: s.id === data.settings.startScene ? 'Cena inicial' : '' })));
      if (id) run(id); else resume();
    } else if (v === 'close') api.close();
    else resume();
  });
  const restartBtn = h('button.pv-b', { type: 'button', title: 'Reiniciar cena' }, icon('restart', 18));
  restartBtn.addEventListener('click', () => { if (rt) run(rt.scene.id); });
  const dbgBtn = h('button.pv-b', { type: 'button', title: 'Depurador' }, icon('code', 18));
  dbgBtn.addEventListener('click', () => toggleDebug());
  bar.append(menuBtn, restartBtn, dbgBtn);

  // ---------------------------------------------------------------- depurador
  function resume() {
    st.paused = false;
    if (el.b_pause) { el.b_pause.textContent = 'Pausar'; el.b_pause.classList.remove('on'); }
    rt.pause(false);
  }
  const panel = h('div.dbg-panel');
  ov.appendChild(panel);
  let dbgTimer = 0, fpsAvg = 60, lastT = performance.now(), lastFrame = 0;
  const st = { paused: false, boxes: false, slow: false };
  function toggleDebug(force) {
    const on = force ?? !panel.classList.contains('show');
    panel.classList.toggle('show', on);
    dbgBtn.classList.toggle('on', on);
    bar.classList.toggle('dbg', on);
    clearInterval(dbgTimer);
    if (on) { buildPanel(); dbgTimer = setInterval(refresh, 250); }
  }
  const el = {};
  function dbgButton(label, key, fn) {
    const b = h('button', { type: 'button' }, label);
    b.addEventListener('click', () => { fn(b); });
    if (key) el['b_' + key] = b;
    return b;
  }
  function buildPanel() {
    panel.innerHTML = '';
    el.fps = h('b'); el.objs = h('b'); el.scene = h('b'); el.time = h('b');
    el.vars = h('div'); el.types = h('div');
    panel.append(
      h('div.dbg-sec', h('div.dbg-h', 'Desempenho'),
        h('div.dbg-row', h('span', 'FPS'), el.fps),
        h('div.dbg-row', h('span', 'Objetos'), el.objs),
        h('div.dbg-row', h('span', 'Cena'), el.scene),
        h('div.dbg-row', h('span', 'Tempo'), el.time)),
      h('div.dbg-sec', h('div.dbg-h', 'Controle'),
        h('div.dbg-btns',
          dbgButton(st.paused ? 'Continuar' : 'Pausar', 'pause', (b) => {
            if (!rt) return;
            st.paused = !st.paused;
            rt.pause(st.paused);
            b.textContent = st.paused ? 'Continuar' : 'Pausar';
            b.classList.toggle('on', st.paused);
          }),
          dbgButton('+1 quadro', 'step', () => {
            if (!rt) return;
            if (!st.paused) { st.paused = true; rt.pause(true); el.b_pause.textContent = 'Continuar'; el.b_pause.classList.add('on'); }
            rt.step(1 / 60);
            refresh();
          }),
          dbgButton('Colisão', 'boxes', (b) => { st.boxes = !st.boxes; if (rt) { rt.debugBoxes = st.boxes; if (st.paused) rt.draw(); } b.classList.toggle('on', st.boxes); }),
          dbgButton('Lento', 'slow', (b) => { st.slow = !st.slow; if (rt) rt.timeScale = st.slow ? 0.25 : 1; b.classList.toggle('on', st.slow); }))),
      h('div.dbg-sec', h('div.dbg-h', 'Variáveis globais'), el.vars),
      h('div.dbg-sec', h('div.dbg-h', 'Objetos por tipo'), el.types),
    );
    el.b_boxes.classList.toggle('on', st.boxes);
    el.b_slow.classList.toggle('on', st.slow);
    el.b_pause.classList.toggle('on', st.paused);
    el.varInputs = {};
    refresh();
  }
  function fmtVal(v) {
    if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
    if (typeof v === 'boolean') return v ? 'verdadeiro' : 'falso';
    return String(v ?? '');
  }
  function refresh() {
    if (!rt || !el.fps) return;
    const now = performance.now();
    const frames = rt.frame - lastFrame;
    const secs = (now - lastT) / 1000;
    if (secs > 0 && frames >= 0) fpsAvg = st.paused ? 0 : Math.round(fpsAvg * 0.5 + (frames / secs) * 0.5);
    lastT = now; lastFrame = rt.frame;
    el.fps.textContent = String(Math.max(0, fpsAvg));
    el.objs.textContent = String(rt.instances.filter((i) => !i.dead).length);
    el.scene.textContent = rt.scene ? rt.scene.name : '-';
    el.time.textContent = rt.time.toFixed(1) + ' s';
    if (st.slow && rt.timeScale === 1) rt.timeScale = 0.25;
    // variáveis
    const names = Object.keys(rt.vars);
    if (!names.length) { if (!el.vars.firstChild || el.vars.dataset.empty !== '1') { el.vars.innerHTML = ''; el.vars.dataset.empty = '1'; el.vars.append(h('div.dbg-row', h('span', 'nenhuma'))); } }
    else {
      if (el.vars.dataset.empty === '1') { el.vars.innerHTML = ''; el.vars.dataset.empty = ''; }
      for (const k of names) {
        let inp = el.varInputs[k];
        if (!inp) {
          inp = h('input', { type: 'text', spellcheck: 'false' });
          inp.addEventListener('change', () => {
            const raw = inp.value.trim();
            const v = raw === 'verdadeiro' ? true : raw === 'falso' ? false : raw !== '' && !isNaN(Number(raw.replace(',', '.'))) ? Number(raw.replace(',', '.')) : raw;
            rt.vars[k] = v;
            if (st.paused) rt.draw();
          });
          el.varInputs[k] = inp;
          el.vars.append(h('div.dbg-row', h('span', rt.varNames[k] || k), inp));
        }
        if (document.activeElement !== inp) inp.value = fmtVal(rt.vars[k]);
      }
    }
    // tipos
    const count = new Map();
    for (const i of rt.instances) if (!i.dead) count.set(i.obj.name, (count.get(i.obj.name) || 0) + 1);
    const rows = [...count].sort((a, b) => b[1] - a[1]).slice(0, 10);
    el.types.innerHTML = '';
    for (const [n, c] of rows) el.types.append(h('div.dbg-row', h('span', n), h('b', String(c))));
  }

  const onResize = () => rt && rt.resize();
  window.addEventListener('resize', onResize);
  const onVis = () => { if (document.hidden) audio.suspend(); else audio.resume(); };
  document.addEventListener('visibilitychange', onVis);

  const api = {
    close() {
      if (!current) return;
      current = null;
      clearInterval(errTimer);
      clearInterval(dbgTimer);
      if (rt) rt.stop();
      audio.stopAll();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      ov.remove();
      document.body.classList.remove('previewing');
      setOrientation('user');
      window.__forja = null;
    },
  };
  current = api;
  audio.unlock && audio.unlock();
  requestAnimationFrame(() => run(sceneId));
  return api;
}

window.__previewBack = () => { if (current) { current.close(); return true; } return false; };
