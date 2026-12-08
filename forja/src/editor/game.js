// =============================================================================
// editor/game.js — Aba JOGO: nome, ícone, tela, controles, variáveis do jogo
// e EXPORTAR (APK para Android, HTML, arquivo do projeto).
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, textInput, numberInput, toggle, select, segmented, colorSwatch, pickFile, readAsDataURL } from './ui.js';
import { app, registerPanel } from './app.js';
import { RESOLUTIONS, objList, objThumb } from '../core/project.js';
import { makeIcon } from './images.js';
import { exportHtml, gameDataJs, apkGameData, validPackage } from './export.js';
import { isNative, buildApk, installApk, saveApk, shareApk, saveTextFile, shareTextFile } from './native.js';
import { safeFile } from './home.js';
import { shrinkImage } from './scene.js';
import { pickObject } from './params.js';
import { listVersions, saveVersion, loadVersion, deleteVersion } from './versions.js';
import { relTime } from './home.js';
import { setArtStyle } from '../assets/pix.js';
import { renderSprite } from '../assets/art.js';
import { renderBackground } from '../assets/backgrounds.js';
import { setSmoothText } from '../runtime/pixelfont.js';

/** Redesenha as imagens prontas do projeto no novo estilo de arte. */
function changeArtStyle(p, style) {
  const s = p.settings;
  s.artStyle = style; s.pixelArt = style === 'pixel';
  setArtStyle(style); setSmoothText(style !== 'pixel');
  for (const im of Object.values(p.images)) {
    const r = im.spriteKey ? renderSprite(im.spriteKey) : im.bgKey ? renderBackground(im.bgKey) : null;
    if (!r || r.anims.length !== im.anims.length) continue;
    im.anims = r.anims.map((a, i) => ({ ...im.anims[i], frames: a.frames.slice() }));
  }
}

function mount(el) { el.classList.add('scroll'); }

function render() {
  const el = clear(GP.el);
  const p = app.project, s = p.settings;
  const ch = (r = false) => app.commit({ render: r });

  // ---- exportar (no topo: é o objetivo final)
  const ex = h('section.card',
    h('h3', 'Exportar'),
    h('div.exp-list',
      exportCard('apk', 'App para Android', 'instala no celular', () => exportApk()),
      exportCard('code', 'Página da web', 'abre no navegador', () => exportHtmlFlow()),
      exportCard('download', 'Cópia do projeto', 'para guardar ou continuar em outro aparelho', () => exportProject())));
  el.appendChild(ex);

  // ---- informações
  const iconPrev = h('img.icon-prev', { alt: 'Ícone' });
  makeIcon(p, 192).then((b64) => { iconPrev.src = 'data:image/png;base64,' + b64; });
  const pkgIn = textInput(s.packageId, (v) => {
    v = v.trim().toLowerCase();
    if (!validPackage(v)) { toast('ID inválido. Use o formato com.seunome.jogo (só letras minúsculas, números e pontos)', 'err'); pkgIn.value = s.packageId; return; }
    s.packageId = v; ch();
  });
  const info = h('section.card',
    h('h3', 'Aplicativo'),
    h('div.icon-row', iconPrev, h('div.icon-actions',
      btn('Ícone de um objeto', async () => { const id = await pickObject(p, { title: 'Objeto do ícone', filter: (o) => o.kind === 'sprite' }); if (id) { s.icon = id; s.iconImage = null; ch(true); } }, { icon: 'cube', cls: 'ghost' }),
      btn('Importar ícone', async () => { const f = await pickFile('image/*'); if (!f) return; s.iconImage = await shrinkImage(await readAsDataURL(f), 512); ch(true); }, { icon: 'upload', cls: 'ghost' }),
      h('div.field.inline', h('span.fl', 'Fundo'), colorSwatch(s.iconBg || '#ff8a3d', (v) => { s.iconBg = v; s.iconImage = null; ch(true); })))),
    field('Nome', textInput(p.name, (v) => { if (v.trim()) { p.name = v.trim().slice(0, 40); ch(); app.updateTitle(); } })),
    field('Estilo da arte', segmented(s.artStyle === 'pixel' || !s.artStyle ? 'pixel' : 'desenho', [{ value: 'pixel', label: 'Pixel art' }, { value: 'desenho', label: 'Desenhado' }], async (v) => {
      const curSt = s.artStyle === 'pixel' || !s.artStyle ? 'pixel' : 'desenho';
      if (v === curSt) return;
      const ok = await confirmDlg('Os personagens, blocos, itens e fundos prontos serão redesenhados no novo estilo. Imagens que você importou não mudam.', { ok: 'Trocar estilo', title: 'Trocar estilo da arte' });
      if (!ok) { render(); return; }
      changeArtStyle(p, v);
      toast('Estilo da arte trocado');
      ch(true);
    }), 'Pixel art: quadradinhos retrô. Desenhado: traço de desenho animado.'));
  el.appendChild(info);

  // ---- o resto fica guardado em "Avançado"
  const advBtn = h('button.adv-toggle', { type: 'button' }, h('span', 'Avançado'), icon(advOpen ? 'chevronUp' : 'chevronDown', 16));
  advBtn.addEventListener('click', () => { advOpen = !advOpen; render(); });
  el.appendChild(advBtn);
  if (!advOpen) return;
  const pkg = h('section.card',
    h('h3', 'Pacote'),
    field('Autor', textInput(p.author || '', (v) => { p.author = v.slice(0, 40); ch(); }, { placeholder: 'nome ou estúdio' })),
    field('ID do pacote', pkgIn, 'Mudar o ID instala como outro app.'),
    h('div.row2',
      field('Versão', textInput(s.versionName || '1.0', (v) => { s.versionName = v.trim().slice(0, 20) || '1.0'; ch(); })),
      field('Código (versionCode)', numberInput(s.versionCode || 1, (v) => { s.versionCode = Math.max(1, Math.round(v)); ch(); }, { min: 1 }), 'Sobe a cada APK.')));
  el.appendChild(pkg);

  // ---- tela
  const port = s.orientation === 'portrait';
  const resOpts = RESOLUTIONS[s.orientation].map((r) => ({ value: r.w + 'x' + r.h, label: r.label }));
  const cur = s.width + 'x' + s.height;
  if (!resOpts.some((o) => o.value === cur)) resOpts.push({ value: cur, label: `Personalizada (${s.width}×${s.height})` });
  const screen = h('section.card',
    h('h3', 'Tela'),
    field('Orientação', segmented(s.orientation, [{ value: 'landscape', label: 'Paisagem' }, { value: 'portrait', label: 'Retrato' }], async (v) => {
      if (v === s.orientation) return;
      const ok = await confirmDlg('Largura e altura da tela serão invertidas. Os objetos das cenas não mudam de lugar.', { ok: 'Trocar', title: 'Trocar orientação' });
      if (!ok) { render(); return; }
      s.orientation = v; [s.width, s.height] = [s.height, s.width];
      for (const sc of p.scenes) { sc.width = Math.max(sc.width, s.width); sc.height = Math.max(sc.height, s.height); }
      ch(true);
    })),
    field('Resolução', select(cur, resOpts, (v) => { const [w, hh] = v.split('x').map(Number); s.width = w; s.height = hh; for (const sc of p.scenes) { sc.width = Math.max(sc.width, w); sc.height = Math.max(sc.height, hh); } ch(true); })),
    field('Outras proporções de tela', segmented(s.scaleMode === 'fit' ? 'fit' : 'expand', [{ value: 'expand', label: 'Expandir' }, { value: 'fit', label: 'Faixas pretas' }], (v) => { s.scaleMode = v; ch(); })),
    h('div.tgl-row', h('span', 'Pixels nítidos'), toggle(s.pixelArt !== false, (v) => { s.pixelArt = v; ch(); })),
    field('Controles de toque', segmented(s.touch || 'auto', [{ value: 'auto', label: 'Auto' }, { value: 'always', label: 'Sempre' }, { value: 'never', label: 'Nunca' }], (v) => { s.touch = v; ch(); }), 'Auto: só em telas de toque.'));
  el.appendChild(screen);

  // ---- variáveis
  const vars = h('section.card', h('h3', 'Variáveis globais'));
  if (p.globals.length) vars.appendChild(h('div.var-row.var-head', h('small', 'nome'), h('small', 'valor inicial'), h('small', 'salvar'), h('span')));
  p.globals.forEach((g, i) => {
    vars.appendChild(h('div.var-row',
      textInput(g.name, (v) => { const n = v.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, ''); if (n && !p.globals.some((x) => x !== g && x.name.toLowerCase() === n.toLowerCase())) { renameVar(g.name, n); g.name = n; } ch(true); }),
      textInput(String(g.value), (v) => { const n = Number(v.replace(',', '.')); g.value = v.trim() !== '' && !isNaN(n) ? n : v; ch(); }, { placeholder: 'valor inicial' }),
      h('label.var-persist', toggle(!!g.persist, (v) => { g.persist = v; ch(); })),
      iconBtn('trash', async () => { if (await confirmDlg(`Excluir a variável "${g.name}"?`, { danger: true, ok: 'Excluir' })) { p.globals.splice(i, 1); ch(true); } }, 'Excluir')));
  });
  vars.appendChild(btn('Variável', async () => {
    const n = await promptDlg('Nome da variável', '', { placeholder: 'ex.: pontos, recorde, fase' });
    if (!n) return;
    const name = n.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
    if (!name || p.globals.some((x) => x.name.toLowerCase() === name.toLowerCase())) { toast('Nome inválido ou já existe'); return; }
    p.globals.push({ name, value: 0, persist: false });
    ch(true);
  }, { icon: 'plus', cls: 'ghost wide' }));
  el.appendChild(vars);

  // ---- versões
  const vlist = h('div.hist-list');
  const vcard = h('section.card', h('h3', 'Versões'), vlist,
    btn('Guardar versão agora', async () => {
      const n = await promptDlg('Nome da versão', 'Versão ' + new Date().toLocaleDateString('pt-BR'), { placeholder: 'ex.: antes da fase 3' });
      if (n == null) return;
      await app.saveNow();
      try { await saveVersion(app.project, n.trim().slice(0, 40)); toast('Versão guardada'); } catch (e) { toast('Não foi possível guardar: ' + (e.message || e), 'err'); }
      fillVersions(vlist);
    }, { icon: 'plus', cls: 'ghost wide' }));
  el.appendChild(vcard);
  fillVersions(vlist);
}

async function fillVersions(box) {
  const list = await listVersions(app.project.id);
  clear(box);
  if (!list.length) { box.appendChild(h('p.help', 'Nenhuma versão guardada. Uma cópia automática é feita ao abrir o projeto.')); return; }
  for (const v of list) {
    const row = h('div.hist-row',
      h('div.hist-tx', h('b', v.label || 'Versão'), h('small', relTime(v.updatedAt) + ' · ' + v.scenes + ' cena(s) · ' + v.objects + ' objeto(s) · ' + Math.max(1, Math.round((v.size || 0) / 1024)) + ' KB')),
      iconBtn('more', async () => {
        const a = await choose(v.label || 'Versão', [
          { value: 'restore', label: 'Restaurar esta versão', icon: 'undo', desc: 'O estado atual vira uma versão antes' },
          { value: 'del', label: 'Excluir versão', icon: 'trash', danger: true },
        ]);
        if (a === 'restore') {
          if (!(await confirmDlg(`Voltar o projeto para "${v.label}"? O estado atual será guardado como versão.`, { ok: 'Restaurar', title: 'Restaurar versão' }))) return;
          const old = await loadVersion(v.id);
          if (!old) { toast('Versão não encontrada', 'err'); return; }
          await app.saveNow();
          await saveVersion(app.project, 'Antes de restaurar');
          old.id = app.project.id;
          old.updatedAt = Date.now();
          const tab = app.tab;
          app.open(old);
          await app.saveNow();
          app.showTab(tab);
          toast('Versão restaurada');
        }
        if (a === 'del') { await deleteVersion(v.id); fillVersions(box); }
      }, 'Opções'));
    box.appendChild(row);
  }
}

function exportCard(ic, title, desc, fn) {
  const b = h('button.export-it', { type: 'button' }, h('span.export-ic', icon(ic, 22)), h('span.export-tx', h('b', title), h('small', desc)), h('span.chev', icon('chevronRight', 16)));
  b.addEventListener('click', fn);
  return b;
}

function renameVar(from, to) {
  const p = app.project;
  const re = new RegExp('(^|[^\\p{L}\\p{N}_.])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'giu');
  const walk = (list) => { for (const ev of list) { for (const x of [...(ev.conds || []), ...(ev.acts || [])]) for (const [k, v] of Object.entries(x.params || {})) { if (typeof v !== 'string') continue; if (v.toLowerCase() === from.toLowerCase() && /var/i.test(k)) x.params[k] = to; else x.params[k] = v.replace(re, '$1' + to); } if (ev.subs) walk(ev.subs); } };
  for (const s of p.scenes) walk(s.events);
  walk(p.globalEvents || []);
  for (const o of Object.values(p.objects)) {
    for (const b of o.behaviors) for (const [k, v] of Object.entries(b.params)) if (typeof v === 'string' && v.toLowerCase() === from.toLowerCase()) b.params[k] = to;
    for (const k of ['text', 'value', 'max']) if (typeof o.props[k] === 'string') o.props[k] = o.props[k].replace(new RegExp('\\{' + from + '\\}', 'gi'), '{' + to + '}').replace(re, '$1' + to);
  }
  for (const s of p.scenes) for (const i of s.instances) if (typeof i.text === 'string') i.text = i.text.replace(new RegExp('\\{' + from + '\\}', 'gi'), '{' + to + '}');
}

// ---------------------------------------------------------------- exportar
function checks(p) {
  const warn = [];
  if (!p.scenes.some((s) => s.instances.length)) warn.push('Nenhuma cena tem objetos.');
  const hasPlayer = objList(p).some((o) => o.behaviors.some((b) => b.type === 'platform' || b.type === 'eight'));
  const hasEvents = p.scenes.some((s) => s.events.some((e) => e.kind === 'event'));
  if (!hasPlayer && !hasEvents) warn.push('O jogo não tem jogador nem eventos: nada vai acontecer.');
  return warn;
}

async function exportApk() {
  const p = app.project, s = p.settings;
  await app.saveNow();
  if (!isNative()) {
    sheet({
      title: 'Gerar APK',
      content(body) {
        body.append(h('p', 'O APK é montado pelo app Forja no Android. No navegador, exporte em HTML ou leve o arquivo .forja para o celular.'));
      },
      actions: [
        { label: 'Fechar', onClick: (x) => x.close() },
        { label: 'Exportar HTML', primary: true, onClick: (x) => { x.close(); exportHtmlFlow(); } },
      ],
    });
    return;
  }
  const warn = checks(p);
  if (warn.length && !(await confirmDlg(warn.join(' ') + ' Gerar mesmo assim?', { ok: 'Gerar' }))) return;
  if (!validPackage(s.packageId)) { toast('Corrija o ID do aplicativo antes de gerar', 'err'); return; }
  s.versionCode = (s.versionCode || 1) + 1;
  app.commit({ render: false });
  let bar, msg, api2;
  const prog = sheet({
    title: 'Gerando APK',
    content(body, api) {
      api2 = api;
      bar = h('div.prog-fill');
      msg = h('p.prog-msg', 'preparando');
      body.append(h('div.prog', bar), msg);
    },
  });
  try {
    const iconB64 = await makeIcon(p, 512);
    const info = { name: p.name, packageId: s.packageId, versionName: String(s.versionName || '1.0'), versionCode: s.versionCode, orientation: s.orientation, file: safeFile(p.name) };
    info.adaptiveIcon = await makeIcon(p, 432, true);
    const g = apkGameData(p);
    info.media = g.media;
    const res = await buildApk(info, g.js, iconB64, (pct, m) => { bar.style.width = Math.round(pct) + '%'; if (m) msg.textContent = m.toLowerCase(); });
    prog.close();
    apkDone(res, info);
  } catch (e) {
    prog.close();
    sheet({ title: 'Falha ao gerar o APK', content(body) { body.append(h('p.prog-msg', String(e.message || e))); } });
  }
}

function apkDone(res, info) {
  const mb = (res.size / 1024 / 1024).toFixed(1);
  const name = info.file + '-' + info.versionName + '.apk';
  sheet({
    title: 'APK gerado',
    content(body) {
      body.append(
        h('div.kv',
          h('span', 'Arquivo'), h('span', name),
          h('span', 'Tamanho'), h('span', mb + ' MB'),
          h('span', 'Pacote'), h('span', info.packageId),
          h('span', 'Versão'), h('span', info.versionName + ' (' + info.versionCode + ')')),
        h('div.btn-col',
          btn('Instalar', () => installApk(res.path).catch((e) => toast(e.message, 'err')), { icon: 'download', cls: 'primary wide' }),
          btn('Salvar em Arquivos', () => saveApk(res.path, name).then(() => toast('APK salvo')).catch((e) => e && e.message && toast(e.message, 'err')), { icon: 'folder', cls: 'ghost wide' }),
          btn('Compartilhar', () => shareApk(res.path, name).catch((e) => toast(e.message, 'err')), { icon: 'share', cls: 'ghost wide' })));
    },
  });
}

async function exportHtmlFlow() {
  const p = app.project;
  const html = exportHtml(p);
  const name = safeFile(p.name) + '.html';
  const v = await choose('HTML · ' + (html.length / 1024 / 1024).toFixed(1) + ' MB', [
    { value: 'save', label: 'Salvar arquivo', icon: 'download' },
    { value: 'share', label: 'Compartilhar', icon: 'share' },
  ]);
  try {
    if (v === 'save') { await saveTextFile(name, 'text/html', html); toast('HTML salvo'); }
    if (v === 'share') await shareTextFile(name, 'text/html', html);
  } catch (e) { if (e && e.message) toast(e.message, 'err'); }
}

async function exportProject() {
  const p = app.project;
  await app.saveNow();
  const v = await choose('Projeto .forja', [
    { value: 'save', label: 'Salvar arquivo', icon: 'download' },
    { value: 'share', label: 'Compartilhar', icon: 'share' },
  ]);
  const txt = JSON.stringify(p);
  try {
    if (v === 'save') { await saveTextFile(safeFile(p.name) + '.forja', 'application/json', txt); toast('Projeto salvo'); }
    if (v === 'share') await shareTextFile(safeFile(p.name) + '.forja', 'application/json', txt);
  } catch (e) { if (e && e.message) toast(e.message, 'err'); }
}

let advOpen = false;
const GP = { mount, render };
registerPanel('game', GP);
