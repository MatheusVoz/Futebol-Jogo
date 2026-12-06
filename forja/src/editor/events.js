// =============================================================================
// editor/events.js — Planilha de EVENTOS em blocos (estilo Construct):
//   QUANDO [condições]  ->  FAÇA [ações]
// com sub-eventos, "senão", modo OU, grupos, comentários, copiar/colar.
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, toggle } from './ui.js';
import { app, registerPanel } from './app.js';
import { CONDS, ACTS, CATEGORIES, blockDefaults, blocksForObject, globalBlocks, BEHAVIORS } from '../runtime/catalog.js';
import { newEvent, newCond, newAct, newComment, newGroup, objList, objThumb } from '../core/project.js';
import { paramsForm, blockSegments, pickObject } from './params.js';
import { recipesFlow } from './recipes.js';
import { iconSvg } from './icons.js';
import { ensureVar } from '../assets/library.js';
import { parseRules, RULE_EXAMPLES } from './rules.js';

const FAV_CONDS = [
  ['sys.start', 'Quando a cena começar'], ['obj.collides', 'Quando um encostar no outro'], ['obj.tapped', 'Quando tocar no objeto'],
  ['sys.every', 'A cada X segundos'], ['ctl.pressed', 'Quando apertar um botão'], ['time.timerEnd', 'Quando o tempo acabar'],
];
const FAV_ACTS = [
  ['sys.wait', 'Esperar segundos'], ['sys.countdown', 'Contagem 3, 2, 1, VAI!'], ['time.timer', 'Cronômetro'],
  ['sys.timeScale', 'Velocidade do jogo'], ['obj.destroy', 'Destruir objeto'], ['var.add', 'Somar pontos'],
  ['sys.goto', 'Ir para outra cena'], ['snd.play', 'Tocar som'], ['sys.dialog', 'Personagem fala'],
];
import { uid, clone } from '../core/util.js';

let clipboard = null; // { kind:'event'|'cond'|'act', data }
let scope = 'scene'; // 'scene' | 'global'
const collapsed = new Set();
let query = ''; // busca na folha de eventos
let searchOpen = false;
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const evList = () => (scope === 'global' ? app.project.globalEvents : app.scene.events);

function mount(el) { el.classList.add('scroll', 'ev-panel'); }

function render() {
  const el = clear(EV.el);
  const p = app.project;
  const sc = app.scene;
  const scopeBtn = h('button.pick.ev-scope', { type: 'button' }, icon(scope === 'global' ? 'layers' : 'scene', 18), h('span', scope === 'global' ? 'Globais' : sc.name), icon('chevronDown', 14));
  scopeBtn.addEventListener('click', async () => {
    const opts = p.scenes.map((s) => ({ value: s.id, label: s.name, icon: 'scene', desc: countEvents(s.events) + ' eventos' }));
    opts.push({ value: '__global', label: 'Globais (todas as cenas)', icon: 'layers', desc: countEvents(p.globalEvents || []) + ' eventos' });
    const v = await choose('Folha de eventos', opts, { current: scope === 'global' ? '__global' : sc.id });
    if (!v) return;
    if (v === '__global') scope = 'global';
    else { scope = 'scene'; if (v !== app.sceneId) app.setScene(v); }
    render();
  });
  const searchBtn = iconBtn('search', () => { searchOpen = !searchOpen; if (!searchOpen) query = ''; render(); if (searchOpen) setTimeout(() => EV.el.querySelector('.ev-search input')?.focus(), 30); }, 'Buscar');
  if (searchOpen) searchBtn.classList.add('on');
  el.appendChild(h('div.panel-head.ev-head', scopeBtn, h('div.top-sp'),
    searchOpen ? searchBtn : null,
    iconBtn('more', async () => {
      const v = await choose('Adicionar', [
        { value: 'search', label: 'Buscar nos eventos', icon: 'search' },
        { value: 'recipe', label: 'Receitas prontas', icon: 'magic', desc: 'Eventos comuns já montados' },
        { value: 'comment', label: 'Comentário (anotação)', icon: 'comment' },
        { value: 'group', label: 'Grupo de eventos', icon: 'group' },
      ]);
      if (v === 'search') searchBtn.click();
      else if (v === 'recipe') recipesFlow(evList());
      else if (v) addTop(v);
    }, 'Mais'),
    clipboard && clipboard.kind === 'event' ? iconBtn('copy', () => pasteEvent(evList(), evList().length), 'Colar evento') : null,
    btn('Escrever', () => writeFlow(evList()), { icon: 'edit', cls: 'ghost ev-write' }),
    btn('Evento', () => addEventFlow(evList()), { icon: 'plus', cls: 'primary' })));

  const list = evList();
  if (!list.length) {
    el.appendChild(h('div.empty', icon('events', 32),
      h('p', 'Aqui você diz o que acontece no jogo: QUANDO algo acontecer, FAÇA alguma coisa.'),
      btn('Escrever com minhas palavras', () => writeFlow(list), { icon: 'edit', cls: 'primary' }),
      btn('Montar com blocos', () => addEventFlow(list), { icon: 'plus', cls: 'ghost' }),
      btn('Usar uma receita pronta', () => recipesFlow(list), { icon: 'magic', cls: 'ghost' })));
    return;
  }
  if (searchOpen) {
    const inp = h('input', { type: 'search', placeholder: 'Buscar em blocos, objetos, variáveis...', value: query, spellcheck: 'false' });
    const info = h('small.ev-search-n');
    inp.addEventListener('input', () => { query = inp.value; renderBox(); });
    el.appendChild(h('div.ev-search', icon('search', 16), inp, info));
  }
  const box = h('div.ev-list');
  el.appendChild(box);
  const renderBox = () => {
    clear(box);
    const counter = { n: 0, hits: 0 };
    renderList(box, list, 0, counter);
    const info = el.querySelector('.ev-search-n');
    if (info) info.textContent = norm(query).trim() ? counter.hits + (counter.hits === 1 ? ' evento' : ' eventos') : '';
    if (norm(query).trim() && !counter.hits) box.appendChild(h('p.help.ev-nohit', 'Nada encontrado.'));
  };
  renderBox();
  el.appendChild(h('div.ev-foot', btn('Novo evento', () => addEventFlow(list), { icon: 'plus', cls: 'ghost wide' })));
}

function countEvents(list) { let n = 0; for (const e of list) { if (e.kind === 'event') n++; if (e.subs) n += countEvents(e.subs); } return n; }

/** Texto pesquisável de um bloco. */
function blockText(node, def) {
  if (!def) return node.type;
  const p = app.project;
  let t = def.label + ' ';
  for (const sg of blockSegments(def, node, p)) t += (sg.t != null ? sg.t : sg.chip || '') + ' ';
  return t;
}
function ownMatch(ev, q) {
  if (ev.kind === 'comment') return norm(ev.text).includes(q);
  if (ev.kind === 'group') return norm(ev.name).includes(q);
  for (const c of ev.conds || []) if (norm(blockText(c, CONDS[c.type])).includes(q)) return true;
  for (const a of ev.acts || []) if (norm(blockText(a, ACTS[a.type])).includes(q)) return true;
  return false;
}
function deepMatch(ev, q) {
  if (ownMatch(ev, q)) return true;
  return !!(ev.subs && ev.subs.some((x) => deepMatch(x, q)));
}

function renderList(box, list, depth, counter) {
  const q = norm(query).trim();
  list.forEach((ev, idx) => {
    if (q && !deepMatch(ev, q)) { if (ev.kind === 'event') counter.n += 1 + countEvents(ev.subs || []); else if (ev.kind === 'group') counter.n += countEvents(ev.subs || []); return; }
    if (q && ev.kind === 'event' && ownMatch(ev, q)) counter.hits++;
    if (ev.kind === 'comment') box.appendChild(renderComment(ev, list, idx));
    else if (ev.kind === 'group') box.appendChild(renderGroup(ev, list, idx, depth, counter));
    else box.appendChild(renderEvent(ev, list, idx, depth, counter));
  });
}

// ---------------------------------------------------------------- comentário
function renderComment(ev, list, idx) {
  const c = h('div.ev-comment', icon('comment', 16), h('p', ev.text || ''));
  c.addEventListener('click', async () => {
    const v = await choose('Comentário', [
      { value: 'edit', label: 'Editar texto', icon: 'edit' },
      { value: 'up', label: 'Mover para cima', icon: 'chevronUp' },
      { value: 'down', label: 'Mover para baixo', icon: 'chevronDown' },
      { value: 'del', label: 'Excluir', icon: 'trash', danger: true },
    ]);
    if (v === 'edit') { const t = await promptDlg('Comentário', ev.text, { multiline: true }); if (t != null) { ev.text = t; app.commit(); } }
    else if (v === 'up' || v === 'down') move(list, idx, v === 'up' ? -1 : 1);
    else if (v === 'del') { list.splice(idx, 1); app.commit(); }
  });
  return c;
}

// ---------------------------------------------------------------- grupo
function renderGroup(ev, list, idx, depth, counter) {
  const open = ev.open !== false || !!norm(query).trim();
  const head = h('div.ev-group-head', { class: ev.disabled ? 'off' : '' },
    icon(open ? 'chevronDown' : 'chevronRight', 18),
    icon('group', 18),
    h('b', ev.name || 'Grupo'),
    h('small', countEvents(ev.subs) + ' eventos'),
    h('div.top-sp'),
    toggle(!ev.disabled, (v) => { ev.disabled = !v; app.commit(); }),
    iconBtn('more', () => groupMenu(ev, list, idx), 'Opções'));
  head.querySelector('b').addEventListener('click', () => { ev.open = !open; app.commit(); });
  head.firstChild.addEventListener('click', () => { ev.open = !open; app.commit(); });
  const g = h('div.ev-group', { class: ev.disabled ? 'off' : '' }, head);
  if (open) {
    const inner = h('div.ev-group-body');
    renderList(inner, ev.subs, depth + 1, counter);
    inner.appendChild(btn('Evento no grupo', () => addEventFlow(ev.subs), { icon: 'plus', cls: 'ghost sm' }));
    g.appendChild(inner);
  }
  return g;
}
async function groupMenu(ev, list, idx) {
  const v = await choose('Grupo: ' + ev.name, [
    { value: 'rename', label: 'Renomear', icon: 'text' },
    { value: 'add', label: 'Adicionar evento', icon: 'plus' },
    { value: 'up', label: 'Mover para cima', icon: 'chevronUp' },
    { value: 'down', label: 'Mover para baixo', icon: 'chevronDown' },
    { value: 'ungroup', label: 'Desfazer grupo (mantém os eventos)', icon: 'layers' },
    { value: 'del', label: 'Excluir grupo e eventos', icon: 'trash', danger: true },
  ]);
  if (v === 'rename') { const n = await promptDlg('Nome do grupo', ev.name); if (n) { ev.name = n.trim().slice(0, 40); app.commit(); } }
  if (v === 'add') addEventFlow(ev.subs);
  if (v === 'up' || v === 'down') move(list, idx, v === 'up' ? -1 : 1);
  if (v === 'ungroup') { list.splice(idx, 1, ...ev.subs); app.commit(); }
  if (v === 'del' && await confirmDlg('Excluir o grupo "' + ev.name + '" com todos os eventos?', { danger: true, ok: 'Excluir' })) { list.splice(idx, 1); app.commit(); }
}

// ---------------------------------------------------------------- evento
function renderEvent(ev, list, idx, depth, counter) {
  const p = app.project;
  const num = ++counter.n;
  const q = norm(query).trim();
  const card = h('div.ev', { class: (ev.disabled ? 'off ' : '') + (ev.else ? 'else ' : '') + (q && ownMatch(ev, q) ? 'hit ' : '') });
  const head = h('div.ev-top',
    h('span.ev-num', String(num)),
    ev.else ? h('span.ev-badge.else', 'senão') : null,
    ev.mode === 'or' ? h('span.ev-badge.or', 'ou') : null,
    ev.subs && ev.subs.length ? h('button.ev-fold', { type: 'button', title: 'Mostrar/ocultar sub-eventos' }, icon(collapsed.has(ev.id) ? 'chevronRight' : 'chevronDown', 16), h('span', String(ev.subs.length))) : null,
    h('div.top-sp'),
    iconBtn('more', () => eventMenu(ev, list, idx), 'Opções do evento'));
  const fold = head.querySelector('.ev-fold');
  if (fold) fold.addEventListener('click', () => { if (collapsed.has(ev.id)) collapsed.delete(ev.id); else collapsed.add(ev.id); render(); });

  const conds = h('div.ev-conds', h('div.ev-label', icon('flag', 13), ev.else && !ev.conds.length ? 'senão' : 'quando isto acontecer'));
  if (!ev.conds.length) conds.appendChild(h('div.ev-always', icon('refresh', 16), ev.else ? 'se o evento anterior não rodou' : 'o tempo todo'));
  ev.conds.forEach((c, ci) => {
    if (ci > 0) conds.appendChild(h('div.ev-join', ev.mode === 'or' ? 'ou' : 'e'));
    conds.appendChild(blockRow(c, CONDS[c.type], () => editBlock(ev, 'cond', ci)));
  });
  conds.appendChild(h('button.ev-add', { type: 'button', onclick: () => addBlockFlow(ev, 'cond') }, icon('plus', 14), 'quando...'));

  const acts = h('div.ev-acts', h('div.ev-label', icon('play', 13), 'o jogo faz'));
  if (!ev.acts.length) acts.appendChild(h('div.ev-always', 'nada ainda: toque em "+ fazer..."'));
  ev.acts.forEach((a, ai) => acts.appendChild(blockRow(a, ACTS[a.type], () => editBlock(ev, 'act', ai))));
  acts.appendChild(h('button.ev-add', { type: 'button', onclick: () => addBlockFlow(ev, 'act') }, icon('plus', 14), 'fazer...'));

  card.append(head);
  if (ev.say) card.appendChild(h('div.ev-say', icon('edit', 13), h('span', ev.say)));
  card.append(h('div.ev-body', conds, acts));
  const wrap = h('div.ev-wrap', card);
  if (ev.subs && ev.subs.length && (!collapsed.has(ev.id) || q)) {
    const subs = h('div.ev-subs');
    renderList(subs, ev.subs, depth + 1, counter);
    wrap.appendChild(subs);
  }
  return wrap;
}

function blockRow(node, def, onClick) {
  const p = app.project;
  if (!def) return h('div.blk.bad', icon('warning', 16), 'Bloco desconhecido: ' + node.type);
  const cat = CATEGORIES[def.cat] || CATEGORIES.sys;
  const row = h('button.blk', { type: 'button', style: { '--c': cat.color } },
    h('span.blk-ic', { html: iconSvg(def.icon || cat.icon, 16) }),
    node.not ? h('span.blk-not', 'NÃO') : null,
    def.trigger ? h('span.blk-trig', { title: 'Gatilho: acontece uma vez' }, icon('flash', 12)) : null,
    h('span.blk-tx', blockSegments(def, node, p).map((s) => {
      if (s.t != null) return h('span', s.t);
      if (s.swatch) return h('span.blk-sw', { style: { background: s.swatch } });
      return h('span.blk-chip', { class: s.kind || '' }, s.thumb ? h('img', { src: s.thumb, alt: '' }) : null, s.chip);
    })));
  row.addEventListener('click', onClick);
  return row;
}

// ---- escrever o evento com as próprias palavras --------------------------
function writeFlow(list) {
  const p = app.project, sc = app.scene;
  let parsed = [];
  const ta = h('textarea.rw-in', { rows: 3, spellcheck: 'true', placeholder: 'Ex.: Toda vez que o jogador pular em cima do inimigo, ele morre' });
  const prev = h('div.rw-prev');
  const ex = h('div.rw-ex', h('small', 'Exemplos (toque para usar):'),
    ...RULE_EXAMPLES.map((t) => h('button.rw-chip', { type: 'button', onclick: () => { ta.value = ta.value.trim() ? ta.value.trim() + '\n' + t : t; update(); ta.focus(); } }, t)));
  let timer = 0;
  const update = () => {
    clear(prev);
    parsed = parseRules(p, sc, ta.value);
    if (!parsed.length) { prev.appendChild(h('p.rw-hint', 'Escreva QUANDO algo acontece e O QUE o jogo faz. Uma regra por linha.')); return; }
    for (const r of parsed) {
      const card = h('div.rw-card', { class: r.ev ? 'ok' : 'bad' }, h('div.rw-say', icon(r.ev ? 'check' : 'warning', 15), h('span', r.text)));
      if (r.ev) {
        const conds = h('div.ev-conds', h('div.ev-label', icon('flag', 13), 'quando isto acontecer'));
        r.ev.conds.forEach((c, i) => { if (i) conds.appendChild(h('div.ev-join', 'e')); conds.appendChild(blockRow(c, CONDS[c.type], () => {})); });
        const acts = h('div.ev-acts', h('div.ev-label', icon('play', 13), 'o jogo faz'));
        r.ev.acts.forEach((a) => acts.appendChild(blockRow(a, ACTS[a.type], () => {})));
        card.appendChild(h('div.ev-body', conds, acts));
      }
      for (const pr of r.problems) card.appendChild(h('div.rw-prob', pr));
      prev.appendChild(card);
    }
  };
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 250); });
  sheet({
    title: 'Escrever o que acontece', full: true, cls: 'rw',
    content: (body) => {
      body.append(h('p.rw-lead', 'Escreva do seu jeito. A Forja transforma em blocos que funcionam de verdade.'), ta, ex, prev);
      update();
      setTimeout(() => ta.focus(), 60);
    },
    actions: [{ label: 'Criar', icon: 'check', primary: true, onClick: (api) => {
      update();
      const good = parsed.filter((r) => r.ev);
      if (!good.length) { toast(parsed.length ? 'Ainda não entendi nenhuma regra. Veja as dicas em laranja.' : 'Escreva uma regra primeiro.', 'err'); return; }
      for (const r of good) { if (r.setup) r.setup(); list.push(r.ev); }
      api.close();
      app.commit();
      toast(good.length === 1 ? 'Evento criado.' : good.length + ' eventos criados.' + (good.length < parsed.length ? ' Algumas frases não foram entendidas.' : ''));
    } }],
  });
}

async function eventMenu(ev, list, idx) {
  const v = await choose('Evento', [
    { value: 'cond', label: 'Adicionar condição', icon: 'plus' },
    { value: 'act', label: 'Adicionar ação', icon: 'plus' },
    { value: 'sub', label: 'Adicionar sub-evento', icon: 'sub', desc: 'Só roda quando este evento acontece' },
    { value: 'else', label: ev.else ? 'Tirar "Senão"' : 'Transformar em "Senão"', icon: 'else', desc: 'Roda quando o evento de cima NÃO aconteceu' },
    { value: 'mode', label: ev.mode === 'or' ? 'Condições: trocar para E (todas)' : 'Condições: trocar para OU (qualquer uma)', icon: 'or' },
    { value: 'toggle', label: ev.disabled ? 'Ativar evento' : 'Desativar evento', icon: ev.disabled ? 'enable' : 'disable' },
    { value: 'dup', label: 'Duplicar', icon: 'copy' },
    { value: 'copy', label: 'Copiar', icon: 'copy' },
    clipboard && clipboard.kind === 'event' ? { value: 'paste', label: 'Colar evento abaixo', icon: 'download' } : null,
    clipboard && clipboard.kind !== 'event' ? { value: 'pasteBlk', label: clipboard.kind === 'cond' ? 'Colar condição aqui' : 'Colar ação aqui', icon: 'download' } : null,
    { value: 'up', label: 'Mover para cima', icon: 'chevronUp' },
    { value: 'down', label: 'Mover para baixo', icon: 'chevronDown' },
    { value: 'group', label: 'Colocar em um grupo', icon: 'group' },
    { value: 'del', label: 'Excluir evento', icon: 'trash', danger: true },
  ].filter(Boolean));
  switch (v) {
    case 'cond': addBlockFlow(ev, 'cond'); break;
    case 'act': addBlockFlow(ev, 'act'); break;
    case 'sub': ev.subs = ev.subs || []; collapsed.delete(ev.id); addEventFlow(ev.subs); break;
    case 'else':
      if (!ev.else && idx === 0) { toast('O "Senão" precisa de um evento antes dele'); return; }
      ev.else = !ev.else; app.commit(); break;
    case 'mode': ev.mode = ev.mode === 'or' ? 'and' : 'or'; app.commit(); break;
    case 'toggle': ev.disabled = !ev.disabled; app.commit(); break;
    case 'dup': list.splice(idx + 1, 0, reId(clone(ev))); app.commit(); break;
    case 'copy': clipboard = { kind: 'event', data: clone(ev) }; toast('Evento copiado'); render(); break;
    case 'paste': pasteEvent(list, idx + 1); break;
    case 'pasteBlk': {
      const b = clone(clipboard.data); b.id = uid(clipboard.kind === 'cond' ? 'c' : 'a');
      (clipboard.kind === 'cond' ? ev.conds : ev.acts).push(b); app.commit(); break;
    }
    case 'up': case 'down': move(list, idx, v === 'up' ? -1 : 1); break;
    case 'group': { const n = await promptDlg('Nome do grupo', 'Grupo'); if (n) { list.splice(idx, 1, newGroup(n.trim().slice(0, 40), [ev])); app.commit(); } break; }
    case 'del':
      if (ev.conds.length + ev.acts.length > 1 && !(await confirmDlg('Excluir este evento' + (ev.subs?.length ? ' e seus sub-eventos' : '') + '?', { danger: true, ok: 'Excluir' }))) return;
      list.splice(idx, 1); app.commit(); break;
    default: break;
  }
}

function reId(ev) {
  ev.id = uid('ev');
  for (const c of ev.conds || []) c.id = uid('c');
  for (const a of ev.acts || []) a.id = uid('a');
  for (const s of ev.subs || []) reId(s);
  return ev;
}
function pasteEvent(list, at) {
  if (!clipboard || clipboard.kind !== 'event') return;
  list.splice(at, 0, reId(clone(clipboard.data)));
  app.commit();
}
function move(list, idx, d) {
  const j = idx + d;
  if (j < 0 || j >= list.length) return;
  const [x] = list.splice(idx, 1);
  list.splice(j, 0, x);
  app.commit();
}
function addTop(kind) {
  const list = evList();
  if (kind === 'comment') promptDlg('Comentário', '', { multiline: true, placeholder: 'Anote o que estes eventos fazem' }).then((t) => { if (t) { list.push(newComment(t)); app.commit(); } });
  else promptDlg('Nome do grupo', 'Grupo').then((n) => { if (n) { list.push(newGroup(n.trim().slice(0, 40), [])); app.commit(); } });
}

// ---------------------------------------------------------------- adicionar
/** Cria um evento novo: escolhe a primeira condição e já abre. */
async function addEventFlow(list) {
  const c = await pickBlock('cond');
  if (c === null) return;
  const ev = newEvent(c ? [c] : [], []);
  list.push(ev);
  app.commit();
  // em seguida, a primeira ação
  setTimeout(async () => {
    const a = await pickBlock('act');
    if (a) { ev.acts.push(a); app.commit(); }
  }, 120);
}

async function addBlockFlow(ev, kind) {
  const b = await pickBlock(kind);
  if (!b) return;
  (kind === 'cond' ? ev.conds : ev.acts).push(b);
  app.commit();
}

/**
 * Seletor de bloco em 3 passos: (1) categoria ou objeto, (2) bloco, (3) parâmetros.
 * Retorna o nó criado, '' (evento sem condição, só para cond) ou null.
 */
function pickBlock(kind) {
  const table = kind === 'cond' ? CONDS : ACTS;
  const p = app.project;
  return new Promise((resolve) => {
    let res = null;
    sheet({
      title: kind === 'cond' ? 'QUANDO... (condição)' : 'FAÇA... (ação)',
      full: true,
      onClose: () => resolve(res),
      content(body, api) {
        const step1 = () => {
          clear(body);
          api.setTitle(kind === 'cond' ? 'Nova condição' : 'Nova ação');
          const gen = h('div.cat-grid');
          for (const [id, cat] of Object.entries(CATEGORIES)) {
            const n = globalBlocks(table, id).length;
            if (!n) continue;
            const b = h('button.cat-it', { type: 'button', style: { '--c': cat.color } }, h('span.cat-ic', { html: iconSvg(cat.icon, 24) }), h('b', cat.label), h('small', n + (n === 1 ? ' bloco' : ' blocos')));
            b.addEventListener('click', () => step2({ cat: id }));
            gen.appendChild(b);
          }
          const fav = kind === 'cond' ? FAV_CONDS : FAV_ACTS;
          const fg = h('div.fav-grid');
          for (const [type, txt] of fav) {
            const d = table[type];
            if (!d) continue;
            const cat = CATEGORIES[d.cat] || CATEGORIES.sys;
            const b = h('button.fav-it', { type: 'button', style: { '--c': cat.color } }, h('span.fav-ic', { html: iconSvg(d.icon || cat.icon, 22) }), h('span', txt));
            b.addEventListener('click', () => {
              // blocos de objeto: escolhe o objeto primeiro
              if (d.scope === 'object' || d.objectCond) {
                const objs = objList(p).filter((o) => blocksForObject(table, o).includes(d));
                if (!objs.length) { toast('Crie um objeto primeiro'); return; }
                pickObject(p, { title: 'Com qual objeto?', filter: (o) => objs.includes(o) }).then((id) => { if (id) step3(d, p.objects[id]); });
              } else step3(d, null);
            });
            fg.appendChild(b);
          }
          body.append(h('h3', 'Mais usados'), fg, h('h3', 'Todos os blocos'), gen);
          const objs = objList(p);
          if (objs.length) {
            const og = h('div.cat-grid.objs');
            for (const o of objs) {
              const n = blocksForObject(table, o).length;
              if (!n) continue;
              const t = objThumb(p, o);
              const b = h('button.cat-it.obj', { type: 'button' }, h('span.cat-th', t ? h('img', { src: t, alt: '' }) : h('span', { html: iconSvg('cube', 24) })), h('b', o.name), h('small', n + ' blocos'));
              b.addEventListener('click', () => step2({ obj: o }));
              og.appendChild(b);
            }
            body.append(h('h3', 'Objetos'), og);
          }
          if (kind === 'cond') {
            body.appendChild(btn('Sem condição (roda sempre)', () => { res = ''; api.close(); }, { icon: 'refresh', cls: 'ghost wide' }));
          }
          if (clipboard && clipboard.kind === kind) {
            body.appendChild(btn(kind === 'cond' ? 'Colar condição copiada' : 'Colar ação copiada', () => { const b = clone(clipboard.data); b.id = uid(kind === 'cond' ? 'c' : 'a'); res = b; api.close(); }, { icon: 'download', cls: 'ghost wide' }));
          }
        };
        const step2 = (sel) => {
          clear(body);
          const defs = sel.obj ? blocksForObject(table, sel.obj) : globalBlocks(table, sel.cat);
          api.setTitle(sel.obj ? sel.obj.name : CATEGORIES[sel.cat].label);
          body.appendChild(btn('Voltar', step1, { icon: 'back', cls: 'ghost sm' }));
          // agrupa por categoria (objetos têm blocos de várias)
          const byCat = {};
          for (const d of defs) (byCat[d.cat] = byCat[d.cat] || []).push(d);
          for (const [cid, list] of Object.entries(byCat)) {
            const cat = CATEGORIES[cid] || CATEGORIES.sys;
            body.appendChild(h('h3', { style: { color: cat.color } }, cid === 'beh' ? 'Comportamentos' : cat.label));
            const l = h('div.blk-list');
            for (const d of list) {
              const b = h('button.blk-pick', { type: 'button', style: { '--c': (CATEGORIES[d.cat] || cat).color } },
                h('span.blk-ic', { html: iconSvg(d.icon || cat.icon, 20) }),
                h('span.blk-pick-tx', h('b', d.label, d.trigger ? h('span.trig-tag', 'gatilho') : null, d.behavior ? h('span.beh-tag', BEHAVIORS[d.behavior]?.label || '') : null), d.help ? h('small', d.help) : null));
              b.addEventListener('click', () => step3(d, sel.obj));
              l.appendChild(b);
            }
            body.appendChild(l);
          }
        };
        const step3 = (def, obj) => {
          const node = kind === 'cond' ? newCond(def.type, obj ? obj.id : null, blockDefaults(def)) : newAct(def.type, obj ? obj.id : null, blockDefaults(def));
          smartDefaults(def, node, obj);
          const visible = def.params.filter((x) => !x.hidden);
          if (!visible.length) { res = node; api.close(); return; }
          clear(body);
          api.setTitle(def.label);
          body.appendChild(btn('Voltar', () => step2(obj ? { obj } : { cat: def.cat }), { icon: 'back', cls: 'ghost sm' }));
          const pv = h('div.blk-preview');
          const upd = () => { clear(pv); pv.appendChild(blockRow(node, def, () => {})); };
          upd();
          body.append(pv, def.help ? h('p.help', def.help) : null);
          body.appendChild(paramsForm(def.params, node.params, { project: p, obj, scene: app.scene }, upd));
          body.appendChild(btn(kind === 'cond' ? 'Adicionar condição' : 'Adicionar ação', () => {
            for (const prm of def.params) if (prm.type === 'var' && node.params[prm.id] && !p.globals.some((g) => g.name === node.params[prm.id])) ensureVar(p, node.params[prm.id], 0);
            res = node; api.close();
          }, { icon: 'check', cls: 'primary wide' }));
        };
        step1();
      },
    });
  });
}

/** Preenche parâmetros óbvios (ex.: colide com -> o jogador ou o primeiro inimigo). */
function smartDefaults(def, node, obj) {
  const p = app.project;
  for (const prm of def.params) {
    if (prm.type === 'object' && !node.params[prm.id]) {
      const cand = objList(p).find((o) => o !== obj && o.kind === 'sprite');
      if (cand) node.params[prm.id] = cand.id;
    }
    if (prm.type === 'var' && !node.params[prm.id] && p.globals.length) node.params[prm.id] = p.globals[0].name;
    if (prm.type === 'scene' && !node.params[prm.id]) node.params[prm.id] = p.scenes.find((s) => s.id !== app.sceneId)?.id || app.sceneId;
    if (prm.type === 'sound' && !node.params[prm.id]) { const s = Object.values(p.sounds).find((x) => x.kind !== 'music'); if (s) node.params[prm.id] = s.id; }
    if (prm.type === 'music' && !node.params[prm.id]) { const s = Object.values(p.sounds).find((x) => x.kind === 'music'); if (s) node.params[prm.id] = s.id; }
    if (prm.type === 'anim' && !node.params[prm.id] && obj && obj.image) { const im = p.images[obj.image]; if (im) node.params[prm.id] = im.anims[0]?.name || ''; }
    if (prm.type === 'behavior' && !node.params[prm.id] && obj) node.params[prm.id] = (def.behavior || obj.behaviors[0]?.type || '');
    if (prm.type === 'ivar' && !node.params[prm.id] && obj && obj.vars.length) node.params[prm.id] = obj.vars[0].name;
  }
}

// ---------------------------------------------------------------- editar bloco
function editBlock(ev, kind, i) {
  const list = kind === 'cond' ? ev.conds : ev.acts;
  const node = list[i];
  const def = (kind === 'cond' ? CONDS : ACTS)[node.type];
  const p = app.project;
  if (!def) { list.splice(i, 1); app.commit(); return; }
  const obj = node.obj ? p.objects[node.obj] : null;
  sheet({
    title: def.label,
    onClose: () => app.commit(),
    content(body, api) {
      const pv = h('div.blk-preview');
      const upd = () => { clear(pv); pv.appendChild(blockRow(node, def, () => {})); };
      upd();
      body.append(pv, def.help ? h('p.help', def.help) : null);
      if (def.scope === 'object') {
        const ob = h('button.pick', { type: 'button' }, obj && objThumb(p, obj) ? h('img', { src: objThumb(p, obj), alt: '' }) : icon('cube', 18), h('span', obj ? obj.name : '?'), icon('chevronDown', 16));
        ob.addEventListener('click', async () => {
          const allowed = (o) => blocksForObject(kind === 'cond' ? CONDS : ACTS, o).some((d) => d.type === node.type);
          const v = await pickObject(p, { current: node.obj, filter: allowed, title: 'Qual objeto?' });
          if (v) { node.obj = v; api.close(); app.commit(); editBlock(ev, kind, i); }
        });
        body.appendChild(h('div.field', h('span.fl', 'Objeto'), ob));
      }
      body.appendChild(paramsForm(def.params, node.params, { project: p, obj, scene: app.scene }, upd));
      if (kind === 'cond' && !def.trigger && !def.loop) body.appendChild(h('div.tgl-row', h('span', 'Inverter (NÃO)'), toggle(!!node.not, (v) => { node.not = v; upd(); })));
      body.appendChild(h('div.btn-row',
        iconBtn('chevronUp', () => { if (i > 0) { list.splice(i, 1); list.splice(i - 1, 0, node); api.close(); } }, 'Subir'),
        iconBtn('chevronDown', () => { if (i < list.length - 1) { list.splice(i, 1); list.splice(i + 1, 0, node); api.close(); } }, 'Descer'),
        btn('Copiar', () => { clipboard = { kind, data: clone(node) }; toast('Bloco copiado'); }, { icon: 'copy', cls: 'ghost' }),
        btn('Duplicar', () => { const c = clone(node); c.id = uid(kind === 'cond' ? 'c' : 'a'); list.splice(i + 1, 0, c); api.close(); }, { icon: 'copy', cls: 'ghost' }),
        btn('Excluir', () => { list.splice(i, 1); api.close(); app.commit(); }, { icon: 'trash', cls: 'danger' })));
    },
    actions: [{ label: 'Pronto', primary: true, icon: 'check', onClick: (s) => s.close() }],
  });
}

const EV = { mount, render };
registerPanel('events', EV);
export function setEventScope(s) { scope = s; }
