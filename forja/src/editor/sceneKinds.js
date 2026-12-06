// =============================================================================
// editor/sceneKinds.js — Criar cena: fase normal, menu (tela de começo) ou
// cutscene (história com falas). Menu e cutscene já vêm montados e funcionando.
// =============================================================================
import { choose, promptDlg, toast, confirmDlg } from './ui.js';
import { app } from './app.js';
import { newScene, newInstance, newEvent, newCond, newAct } from '../core/project.js';
import { addFromLibrary, ensureSound, findPlayer } from '../assets/library.js';
import { uid, clone, uniqueName } from '../core/util.js';

export const SCENE_KINDS = [
  { value: 'normal', label: 'Fase (cena normal)', icon: 'scene', desc: 'Onde o jogo acontece. Os controles da tela vêm junto.' },
  { value: 'menu', label: 'Menu (tela de começo)', icon: 'home', desc: 'Nome do jogo e botão JOGAR, já funcionando.' },
  { value: 'cutscene', label: 'Cutscene (história)', icon: 'dialog', desc: 'Personagens falam e depois o jogo continua sozinho.' },
];

const hudOf = (sc) => sc.layers.find((l) => l.hud)?.id || sc.layers[sc.layers.length - 1].id;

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

  if (kind === 'normal') {
    // copia os controles da tela (analógico/botões/textos da interface) da cena atual
    const hudL = cur.layers.find((l) => l.hud);
    if (hudL) for (const i of cur.instances) if (i.layer === hudL.id) { const c = clone(i); c.id = uid('in'); c.layer = hudOf(ns); ns.instances.push(c); }
    p.scenes.push(ns);
    toast('Fase criada. Os controles da tela foram copiados.');
  } else if (kind === 'menu') {
    ns.width = W; ns.height = H;
    const title = addFromLibrary(p, 'titulo', {}, { reuse: true });
    const ti = newInstance(title, W / 2, H * 0.3, hudOf(ns)); ti.text = String(p.name || 'MEU JOGO').toUpperCase(); ns.instances.push(ti);
    const bt = addFromLibrary(p, 'botaoTexto', {}, { reuse: true });
    const bi = newInstance(bt, W / 2, H * 0.75, hudOf(ns)); ns.instances.push(bi);
    ns.events = [
      newEvent([newCond('obj.tapped', bt.id, {})], [
        newAct('snd.play', null, { sound: ensureSound(p, 'clique'), vol: 100 }),
        newAct('sys.goto', null, { scene: cur.id, trans: 'fade', dur: 0.45 }),
      ]),
    ];
    p.scenes.splice(p.scenes.indexOf(cur), 0, ns);
    if (await confirmDlg('Usar este menu como a primeira tela do jogo?', { ok: 'Sim', title: 'Tela de começo' })) p.settings.startScene = ns.id;
    toast('Menu criado: o botão JOGAR leva para "' + cur.name + '".');
  } else {
    ns.width = W; ns.height = H;
    ns.bgColor = '#14121f'; ns.background = { image: cur.background?.image || null, mode: 'cover', parallax: 0 };
    const pl = findPlayer(p);
    const port = pl && pl.kind === 'sprite' ? pl.id : '';
    const say = (text, tag = '') => newAct('sys.dialog', null, { text, name: pl ? pl.name : '', portrait: port, pos: 'bottom', speed: 40, tag });
    ns.events = [
      newEvent([newCond('sys.start', null, {})], [
        newAct('sys.wait', null, { s: 1 }),
        say('Era uma vez... (toque em mim e troque pelo começo da sua história)'),
        say('Agora vamos para a aventura!', 'fim'),
      ]),
      newEvent([newCond('sys.dialogClosed', null, { tag: 'fim' })], [newAct('sys.goto', null, { scene: cur.id, trans: 'iris', dur: 0.6 })]),
    ];
    p.scenes.splice(p.scenes.indexOf(cur), 0, ns);
    toast('Cutscene criada: troque as falas na aba Eventos. No fim ela vai para "' + cur.name + '".');
  }
  app.commit({ render: false });
  app.setScene(ns.id);
  return ns;
}
