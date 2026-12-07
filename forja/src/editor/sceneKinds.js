// =============================================================================
// editor/sceneKinds.js — Criar cena: fase normal, menu (tela de começo) ou
// cutscene (história). Todas começam vazias.
// =============================================================================
import { choose, promptDlg, toast, confirmDlg } from './ui.js';
import { app } from './app.js';
import { newScene } from '../core/project.js';
import { clone, uniqueName } from '../core/util.js';

export const SCENE_KINDS = [
  { value: 'normal', label: 'Fase (cena normal)', icon: 'scene', desc: 'Onde o jogo acontece.' },
  { value: 'menu', label: 'Menu ou carregamento', icon: 'home', desc: 'Tela de começo, do tamanho da tela. Pode ser a primeira do jogo.' },
  { value: 'cutscene', label: 'Cutscene (história)', icon: 'dialog', desc: 'Tela para contar a história, do tamanho da tela.' },
];

/** Fluxo completo: escolher o tipo, o nome, e criar. */
export async function newSceneFlow() {
  const p = app.project;
  const cur = app.scene;
  const kind = await choose('Que tipo de cena?', SCENE_KINDS);
  if (!kind) return null;
  const def = kind === 'menu' ? 'Menu' : kind === 'cutscene' ? 'História' : 'Fase ' + (p.scenes.length + 1);
  const n = await promptDlg('Nome da cena', uniqueName(def, p.scenes.map((s) => s.name)));
  if (!n || !n.trim()) return null;
  const ns = newScene(p, n.trim().slice(0, 30));
  ns.bgColor = cur.bgColor; ns.background = clone(cur.background); ns.gridSize = cur.gridSize;
  const W = p.settings.width, H = p.settings.height;

  // a cena começa vazia: a pessoa coloca só o que quiser
  if (kind === 'normal') {
    p.scenes.push(ns);
    toast('Fase criada.');
  } else if (kind === 'menu') {
    ns.width = W; ns.height = H;
    p.scenes.splice(p.scenes.indexOf(cur), 0, ns);
    if (await confirmDlg('Usar esta tela como a primeira do jogo?', { ok: 'Sim', title: 'Tela de começo' })) p.settings.startScene = ns.id;
    toast('Tela criada. Coloque nela o que quiser.');
  } else {
    ns.width = W; ns.height = H;
    p.scenes.splice(p.scenes.indexOf(cur), 0, ns);
    toast('Cena criada. Coloque nela o que quiser.');
  }
  app.commit({ render: false });
  app.setScene(ns.id);
  return ns;
}
