// =============================================================================
// editor/app.js — Estado global do editor: projeto aberto, cena atual, aba,
// desfazer/refazer, salvamento automático e a "casca" (barra superior + abas).
// =============================================================================
import { h, icon, iconBtn, clear, toast, promptDlg, closeTop, topLayer } from './ui.js';
import { storage } from './native.js';
import { normalizeProject, sceneById } from '../core/project.js';
import { sceneThumb } from './images.js';
import { debounce } from '../core/util.js';
import { autoVersion } from './versions.js';
import { showGuide, maybeShowGuide } from './guide.js';
import { setArtStyle } from '../assets/pix.js';
import { renderBackground, BG_VERSION } from '../assets/backgrounds.js';
import { setSmoothText } from '../runtime/pixelfont.js';

/** Atualiza fundos prontos de versões antigas (agora emendam sem costura). */
function refreshArt(p) {
  for (const im of Object.values(p.images)) {
    if (!im.bgKey || (im.bgv || 1) >= BG_VERSION) continue;
    const r = renderBackground(im.bgKey);
    if (!r) continue;
    im.anims = r.anims; im.w = r.w; im.h = r.h; im.bgv = BG_VERSION;
  }
}

const TABS = [
  { id: 'scene', label: 'Cena', icon: 'scene' },
  { id: 'objects', label: 'Objetos', icon: 'cube' },
  { id: 'events', label: 'Eventos', icon: 'events' },
  { id: 'sounds', label: 'Sons', icon: 'sound' },
  { id: 'game', label: 'Jogo', icon: 'gamepad' },
];

const panels = {}; // id -> { mount(el), render(), show?(), hide?() }
export function registerPanel(id, panel) { panels[id] = panel; }

let homeScreen = null;
export function registerHome(fn) { homeScreen = fn; }

let previewFn = null;
export function registerPreview(fn) { previewFn = fn; }

const MAX_UNDO = 60;

export const app = {
  project: null,
  sceneId: null,
  tab: 'scene',
  undoStack: [],
  redoStack: [],
  lastSnap: null,
  sel: null, // seleção do editor de cena (ids de instâncias)
  objSel: null, // objeto selecionado para pintar na cena
  root: null,
  els: {},

  get scene() { return this.project ? sceneById(this.project, this.sceneId) || this.project.scenes[0] : null; },

  // ------------------------------------------------------------ abrir/fechar
  open(project) {
    this.project = normalizeProject(project);
    setArtStyle(this.project.settings.artStyle);
    setSmoothText(this.project.settings.artStyle === 'smooth' || this.project?.settings?.artStyle === 'desenho');
    refreshArt(this.project);
    this.sceneId = this.project.settings.startScene || this.project.scenes[0].id;
    this.undoStack = []; this.redoStack = [];
    this.lastSnap = this.snap();
    autoVersion(this.project);
    this.sel = null; this.objSel = null;
    this.tab = 'scene';
    this.buildShell();
    this.showTab('scene');
    maybeShowGuide();
  },
  async close() {
    await this.saveNow();
    this.project = null;
    for (const p of Object.values(panels)) p.hide && p.hide();
    if (homeScreen) homeScreen();
  },

  // ------------------------------------------------------------ desfazer
  /** Foto do projeto sem as imagens (que são grandes e mudam pouco). */
  snap() {
    const { images, ...rest } = this.project;
    return JSON.stringify(rest);
  },
  /** Registra uma alteração (para desfazer) e agenda o salvamento. */
  commit(opts = {}) {
    if (!this.project) return;
    const s = this.snap();
    if (s !== this.lastSnap) {
      this.undoStack.push({ snap: this.lastSnap, sceneId: this.sceneId, tab: this.tab });
      if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
      this.redoStack = [];
      this.lastSnap = s;
    }
    this.project.updatedAt = Date.now();
    this.saveSoon();
    this.updateUndoButtons();
    if (opts.render !== false) this.renderTab();
  },
  restore(snap) {
    const images = this.project.images;
    this.project = normalizeProject({ ...JSON.parse(snap), images });
    this.lastSnap = snap;
    if (!sceneById(this.project, this.sceneId)) this.sceneId = this.project.scenes[0].id;
    this.sel = null;
    this.saveSoon();
    this.updateUndoButtons();
    this.updateTitle();
    this.renderTab();
  },
  undo() {
    const u = this.undoStack.pop();
    if (!u) return;
    this.redoStack.push({ snap: this.lastSnap, sceneId: this.sceneId, tab: this.tab });
    this.sceneId = u.sceneId;
    this.restore(u.snap);
    toast('Desfeito');
  },
  redo() {
    const r = this.redoStack.pop();
    if (!r) return;
    this.undoStack.push({ snap: this.lastSnap, sceneId: this.sceneId, tab: this.tab });
    this.sceneId = r.sceneId;
    this.restore(r.snap);
    toast('Refeito');
  },

  // ------------------------------------------------------------ salvar
  saveSoon: debounce(function () { app.saveNow(); }, 900),
  async saveNow() {
    if (!this.project) return;
    try {
      const sc = sceneById(this.project, this.project.settings.startScene) || this.project.scenes[0];
      const thumb = sceneThumb(this.project, sc);
      await storage.save(this.project, thumb);
      if (this.els.saved) { this.els.saved.classList.add('show'); setTimeout(() => this.els.saved && this.els.saved.classList.remove('show'), 900); }
    } catch (e) {
      console.error(e);
      toast('Não foi possível salvar: ' + (e.message || e), 'err');
    }
  },

  // ------------------------------------------------------------ casca
  buildShell() {
    const root = clear(this.root);
    const title = h('button.top-title', { type: 'button', title: 'Renomear jogo' }, h('span.tt-name'), h('span.tt-scene'));
    title.addEventListener('click', async () => {
      const n = await promptDlg('Nome do jogo', this.project.name);
      if (n && n.trim()) { this.project.name = n.trim().slice(0, 40); this.commit({ render: false }); this.updateTitle(); }
    });
    const undo = iconBtn('undo', () => this.undo(), 'Desfazer');
    const redo = iconBtn('redo', () => this.redo(), 'Refazer');
    const play = h('button.play-btn', { type: 'button', title: 'Testar o jogo' }, icon('play', 20), h('span', 'Testar'));
    play.addEventListener('click', () => this.play());
    const saved = h('span.saved', icon('check', 14), 'Salvo');
    const top = h('header.top',
      iconBtn('home', () => this.close(), 'Meus jogos'),
      title, saved,
      h('div.top-sp'),
      iconBtn('info', () => showGuide(), 'Como fazer seu jogo', 'top-guide'),
      undo, redo, play);
    const tabs = h('nav.tabs');
    for (const t of TABS) {
      const b = h('button.tab', { type: 'button', dataset: { tab: t.id } }, icon(t.icon, 22), h('span', t.label));
      b.addEventListener('click', () => this.showTab(t.id));
      tabs.appendChild(b);
    }
    const main = h('main.main');
    for (const t of TABS) {
      const el = h('section.panel', { dataset: { panel: t.id } });
      main.appendChild(el);
      if (panels[t.id]) { panels[t.id].el = el; panels[t.id].mounted = false; }
    }
    root.append(h('div.shell', top, h('div.body', tabs, main)));
    this.els = { top, title, undo, redo, tabs, main, saved };
    this.updateTitle();
    this.updateUndoButtons();
  },
  updateTitle() {
    if (!this.els.title) return;
    this.els.title.querySelector('.tt-name').textContent = this.project.name;
    const sc = this.scene;
    this.els.title.querySelector('.tt-scene').textContent = sc ? sc.name : '';
  },
  updateUndoButtons() {
    if (!this.els.undo) return;
    this.els.undo.disabled = !this.undoStack.length;
    this.els.redo.disabled = !this.redoStack.length;
  },
  showTab(id) {
    const prev = panels[this.tab];
    if (prev && prev !== panels[id] && prev.hide) prev.hide();
    this.tab = id;
    for (const b of this.els.tabs.children) b.classList.toggle('on', b.dataset.tab === id);
    for (const el of this.els.main.children) el.classList.toggle('on', el.dataset.panel === id);
    const p = panels[id];
    if (!p) return;
    if (!p.mounted) { p.mount(p.el); p.mounted = true; }
    p.render();
    p.show && p.show();
  },
  renderTab() {
    this.updateTitle();
    const p = panels[this.tab];
    if (p && p.mounted) p.render();
  },
  /** Marca outras abas para redesenhar quando forem abertas. */
  setScene(id) {
    this.sceneId = id;
    this.sel = null;
    this.updateTitle();
    this.renderTab();
  },
  play(sceneId) {
    if (previewFn) previewFn(this.project, sceneId || null);
  },
};

// ---------------------------------------------------------------- atalhos
document.addEventListener('keydown', (e) => {
  if (!app.project) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) app.redo(); else app.undo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); app.redo(); }
  else if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) { e.preventDefault(); app.play(); }
});

/** Botão voltar do Android: fecha janelas, sai da prévia, volta para a lista. */
export function handleBack() {
  if (topLayer()) { closeTop(); return true; }
  if (window.__previewBack && window.__previewBack()) return true;
  if (app.project) {
    const p = panels[app.tab];
    if (p && p.back && p.back()) return true;
    app.close();
    return true;
  }
  return false;
}
export { TABS };
