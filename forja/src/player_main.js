// =============================================================================
// player_main.js — Entrada do jogo exportado (APK do jogo e HTML).
// O projeto vem em window.FORJA_GAME (arquivo game-data.js).
// =============================================================================
import { Runtime } from './runtime/runtime.js';
import { normalizeProject } from './core/project.js';
import { audio } from './runtime/audio.js';

async function boot() {
  const project = normalizeProject(window.FORJA_GAME);
  document.title = project.name;
  const canvas = document.getElementById('game');
  const native = window.ForjaPlayer;
  const rt = new Runtime(canvas, project, {
    onExit: () => { if (native && native.exit) native.exit(); },
    vibrate: (ms) => { if (native && native.vibrate) native.vibrate(Math.round(ms)); else if (navigator.vibrate) try { navigator.vibrate(ms); } catch (_) { /* */ } },
  });
  await rt.init();
  rt.start();
  window.__forja = rt;
  const loading = document.getElementById('loading');
  if (loading) loading.remove();
  window.addEventListener('resize', () => rt.resize());
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else audio.resume(); });
  // botão voltar do Android: o jogo decide
  window.__forjaBack = () => 'exit';
}
boot().catch((e) => {
  document.body.innerHTML = '<pre style="color:#fff;padding:16px;white-space:pre-wrap">Erro ao iniciar o jogo:\n' + (e && e.stack || e) + '</pre>';
});
