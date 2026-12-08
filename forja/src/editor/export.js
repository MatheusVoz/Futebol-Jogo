// =============================================================================
// editor/export.js — Monta os arquivos do jogo exportado: game-data.js (o
// projeto limpo), HTML de arquivo único e a página do player.
// =============================================================================
import { PLAYER_JS } from '../gen/player_bundle.js';
import { clone } from '../core/util.js';
import { addAnimVideos } from '../core/project.js';

/** Cópia do projeto só com o que o jogo precisa (sem imagens não usadas). */
export function gameData(project) {
  // as imagens não são copiadas (vídeos podem ter dezenas de MB): só as usadas entram
  const { images, ...rest } = project;
  const p = clone(rest);
  const used = new Set();
  for (const o of Object.values(p.objects)) if (o.image) used.add(o.image);
  for (const s of p.scenes) if (s.background?.image) used.add(s.background.image);
  addAnimVideos(images, used);
  p.images = {};
  for (const id of used) if (images[id]) p.images[id] = images[id];
  // sons não usados ficam (são pequenos), exceto arquivos importados sem uso
  const ref = JSON.stringify([p.scenes.map((s) => s.events), p.globalEvents, Object.values(p.objects).map((o) => o.behaviors)]);
  for (const s of Object.values(p.sounds)) if (s.data && !ref.includes(s.id)) delete p.sounds[s.id];
  delete p.settings.iconImage;
  return p;
}

const esc = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

export function gameDataJs(project) {
  return 'window.FORJA_GAME=' + esc(JSON.stringify(gameData(project))) + ';\n';
}

/**
 * Para o APK: os vídeos viram arquivos de verdade dentro do APK (media/<id>.mp4),
 * em vez de texto gigante no game-data.js. O app lê cada vídeo direto do projeto salvo.
 * Devolve { js, media: [{ name, part }] }.
 */
export function apkGameData(project) {
  const p = gameData(project);
  const media = [];
  for (const [id, im] of Object.entries(p.images)) {
    if (!im.video || !im.video.startsWith('data:')) continue;
    const mime = im.video.slice(5, im.video.indexOf(';'));
    const ext = mime.includes('webm') ? 'webm' : mime.includes('quicktime') ? 'mov' : 'mp4';
    const name = 'media/' + id + '.' + ext;
    p.images[id] = { ...im, video: name };
    media.push({ name, part: project.id + '__' + id });
  }
  return { js: 'window.FORJA_GAME=' + esc(JSON.stringify(p)) + ';\n', media };
}

const STYLE = 'html,body{margin:0;height:100%;background:#000;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}canvas{position:fixed;left:0;top:0;width:100vw;height:100vh;display:block;outline:none}#loading{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:600 16px system-ui,sans-serif;background:#0d0b14}';

export function playerHtml(title, inline = null) {
  const head = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><meta name="theme-color" content="#000000"><title>${String(title).replace(/[<&>]/g, '')}</title><style>${STYLE}</style></head><body><canvas id="game" tabindex="0"></canvas><div id="loading">Carregando...</div>`;
  if (inline) return head + `<script>${inline.data}</script><script>${esc(inline.player)}</script></body></html>`;
  return head + '<script src="game-data.js"></script><script src="player.js"></script></body></html>';
}

/** Jogo inteiro em um único arquivo .html (abre em qualquer navegador). */
export function exportHtml(project) {
  return playerHtml(project.name, { data: gameDataJs(project), player: PLAYER_JS });
}

// palavras reservadas do Java não podem ser parte do ID do aplicativo
const RESERVED = new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null'.split(' '));
export function validPackage(id) {
  return typeof id === 'string' && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,7}$/.test(id) && id.length <= 100 && !id.split('.').some((p) => RESERVED.has(p)) && id !== 'com.forja.app' && id !== 'com.forja.player';
}
