// =============================================================================
// editor/home.js — Tela inicial: modelos prontos, meus jogos, importar.
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, textInput, segmented, pickFile, readAsText } from './ui.js';
import { app } from './app.js';
import { storage, saveTextFile, appVersion } from './native.js';
import { TEMPLATES, createFromTemplate } from '../assets/templates.js';
import { RESOLUTIONS, normalizeProject, sceneById } from '../core/project.js';
import { sceneThumb, onImagesLoaded } from './images.js';
import { uid, formatDate, clone } from '../core/util.js';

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

export async function showHome() {
  const root = clear(app.root);
  const list = h('div.proj-list');
  const logo = h('div.logo',
    h('div.logo-mark', icon('wand', 26)),
    h('div.logo-tx', h('b', 'FORJA'), h('small', 'Crie jogos sem programar')));
  const top = h('header.home-top', logo, h('div.top-sp'),
    btn('Importar', importProject, { icon: 'upload', cls: 'ghost' }),
    iconBtn('info', showAbout, 'Sobre'));

  const tplRow = h('div.tpl-row');
  for (const t of TEMPLATES) {
    const img = h('img.tpl-img', { alt: '' });
    const card = h('button.tpl', { type: 'button', class: t.orientation === 'portrait' ? 'port' : '' },
      h('div.tpl-thumb', t.id === 'vazio' ? h('div.tpl-empty', icon('plus', 40)) : img),
      h('div.tpl-tx', h('b', t.name), h('small', t.desc)));
    card.addEventListener('click', () => newProjectDialog(t));
    tplRow.appendChild(card);
    if (t.id !== 'vazio') setTimeout(() => tplThumb(t, img), 30);
  }

  root.append(h('div.home', top,
    h('section.home-sec', h('h2', 'Novo jogo'), h('p.sub', 'Escolha um modelo pronto para jogar e modificar, ou comece do zero.'), tplRow),
    h('section.home-sec', h('h2', 'Meus jogos'), list)));

  const metas = await storage.list();
  if (!metas.length) {
    list.appendChild(h('div.empty', icon('gamepad', 42), h('p', 'Seus jogos aparecem aqui. Toque em um modelo acima para começar.')));
  }
  for (const m of metas) {
    const card = h('div.proj',
      h('div.proj-thumb', { class: m.orientation === 'portrait' ? 'port' : '' }, m.thumb ? h('img', { src: m.thumb, alt: '' }) : icon('gamepad', 32)),
      h('div.proj-tx', h('b', m.name), h('small', `${m.scenes || 1} cena(s) · ${m.objects || 0} objetos`), h('small', 'Editado em ' + formatDate(m.updatedAt))),
      iconBtn('more', (e) => projectMenu(m), 'Opções'));
    card.addEventListener('click', () => openProject(m.id));
    list.appendChild(card);
  }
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
    { value: 'export', label: 'Salvar arquivo do projeto (.forja)', icon: 'download', desc: 'Para fazer backup ou abrir em outro celular' },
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
      showHome();
    }
  }
}

export const safeFile = (n) => String(n || 'jogo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'jogo';

function newProjectDialog(t) {
  let name = t.id === 'vazio' ? 'Meu Jogo' : t.name;
  let orientation = t.orientation;
  let resolution = 'media';
  sheet({
    title: t.id === 'vazio' ? 'Novo projeto' : 'Novo jogo: ' + t.name,
    content(body) {
      body.append(
        field('Nome do jogo', textInput(name, (v) => { name = v; }, { live: true })),
        field('Orientação da tela', segmented(orientation, [{ value: 'landscape', label: 'Deitado', icon: 'phone' }, { value: 'portrait', label: 'Em pé', icon: 'phone' }], (v) => { orientation = v; })),
        t.id === 'vazio' ? field('Resolução', segmented(resolution, [{ value: 'pixel', label: 'Pixel' }, { value: 'media', label: 'Média' }, { value: 'hd', label: 'HD' }], (v) => { resolution = v; }), 'Pixel: visual retrô bem pixelado. HD: mais espaço na tela.') : null,
        h('p.help', t.desc));
      const seg = body.querySelectorAll('.seg')[0];
      if (seg) seg.children[1].querySelector('.icw').style.transform = 'rotate(0deg)';
      if (seg) seg.children[0].querySelector('.icw').style.transform = 'rotate(90deg)';
    },
    actions: [
      { label: 'Cancelar', onClick: (s) => s.close() },
      {
        label: 'Criar', primary: true, icon: 'check', onClick: async (s) => {
          s.close();
          const p = createFromTemplate(t.id, { name: (name || 'Meu Jogo').trim().slice(0, 40), orientation });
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
    title: 'Sobre a Forja',
    content(body) {
      body.append(
        h('p', 'A Forja é uma engine para criar jogos 2D no celular sem programar: você monta as regras com blocos de evento (QUANDO acontece ... FAÇA isso), usa personagens, inimigos, itens e controles prontos, e exporta seu jogo como APK para instalar e compartilhar.'),
        h('h3', 'Como funciona'),
        h('ol.help-list',
          h('li', h('b', 'Cena: '), 'monte as fases arrastando objetos. Use o pincel para pintar blocos.'),
          h('li', h('b', 'Objetos: '), 'escolha itens prontos ou desenhe os seus. Dê comportamentos (Plataforma, Inimigo, Coletável...).'),
          h('li', h('b', 'Eventos: '), 'as regras do jogo em blocos. Ex.: QUANDO Herói colide com Bandeira, FAÇA ir para a cena Vitória.'),
          h('li', h('b', 'Sons: '), 'gere efeitos sonoros e escolha músicas.'),
          h('li', h('b', 'Jogo: '), 'nome, ícone, orientação e exportação (APK, HTML ou arquivo do projeto).')),
        h('p.muted', 'Versão ' + appVersion()));
    },
  });
}

export { openProject };
