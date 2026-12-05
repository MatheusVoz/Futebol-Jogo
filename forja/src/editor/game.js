// =============================================================================
// editor/game.js — Aba JOGO: nome, ícone, tela, controles, variáveis do jogo
// e EXPORTAR (APK para Android, HTML, arquivo do projeto).
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, textInput, numberInput, toggle, select, segmented, colorSwatch, pickFile, readAsDataURL } from './ui.js';
import { app, registerPanel } from './app.js';
import { RESOLUTIONS, objList, objThumb } from '../core/project.js';
import { makeIcon } from './images.js';
import { exportHtml, gameDataJs, validPackage } from './export.js';
import { isNative, buildApk, installApk, saveApk, shareApk, saveTextFile, shareTextFile } from './native.js';
import { safeFile } from './home.js';
import { shrinkImage } from './scene.js';
import { pickObject } from './params.js';

function mount(el) { el.classList.add('scroll'); }

function render() {
  const el = clear(GP.el);
  const p = app.project, s = p.settings;
  const ch = (r = false) => app.commit({ render: r });

  // ---- exportar (no topo: é o objetivo final)
  const ex = h('section.card.export',
    h('h3', icon('share', 18), 'Exportar o jogo'),
    h('div.export-grid',
      exportCard('apk', 'Gerar APK', 'Instale no celular ou mande para os amigos', () => exportApk()),
      exportCard('code', 'Arquivo HTML', 'Abre em qualquer navegador (PC ou celular)', () => exportHtmlFlow()),
      exportCard('download', 'Projeto .forja', 'Backup para continuar editando depois', () => exportProject())));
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
    h('h3', icon('gamepad', 18), 'Informações'),
    h('div.icon-row', iconPrev, h('div.icon-actions',
      btn('Ícone de um objeto', async () => { const id = await pickObject(p, { title: 'Objeto do ícone', filter: (o) => o.kind === 'sprite' }); if (id) { s.icon = id; s.iconImage = null; ch(true); } }, { icon: 'cube', cls: 'ghost' }),
      btn('Importar ícone', async () => { const f = await pickFile('image/*'); if (!f) return; s.iconImage = await shrinkImage(await readAsDataURL(f), 512); ch(true); }, { icon: 'upload', cls: 'ghost' }),
      h('div.field.inline', h('span.fl', 'Cor de fundo'), colorSwatch(s.iconBg || '#ff8a3d', (v) => { s.iconBg = v; s.iconImage = null; ch(true); })))),
    field('Nome do jogo', textInput(p.name, (v) => { if (v.trim()) { p.name = v.trim().slice(0, 40); ch(); app.updateTitle(); } })),
    field('Autor', textInput(p.author || '', (v) => { p.author = v.slice(0, 40); ch(); }, { placeholder: 'Seu nome ou estúdio' })),
    field('ID do aplicativo (pacote)', pkgIn, 'Identifica o app no Android. Mudar o ID cria outro app; mantenha o mesmo para atualizar o jogo.'),
    h('div.row2',
      field('Versão', textInput(s.versionName || '1.0', (v) => { s.versionName = v.trim().slice(0, 20) || '1.0'; ch(); })),
      field('Número da versão', numberInput(s.versionCode || 1, (v) => { s.versionCode = Math.max(1, Math.round(v)); ch(); }, { min: 1 }), 'Sobe sozinho a cada APK gerado.')));
  el.appendChild(info);

  // ---- tela
  const port = s.orientation === 'portrait';
  const resOpts = RESOLUTIONS[s.orientation].map((r) => ({ value: r.w + 'x' + r.h, label: r.label }));
  const cur = s.width + 'x' + s.height;
  if (!resOpts.some((o) => o.value === cur)) resOpts.push({ value: cur, label: `Personalizada (${s.width}×${s.height})` });
  const screen = h('section.card',
    h('h3', icon('phone', 18), 'Tela'),
    field('Orientação', segmented(s.orientation, [{ value: 'landscape', label: 'Deitado' }, { value: 'portrait', label: 'Em pé' }], async (v) => {
      if (v === s.orientation) return;
      const ok = await confirmDlg('Trocar a orientação inverte largura e altura da tela. As cenas não são reorganizadas automaticamente. Continuar?', { ok: 'Trocar' });
      if (!ok) { render(); return; }
      s.orientation = v; [s.width, s.height] = [s.height, s.width];
      for (const sc of p.scenes) { sc.width = Math.max(sc.width, s.width); sc.height = Math.max(sc.height, s.height); }
      ch(true);
    })),
    field('Resolução', select(cur, resOpts, (v) => { const [w, hh] = v.split('x').map(Number); s.width = w; s.height = hh; for (const sc of p.scenes) { sc.width = Math.max(sc.width, w); sc.height = Math.max(sc.height, hh); } ch(true); }), 'Quanto do mundo aparece na tela. Pixel = visual retrô grande.'),
    field('Ajuste em telas diferentes', segmented(s.scaleMode === 'fit' ? 'fit' : 'expand', [{ value: 'expand', label: 'Mostrar mais' }, { value: 'fit', label: 'Faixas pretas' }], (v) => { s.scaleMode = v; ch(); }), '"Mostrar mais" usa a tela toda; "Faixas pretas" mostra exatamente a mesma área em todo celular.'),
    h('div.tgl-row', h('span', 'Pixel art nítida (sem borrar)'), toggle(s.pixelArt !== false, (v) => { s.pixelArt = v; ch(); })),
    field('Controles na tela (analógico e botões)', segmented(s.touch || 'auto', [{ value: 'auto', label: 'Automático' }, { value: 'always', label: 'Sempre' }, { value: 'never', label: 'Nunca' }], (v) => { s.touch = v; ch(); }), 'Automático: aparecem no celular e somem no computador (teclado e controle funcionam sempre).'));
  el.appendChild(screen);

  // ---- variáveis
  const vars = h('section.card', h('h3', icon('variable', 18), 'Variáveis do jogo'), h('p.help', 'Guardam números ou textos do jogo inteiro: pontos, vidas, fase... Marque "salvar" para lembrar entre uma partida e outra (ex.: recorde).'));
  p.globals.forEach((g, i) => {
    vars.appendChild(h('div.var-row',
      textInput(g.name, (v) => { const n = v.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, ''); if (n && !p.globals.some((x) => x !== g && x.name.toLowerCase() === n.toLowerCase())) { renameVar(g.name, n); g.name = n; } ch(true); }),
      textInput(String(g.value), (v) => { const n = Number(v.replace(',', '.')); g.value = v.trim() !== '' && !isNaN(n) ? n : v; ch(); }, { placeholder: 'valor inicial' }),
      h('label.var-persist', toggle(!!g.persist, (v) => { g.persist = v; ch(); }), h('span', 'salvar')),
      iconBtn('trash', async () => { if (await confirmDlg(`Excluir a variável "${g.name}"?`, { danger: true, ok: 'Excluir' })) { p.globals.splice(i, 1); ch(true); } }, 'Excluir')));
  });
  vars.appendChild(btn('Nova variável', async () => {
    const n = await promptDlg('Nome da variável', '', { placeholder: 'ex.: pontos, recorde, fase' });
    if (!n) return;
    const name = n.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
    if (!name || p.globals.some((x) => x.name.toLowerCase() === name.toLowerCase())) { toast('Nome inválido ou já existe'); return; }
    p.globals.push({ name, value: 0, persist: false });
    ch(true);
  }, { icon: 'plus', cls: 'ghost wide' }));
  el.appendChild(vars);

  el.appendChild(h('p.muted.center', 'Dica: os botões do teclado também funcionam ao testar no computador: setas para andar, Espaço/Z para A, X para B.'));
}

function exportCard(ic, title, desc, fn) {
  const b = h('button.export-it', { type: 'button' }, h('span.export-ic', icon(ic, 28)), h('b', title), h('small', desc));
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
        body.append(
          h('p', 'O APK é gerado dentro do app Forja instalado no Android (sem internet e sem computador).'),
          h('p.muted', 'Aqui no navegador você pode exportar o jogo em HTML ou salvar o projeto (.forja) e abrir no app Forja do celular para gerar o APK.'));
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
    title: 'Gerando APK...',
    content(body, api) {
      api2 = api;
      bar = h('div.prog-fill');
      msg = h('p.muted', 'Preparando...');
      body.append(h('div.prog', bar), msg);
    },
  });
  try {
    const iconB64 = await makeIcon(p, 512);
    const info = { name: p.name, packageId: s.packageId, versionName: String(s.versionName || '1.0'), versionCode: s.versionCode, orientation: s.orientation, file: safeFile(p.name) };
    info.adaptiveIcon = await makeIcon(p, 432, true);
    const res = await buildApk(info, gameDataJs(p), iconB64, (pct, m) => { bar.style.width = Math.round(pct) + '%'; if (m) msg.textContent = m; });
    prog.close();
    apkDone(res, info);
  } catch (e) {
    prog.close();
    sheet({ title: 'Não foi possível gerar o APK', content(body) { body.append(h('p', String(e.message || e))); } });
  }
}

function apkDone(res, info) {
  const mb = (res.size / 1024 / 1024).toFixed(1);
  const name = info.file + '-' + info.versionName + '.apk';
  sheet({
    title: 'APK pronto!',
    content(body) {
      body.append(
        h('div.done-ic', icon('check', 40)),
        h('p.center', h('b', info.name), ' · versão ' + info.versionName + ' · ' + mb + ' MB'),
        h('p.help.center', 'Na primeira instalação o Android pede para permitir "instalar apps desta fonte" para a Forja.'),
        h('div.btn-col',
          btn('Instalar agora', () => installApk(res.path).catch((e) => toast(e.message, 'err')), { icon: 'download', cls: 'primary wide' }),
          btn('Salvar em Arquivos', () => saveApk(res.path, name).then(() => toast('APK salvo')).catch((e) => e && e.message && toast(e.message, 'err')), { icon: 'folder', cls: 'ghost wide' }),
          btn('Compartilhar', () => shareApk(res.path, name).catch((e) => toast(e.message, 'err')), { icon: 'share', cls: 'ghost wide' })));
    },
  });
}

async function exportHtmlFlow() {
  const p = app.project;
  const html = exportHtml(p);
  const name = safeFile(p.name) + '.html';
  const v = await choose('Exportar HTML (' + (html.length / 1024 / 1024).toFixed(1) + ' MB)', [
    { value: 'save', label: 'Salvar arquivo', icon: 'download', desc: 'Abra no navegador para jogar' },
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
    { value: 'save', label: 'Salvar arquivo', icon: 'download', desc: 'Backup do projeto' },
    { value: 'share', label: 'Compartilhar', icon: 'share', desc: 'Mande para outra pessoa editar' },
  ]);
  const txt = JSON.stringify(p);
  try {
    if (v === 'save') { await saveTextFile(safeFile(p.name) + '.forja', 'application/json', txt); toast('Projeto salvo'); }
    if (v === 'share') await shareTextFile(safeFile(p.name) + '.forja', 'application/json', txt);
  } catch (e) { if (e && e.message) toast(e.message, 'err'); }
}

const GP = { mount, render };
registerPanel('game', GP);
