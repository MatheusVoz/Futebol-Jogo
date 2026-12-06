// =============================================================================
// editor/home.js — Tela inicial: projetos, modelos, importar.
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, textInput, segmented, pickFile, readAsText } from './ui.js';
import { app } from './app.js';
import { storage, saveTextFile, appVersion } from './native.js';
import { TEMPLATES, createFromTemplate } from '../assets/templates.js';
import { RESOLUTIONS, normalizeProject, sceneById } from '../core/project.js';
import { sceneThumb, onImagesLoaded } from './images.js';
import { uid, clone } from '../core/util.js';
import { deleteAllVersions } from './versions.js';
import { setArtStyle, artStyle } from '../assets/pix.js';
import { renderSprite, SPRITES } from '../assets/art.js';
import { drawPixelText, measurePixelText } from '../runtime/pixelfont.js';

const thumbs = new Map(); // template id -> dataURL
const tplProjects = new Map();

function tplThumb(t, img) {
  if (thumbs.has(t.id)) { img.src = thumbs.get(t.id); return; }
  let p = tplProjects.get(t.id);
  if (!p) { p = createFromTemplate(t.id); tplProjects.set(t.id, p); }
  const sc = sceneById(p, p.settings.startScene) || p.scenes[0];
  const port = p.settings.orientation === 'portrait';
  const render = () => {
    const d = sceneThumb(p, sc, port ? 135 : 240, port ? 240 : 135);
    if (d) img.src = d;
    return d;
  };
  render();
  // imagens carregam em segundo plano: redesenha quando chegarem
  let n = 0;
  const off = onImagesLoaded(() => { const d = render(); if (++n > 6 && d) { thumbs.set(t.id, d); off(); } });
  setTimeout(() => { const d = render(); if (d) thumbs.set(t.id, d); off(); }, 1500);
}

/** Logotipo em pixel art, desenhado com a mesma fonte dos jogos. */
function pixelLogo() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const css = 3; // escala em px CSS
  const k = Math.round(css * dpr);
  const m = measurePixelText('FORJA', 1);
  const c = h('canvas.logo-px', { width: (m.w + 2) * k, height: 9 * k });
  c.style.width = ((m.w + 2) * css) + 'px';
  c.style.height = (9 * css) + 'px';
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  drawPixelText(g, 'FORJA', 0, 0, { scale: k, color: '#e8823a', shadow: '#7a3c12' });
  return c;
}

const TAGS = { plataforma: 'Plataforma 2D', nave: 'Tiro vertical', aventura: 'Visão de cima', futebol: 'Esporte', corredor: 'Corrida infinita', blocos: 'Arcade', vazio: 'Em branco' };

/** "agora", "há 5 min", "há 3 h", "ontem", "12 mar" */
export function relTime(ts) {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return 'agora';
  if (d < 3600) return 'há ' + Math.floor(d / 60) + ' min';
  if (d < 86400) return 'há ' + Math.floor(d / 3600) + ' h';
  if (d < 172800) return 'ontem';
  const dt = new Date(ts);
  const mes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][dt.getMonth()];
  return dt.getDate() + ' ' + mes + (dt.getFullYear() !== new Date().getFullYear() ? ' ' + dt.getFullYear() : '');
}

export async function showHome() {
  const root = clear(app.root);
  const grid = h('div.proj-grid');
  const top = h('header.home-top', pixelLogo(), h('span.ver', 'v' + appVersion().replace(/^web$/, '1.0')), h('div.top-sp'),
    iconBtn('upload', importProject, 'Importar projeto (.forja)'),
    iconBtn('more', homeMenu, 'Mais'));

  const tplRow = h('div.tpl-row');
  for (const t of TEMPLATES) {
    if (t.id === 'vazio') continue;
    const img = h('img.tpl-img', { alt: '' });
    const card = h('button.tpl', { type: 'button', class: t.orientation === 'portrait' ? 'port' : '' },
      h('div.tpl-thumb', img),
      h('div.tpl-tx', h('b', t.name), h('small', TAGS[t.id] || '')));
    card.addEventListener('click', () => newProjectDialog(t.id));
    tplRow.appendChild(card);
    setTimeout(() => tplThumb(t, img), 30);
  }

  const metas = await storage.list();
  const newTile = h('button.proj.proj-new', { type: 'button' },
    h('div.proj-thumb', icon('plus', 26), 'Novo projeto'),
    h('div.proj-row', h('div.proj-tx', h('b', ' '))));
  newTile.addEventListener('click', () => newProjectDialog('vazio'));
  grid.appendChild(newTile);
  for (const m of metas) {
    const more = iconBtn('more', (e) => { e.stopPropagation(); projectMenu(m); }, 'Opções');
    const card = h('div.proj',
      h('div.proj-thumb', { class: m.orientation === 'portrait' ? 'port' : '' }, m.thumb ? h('img', { src: m.thumb, alt: '' }) : icon('gamepad', 28)),
      h('div.proj-row',
        h('div.proj-tx', h('b', m.name), h('small', relTime(m.updatedAt) + ' · ' + (m.scenes || 1) + (m.scenes > 1 ? ' cenas' : ' cena'))),
        more));
    card.addEventListener('click', () => openProject(m.id));
    grid.appendChild(card);
  }

  root.append(h('div.home', top,
    h('section.home-sec', h('div.sec-head', h('h3', 'Projetos'), h('small', metas.length ? String(metas.length) : '')), grid),
    h('section.home-sec', h('div.sec-head', h('h3', 'Modelos')), tplRow)));
}

async function homeMenu() {
  const v = await choose('Forja', [
    { value: 'import', label: 'Importar projeto (.forja)', icon: 'upload' },
    { value: 'about', label: 'Sobre', icon: 'info' },
  ]);
  if (v === 'import') importProject();
  if (v === 'about') showAbout();
}

async function openProject(id) {
  const p = await storage.load(id);
  if (!p) { toast('Projeto não encontrado', 'err'); return; }
  app.open(p);
}

async function projectMenu(m) {
  const act = await choose(m.name, [
    { value: 'open', label: 'Abrir', icon: 'edit' },
    { value: 'rename', label: 'Renomear', icon: 'text' },
    { value: 'dup', label: 'Duplicar', icon: 'copy' },
    { value: 'export', label: 'Exportar .forja', icon: 'download' },
    { value: 'del', label: 'Excluir', icon: 'trash', danger: true },
  ]);
  if (act === 'open') return openProject(m.id);
  if (act === 'rename') {
    const n = await promptDlg('Novo nome', m.name);
    if (n && n.trim()) { const p = await storage.load(m.id); p.name = n.trim().slice(0, 40); p.updatedAt = Date.now(); await storage.save(p, m.thumb); showHome(); }
  }
  if (act === 'dup') {
    const p = await storage.load(m.id);
    p.id = uid('pj'); p.name = p.name + ' (cópia)'; p.updatedAt = Date.now();
    await storage.save(p, m.thumb);
    showHome();
  }
  if (act === 'export') {
    const p = await storage.load(m.id);
    await saveTextFile(safeFile(p.name) + '.forja', 'application/json', JSON.stringify(p));
    toast('Arquivo do projeto salvo');
  }
  if (act === 'del') {
    if (await confirmDlg(`Excluir "${m.name}"? Isso não pode ser desfeito.`, { ok: 'Excluir', danger: true, title: 'Excluir jogo' })) {
      await storage.remove(m.id);
      await deleteAllVersions(m.id);
      showHome();
    }
  }
}

export const safeFile = (n) => String(n || 'jogo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'jogo';

/** Imagem do herói no estilo pedido (sem mudar o estilo atual). */
function setArtStylePeek(style) {
  const prev = artStyle();
  setArtStyle(style);
  const r = renderSprite('heroi') || renderSprite(Object.keys(SPRITES)[0]);
  setArtStyle(prev);
  return r ? r.anims[0].frames[0] : '';
}

function newProjectDialog(tplId = 'vazio') {
  let t = TEMPLATES.find((x) => x.id === tplId) || TEMPLATES[0];
  let name = t.id === 'vazio' ? 'Meu jogo' : t.name;
  let nameTouched = false;
  let orientation = t.orientation;
  let resolution = 'media';
  let style = storage.getPref('artStyle', 'pixel');
  sheet({
    title: 'Novo projeto',
    content(body) {
      const list = h('div.tpl-list');
      const nameIn = textInput(name, (v) => { name = v; nameTouched = true; }, { live: true });
      const oriBox = h('div');
      const resBox = h('div');
      const drawOri = () => {
        clear(oriBox).append(field('Orientação', segmented(orientation, [{ value: 'landscape', label: 'Paisagem' }, { value: 'portrait', label: 'Retrato' }], (v) => { orientation = v; })));
        clear(resBox);
        if (t.id === 'vazio') resBox.append(field('Resolução', segmented(resolution, [{ value: 'pixel', label: 'Baixa' }, { value: 'media', label: 'Média' }, { value: 'hd', label: 'Alta' }], (v) => { resolution = v; })));
      };
      for (const tt of [TEMPLATES.find((x) => x.id === 'vazio'), ...TEMPLATES.filter((x) => x.id !== 'vazio')]) {
        if (!tt) continue;
        const img = h('img.tpl-img', { alt: '' });
        const opt = h('button.tpl-opt', { type: 'button', class: (tt.id === t.id ? 'on ' : '') + (tt.orientation === 'portrait' ? 'port' : '') },
          h('div.tpl-thumb', tt.id === 'vazio' ? icon('plus', 22) : img), h('b', tt.name));
        if (tt.id !== 'vazio') setTimeout(() => tplThumb(tt, img), 20);
        opt.addEventListener('click', () => {
          t = tt; orientation = tt.orientation;
          if (!nameTouched) { name = tt.id === 'vazio' ? 'Meu jogo' : tt.name; nameIn.value = name; }
          for (const o of list.children) o.classList.toggle('on', o === opt);
          drawOri();
        });
        list.appendChild(opt);
      }
      drawOri();
      // estilo da arte: mostra o mesmo personagem nos dois estilos
      const styles = h('div.style-pick');
      for (const st of [{ value: 'pixel', label: 'Pixel art', desc: 'Blocos nítidos, estilo retrô' }, { value: 'smooth', label: 'Desenho liso', desc: 'Bordas suaves, sem quadradinhos' }]) {
        const prev = setArtStylePeek(st.value);
        const b = h('button.style-opt', { type: 'button', class: style === st.value ? 'on' : '' },
          h('div.style-img', { class: st.value }, h('img', { src: prev, alt: '' })), h('b', st.label), h('small', st.desc));
        b.addEventListener('click', () => { style = st.value; for (const x of styles.children) x.classList.toggle('on', x === b); });
        styles.appendChild(b);
      }
      body.append(h('h4', 'Começar de'), list, h('h4', 'Estilo da arte'), styles, field('Nome', nameIn), oriBox, resBox);
    },
    actions: [
      { label: 'Cancelar', onClick: (s) => s.close() },
      {
        label: 'Criar', primary: true, onClick: async (s) => {
          s.close();
          storage.setPref('artStyle', style);
          const p = createFromTemplate(t.id, { name: (name || 'Meu jogo').trim().slice(0, 40), orientation, style });
          if (t.id === 'vazio' && resolution !== 'media') {
            const r = RESOLUTIONS[orientation].find((x) => x.id === resolution);
            if (r) { p.settings.width = r.w; p.settings.height = r.h; for (const sc of p.scenes) { sc.width = r.w * 2; sc.height = r.h; } }
          }
          await storage.save(p, null);
          app.open(p);
        },
      },
    ],
  });
}

async function importProject() {
  const f = await pickFile('.forja,.json,application/json');
  if (!f) return;
  try {
    const txt = await readAsText(f);
    const p = normalizeProject(JSON.parse(txt));
    if (p.format !== 'forja') throw new Error('Arquivo não é um projeto da Forja');
    const metas = await storage.list();
    if (metas.some((m) => m.id === p.id)) {
      const keep = await confirmDlg('Já existe um jogo com este arquivo. Substituir? (Cancelar cria uma cópia.)', { ok: 'Substituir' });
      if (!keep) { p.id = uid('pj'); p.name += ' (importado)'; }
    }
    await storage.save(p, null);
    toast('Projeto importado');
    app.open(p);
  } catch (e) {
    toast('Não foi possível importar: ' + e.message, 'err');
  }
}

function showAbout() {
  sheet({
    title: 'Sobre',
    content(body) {
      body.append(
        h('div.kv',
          h('span', 'Versão'), h('span', appVersion()),
          h('span', 'Motor'), h('span', 'Forja 2D (Canvas + WebAudio)'),
          h('span', 'Exporta'), h('span', 'APK (Android 7+), HTML, .forja'),
          h('span', 'Projetos'), h('span', 'salvos só neste aparelho')),
        h('h4', 'Atalhos (teclado)'),
        h('div.kv',
          h('span', 'Ctrl+Z / Ctrl+Y'), h('span', 'desfazer / refazer'),
          h('span', 'F5 ou Ctrl+Enter'), h('span', 'testar o jogo'),
          h('span', 'Delete'), h('span', 'apagar seleção na cena'),
          h('span', 'Ctrl+C / Ctrl+V'), h('span', 'copiar / colar na cena'),
          h('span', 'Ctrl+D'), h('span', 'duplicar seleção')));
    },
  });
}

export { openProject };
