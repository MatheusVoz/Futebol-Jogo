// =============================================================================
// main.js — Entrada do editor Forja.
// =============================================================================
import './editor/scene.js';
import './editor/objects.js';
import './editor/events.js';
import './editor/soundsPanel.js';
import './editor/game.js';
import { app, registerHome, registerPreview, handleBack } from './editor/app.js';
import { showHome } from './editor/home.js';
import { openPreview } from './editor/preview.js';
import { audio } from './runtime/audio.js';

app.root = document.getElementById('app');
registerHome(showHome);
registerPreview(openPreview);

// botão voltar do Android: 'handled' fica no app, 'exit' fecha
window.__forjaBack = () => (handleBack() ? 'handled' : 'exit');
// salva ao sair do app
document.addEventListener('visibilitychange', () => { if (document.hidden) app.saveNow(); });
window.addEventListener('pagehide', () => app.saveNow());
window.__forjaSave = () => { app.saveNow(); return 'ok'; }; // chamado pelo Android ao pausar o app
// o áudio só pode começar depois de um toque
document.addEventListener('pointerdown', () => audio.unlock(), { once: true, capture: true });

showHome().catch((e) => {
  document.body.innerHTML = '<pre style="color:#fff;padding:16px;white-space:pre-wrap">Erro ao iniciar: ' + (e && e.stack || e) + '</pre>';
});
