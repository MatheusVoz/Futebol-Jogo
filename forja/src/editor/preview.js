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
  const data = clone(project);

  async function run(sc) {
    if (rt) rt.stop();
    err.classList.remove('show');
    rt = new Runtime(canvas, data, { preview: true, startScene: sc, onExit: () => api.close(), vibrate });
    window.__forja = rt;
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
      if (id) run(id); else rt.pause(false);
    } else if (v === 'close') api.close();
    else rt.pause(false);
  });
  bar.append(menuBtn);

  const onResize = () => rt && rt.resize();
  window.addEventListener('resize', onResize);
  const onVis = () => { if (document.hidden) audio.suspend(); else audio.resume(); };
  document.addEventListener('visibilitychange', onVis);

  const api = {
    close() {
      if (!current) return;
      current = null;
      clearInterval(errTimer);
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
