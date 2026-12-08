// =============================================================================
// editor/objects.js — Aba OBJETOS: biblioteca de itens prontos, lista de
// objetos e o editor de cada objeto (aparência, comportamentos, variáveis,
// caixa de colisão).
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, textInput, numberInput, toggle, select, segmented, colorSwatch, pickFile, readAsDataURL } from './ui.js';
import { app, registerPanel } from './app.js';
import { BEHAVIORS, behaviorDefaults, BUTTON_KEYS } from '../runtime/catalog.js';
import { BUTTON_ICONS } from '../runtime/render.js';
import { LIBRARY, LIBRARY_CATEGORIES, addFromLibrary, pixelScale, findPlayer } from '../assets/library.js';
import { SPRITES, ART_CATEGORIES, renderSprite } from '../assets/art.js';
import { addObject, addImage, objList, objThumb, deleteObject, duplicateObject, cleanObjName, walkEvents } from '../core/project.js';
import { paramsForm, kindIcon } from './params.js';
import { openPixelEditor } from './pixel.js';
import { loadImage, uid, uniqueName } from '../core/util.js';
import { iconSvg } from './icons.js';
import { removeBackground, checker } from './bgremove.js';
import { mediaKind, decodeMedia, sniffKind, prepareVideo } from './media.js';
import { findKey, applyKey, KEY_STRENGTH } from '../runtime/chroma.js';
import { lazySrc } from './lazy.js';
import { ENTER_EFFECTS } from '../runtime/motion.js';
import { pointsCard } from './points.js';
import { artStyle } from '../assets/pix.js';
import { IDENTITIES, matchIdentity, applyIdentity } from '../assets/identity.js';
import { understandActions, applyActions, ACTION_EXAMPLES } from '../assets/actions.js';

let current = null; // id do objeto aberto

// ---------------------------------------------------------------- painel
function mount(el) { el.classList.add('scroll'); }
function render() {
  const el = clear(OB.el);
  if (current && !app.project.objects[current]) current = null;
  if (current) return renderDetail(el, app.project.objects[current]);
  const p = app.project;
  const head = h('div.panel-head', h('h2', 'Objetos'), h('div.top-sp'), btn('Adicionar', async () => { const o = await addObjectDialog(); if (o) openObject(o.id); }, { icon: 'plus', cls: 'primary' }));
  el.appendChild(head);
  const list = objList(p);
  if (!list.length) {
    el.appendChild(h('div.empty', icon('cube', 32), h('p', 'Nenhum objeto.')));
    return;
  }
  const grid = h('div.obj-grid');
  for (const o of list) {
    const t = objThumb(p, o);
    const uses = p.scenes.reduce((n, s) => n + s.instances.filter((i) => i.obj === o.id).length, 0);
    const card = h('button.obj-card', { type: 'button' },
      h('div.obj-th', t ? h('img', { src: t, alt: '' }) : kindPreview(o)),
      h('b', o.name));
    void uses;
    card.addEventListener('click', () => openObject(o.id));
    grid.appendChild(card);
  }
  el.appendChild(grid);
}

const kindName = (k) => ({ sprite: 'Sprite', text: 'Texto', shape: 'Forma', tiled: 'Fundo repetido', joystick: 'Analógico', button: 'Botão', bar: 'Barra' }[k] || k);
function kindPreview(o) {
  if (o.kind === 'shape') return h('div.shape-pv', { style: { background: o.props.color || '#888', borderRadius: o.props.shape === 'circle' ? '50%' : '4px' } });
  if (o.kind === 'text') return h('div.text-pv', { style: { color: o.props.color || '#fff' } }, 'Aa');
  if (o.kind === 'button') return h('div.btn-pv', { style: { background: o.props.color || '#ff8a3d', borderRadius: o.props.square ? '10px' : '50%' } }, o.props.label || '');
  return icon(kindIcon(o.kind), 34);
}

export function openObject(id) {
  current = id;
  if (app.tab === 'objects') render();
}

// ---------------------------------------------------------------- movimento
/** Card "Movimento": efeito de início e animação por keyframes. */
function motionCard(o, ch) {
  const card = h('section.card', h('h3', 'Efeito de início'));
  const body = h('div');
  card.appendChild(body);
  const paint = () => {
    const en = o.props.enter || null;
    const type = en ? en.type : 'none';
    body.replaceChildren(
      field('Como aparece', select(type, ENTER_EFFECTS, (v) => {
        if (v === 'none') delete o.props.enter;
        else o.props.enter = { type: v, dur: en ? en.dur : 0.6, delay: en ? en.delay : 0 };
        ch(); paint();
      }), 'Toda vez que a cena começar (ou o objeto for criado), ele aparece assim.'),
      type !== 'none' ? h('div.row2',
        field('Duração (s)', numberInput(en.dur ?? 0.6, (v) => { o.props.enter.dur = Math.max(0.1, v); ch(); }, { min: 0.1, max: 10, step: 0.1 })),
        field('Esperar antes (s)', numberInput(en.delay ?? 0, (v) => { o.props.enter.delay = Math.max(0, v); ch(); }, { min: 0, max: 30, step: 0.5 }))) : null,
      h('p.help', 'Para fazer o objeto andar pela cena com keyframes: na aba Cena, toque no objeto e depois no botão Movimento.'));
  };
  paint();
  return card;
}

// ---------------------------------------------------------------- detalhe
function renderDetail(el, o) {
  const p = app.project;
  const ch = (rerender = false) => { app.commit({ render: rerender }); };
  const t = objThumb(p, o);
  const head = h('div.panel-head',
    iconBtn('back', () => { current = null; render(); }, 'Voltar'),
    h('div.obj-head-th', t ? h('img', { src: t, alt: '' }) : kindPreview(o)),
    h('div.obj-head-tx', h('b', o.name), h('small', kindName(o.kind))),
    h('div.top-sp'),
    iconBtn('more', () => objectMenu(o), 'Opções'));
  head.querySelector('.obj-head-tx').addEventListener('click', () => renameObject(o));
  el.appendChild(head);

  // ---- aparência
  const look = h('section.card', h('h3', icon('palette', 18), 'Aparência'));
  if (o.kind === 'sprite' || o.kind === 'tiled') {
    const im = o.image ? p.images[o.image] : null;
    const anims = h('div.anim-list');
    if (im) {
      im.anims.forEach((a, idx) => {
        const row = h('div.anim-row',
          h('img.anim-th', { src: a.frames[0], alt: '' }),
          h('div.anim-tx', h('b', a.name), h('small', a.vid || (idx === 0 && im.video) ? 'vídeo' + (a.loop ? ' · repete' : '') : `${a.frames.length} quadro(s) · ${a.fps} qps${a.loop ? ' · repete' : ''}`)),
          iconBtn('edit', () => editDrawing(o, idx), 'Desenhar'),
          iconBtn('more', () => animMenu(o, im, idx), 'Opções'));
        anims.appendChild(row);
      });
    }
    look.append(
      h('div.btn-row',
        btn('Desenhar', () => editDrawing(o, 0), { icon: 'brush', cls: 'primary' }),
        btn('Trocar desenho', () => changeArt(o), { icon: 'image', cls: 'ghost' }),
        btn('Importar imagem, GIF ou vídeo', () => importArt(o), { icon: 'upload', cls: 'ghost' })),
      im ? h('h4', 'Animações') : null, anims,
      im ? btn('Nova animação', async () => {
        const n = await promptDlg('Nome da animação', '', { placeholder: 'ex.: andar, pular, atacar', help: 'Nomes automáticos: parado, andar, pular, cair (usados pelos comportamentos Plataforma e 8 Direções).' });
        if (!n) return;
        const how = await choose('Como fazer a animação "' + n.trim().slice(0, 20) + '"?', [
          { value: 'import', icon: 'upload', label: 'Importar imagem, GIF ou vídeo', desc: 'Ex.: um vídeo da planta atirando.' },
          { value: 'draw', icon: 'brush', label: 'Desenhar', desc: 'Abre o editor de desenho.' },
        ]);
        if (!how) return;
        im.anims.push({ name: n.trim().slice(0, 20), fps: 8, loop: true, frames: [im.anims[0].frames[0]] });
        const ni = im.anims.length - 1;
        if (how === 'draw') { ch(true); editDrawing(o, ni); return; }
        const ok = await importArt(o, ni);
        if (!ok) { im.anims.splice(ni, 1); }
        ch(true);
      }, { icon: 'plus', cls: 'ghost wide' }) : null);
    if (o.kind === 'tiled') look.append(field('Escala do padrão', numberInput(o.props.tileScale || 1, (v) => { o.props.tileScale = Math.max(1, v); ch(); }, { min: 1, max: 8 })));
  } else if (o.kind === 'text') {
    look.append(
      field('Texto', textInput(o.props.text || '', (v) => { o.props.text = v; ch(); }), 'Use {variavel} para mostrar valores, ex.: Pontos: {pontos}'),
      h('div.row2', field('Tamanho', numberInput(o.props.size || 16, (v) => { o.props.size = Math.max(6, v); ch(); }, { min: 6, max: 200, step: 2 })), field('Cor', colorSwatch(o.props.color || '#ffffff', (v) => { o.props.color = v; ch(); }))),
      field('Fonte', segmented(o.props.font || 'pixel', [{ value: 'pixel', label: 'Pixel' }, { value: 'sans', label: 'Normal' }, { value: 'serif', label: 'Serifa' }, { value: 'mono', label: 'Mono' }], (v) => { o.props.font = v; ch(); })),
      field('Alinhamento', segmented(o.props.align || 'center', [{ value: 'left', label: 'Esquerda' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Direita' }], (v) => { o.props.align = v; ch(); })),
      h('div.tgl-row', h('span', 'Contorno'), toggle(!!o.props.outline, (v) => { o.props.outline = v ? '#1a1423' : null; ch(true); })),
      o.props.outline ? field('Cor do contorno', colorSwatch(o.props.outline, (v) => { o.props.outline = v; ch(); })) : null,
      h('div.tgl-row', h('span', 'Sombra'), toggle(!!o.props.shadow, (v) => { o.props.shadow = v; ch(); })));
  } else if (o.kind === 'shape') {
    look.append(
      field('Forma', segmented(o.props.shape || 'rect', [{ value: 'rect', label: 'Retângulo', icon: 'rect' }, { value: 'circle', label: 'Círculo', icon: 'circle' }], (v) => { o.props.shape = v; ch(); })),
      field('Cor', colorSwatch(o.props.color || '#4ade80', (v) => { o.props.color = v; ch(); }, { alpha: true })),
      h('div.tgl-row', h('span', 'Borda'), toggle(!!o.props.stroke, (v) => { o.props.stroke = v ? '#ffffff' : null; ch(true); })),
      o.props.stroke ? h('div.row2', field('Cor da borda', colorSwatch(o.props.stroke, (v) => { o.props.stroke = v; ch(); })), field('Espessura', numberInput(o.props.strokeW || 2, (v) => { o.props.strokeW = v; ch(); }, { min: 1, max: 20 }))) : null);
  } else if (o.kind === 'joystick') {
    look.append(
      field('Cor', colorSwatch(o.props.color || '#ffffff', (v) => { o.props.color = v; ch(); })),
      field('Direções', segmented(o.props.mode || 'all', [{ value: 'all', label: 'Todas' }, { value: 'horizontal', label: 'Horizontal' }, { value: 'vertical', label: 'Vertical' }], (v) => { o.props.mode = v; ch(); })),
      h('div.tgl-row', h('span', 'Flutuante (aparece onde tocar, na metade esquerda)'), toggle(!!o.props.floating, (v) => { o.props.floating = v; ch(); })),
      h('p.help', 'Move objetos com Plataforma ou 8 direções.'));
  } else if (o.kind === 'button') {
    look.append(
      field('Tecla do botão', select(o.props.key || '', [{ value: '', label: 'Nenhuma (só eventos de toque)' }, ...BUTTON_KEYS], (v) => { o.props.key = v; ch(); }), 'A = pular (Plataforma). B, C, D: use o bloco "Botão pressionado" nos eventos.'),
      h('div.row2', field('Ícone', select(o.props.icon || 'none', BUTTON_ICONS, (v) => { o.props.icon = v; ch(); })), field('Cor', colorSwatch(o.props.color || '#ff8a3d', (v) => { o.props.color = v; ch(); }))),
      field('Texto', textInput(o.props.label || '', (v) => { o.props.label = v; ch(); })),
      h('div.tgl-row', h('span', 'Quadrado (senão redondo)'), toggle(!!o.props.square, (v) => { o.props.square = v; ch(); })));
  } else if (o.kind === 'bar') {
    look.append(
      field('Estilo', segmented(o.props.style || 'bar', [{ value: 'bar', label: 'Barra' }, { value: 'hearts', label: 'Corações' }], (v) => { o.props.style = v; ch(); })),
      h('div.row2', field('Valor (variável ou fórmula)', textInput(o.props.value || '', (v) => { o.props.value = v; ch(); })), field('Máximo', textInput(o.props.max || '100', (v) => { o.props.max = v; ch(); }))),
      h('div.row2', field('Cor', colorSwatch(o.props.color || '#2fc28a', (v) => { o.props.color = v; ch(); })), field('Fundo', colorSwatch(o.props.bg || '#00000088', (v) => { o.props.bg = v; ch(); }, { alpha: true }))));
  }
  look.append(
    h('div.row2',
      field('Largura padrão', numberInput(o.w, (v) => { o.w = Math.max(1, v); ch(); }, { min: 1, step: 8 })),
      field('Altura padrão', numberInput(o.h, (v) => { o.h = Math.max(1, v); ch(); }, { min: 1, step: 8 }))),
    o.kind !== 'joystick' && o.kind !== 'button' ? h('div.tgl-row', h('span', 'Invisível no jogo'), toggle(!!o.props.hidden, (v) => { o.props.hidden = v; ch(); })) : null);
  el.appendChild(look);
  if (o.kind !== 'joystick' && o.kind !== 'button') el.appendChild(motionCard(o, ch));
  if (o.kind === 'sprite' || o.kind === 'shape' || o.kind === 'tiled') el.appendChild(pointsCard(p, o, ch));

  // ---- comportamentos
  if (o.kind !== 'joystick' && o.kind !== 'button') {
    const bs = h('section.card', h('h3', 'Comportamentos'));
    bs.appendChild(identitySummary(o));
    o.behaviors.forEach((b, idx) => {
      const def = BEHAVIORS[b.type];
      if (!def) return;
      const body = h('div.beh-body');
      const card = h('div.beh', { class: b.enabled === false ? 'off' : '' },
        h('div.beh-head',
          h('span.beh-ic', h('span', { html: iconSvg(def.icon || 'magic', 20) })),
          h('div.beh-tx', h('b', def.label), h('small', def.desc || '')),
          toggle(b.enabled !== false, (v) => { b.enabled = v; card.classList.toggle('off', !v); ch(); }),
          iconBtn('chevronDown', () => card.classList.toggle('open'), 'Configurar'),
          iconBtn('trash', async () => { if (await confirmDlg(`Remover "${def.label}" de ${o.name}?`, { danger: true, ok: 'Remover' })) { o.behaviors.splice(idx, 1); ch(true); } }, 'Remover')),
        body);
      card.querySelector('.beh-tx').addEventListener('click', () => card.classList.toggle('open'));
      const values = { ...behaviorDefaults(b.type), ...b.params };
      body.appendChild(paramsForm(def.params, values, { project: p, obj: o, scene: app.scene }, (id, v) => { b.params[id] = v; ch(); }));
      bs.appendChild(card);
    });
    bs.appendChild(doesBox(o, p));
    bs.appendChild(btn('Adicionar comportamento', () => addBehavior(o), { icon: 'plus', cls: 'primary wide' }));
    el.appendChild(bs);
  }

  // ---- variáveis
  const vs = h('section.card', h('h3', 'Variáveis de instância'));
  o.vars.forEach((v, idx) => {
    vs.appendChild(h('div.var-row',
      textInput(v.name, (nv) => { const n = nv.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, ''); if (n) { renameIVar(o, v.name, n); v.name = n; ch(); } }),
      textInput(String(v.value), (val) => { const n = Number(val.replace(',', '.')); v.value = val.trim() !== '' && !isNaN(n) ? n : val; ch(); }, { placeholder: 'valor' }),
      iconBtn('trash', () => { o.vars.splice(idx, 1); ch(true); }, 'Remover')));
  });
  vs.appendChild(btn('Nova variável', async () => {
    const n = await promptDlg('Nome da variável', '', { placeholder: 'ex.: vida, velocidade, tipo' });
    if (!n) return;
    const name = n.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
    if (!name || o.vars.some((x) => x.name.toLowerCase() === name.toLowerCase())) return;
    o.vars.push({ name, value: 0 });
    ch(true);
  }, { icon: 'plus', cls: 'ghost wide' }));
  el.appendChild(vs);

  // ---- colisão
  if (o.kind === 'sprite' || o.kind === 'tiled' || o.kind === 'shape' || o.kind === 'text') el.appendChild(collisionCard(o, ch));

  el.appendChild(h('div.btn-row.end',
    btn('Colocar na cena', () => { app.objSel = o.id; app.showTab('scene'); import('./scene.js').then((m) => m.placeNew(o)); }, { icon: 'scene', cls: 'primary' })));
}

function renameIVar(o, from, to) {
  for (const s of app.project.scenes) for (const i of s.instances) if (i.obj === o.id && i.vars && from in i.vars) { i.vars[to] = i.vars[from]; delete i.vars[from]; }
}

async function renameObject(o) {
  const n = await promptDlg('Nome do objeto', o.name, { help: 'O nome é usado nas fórmulas, ex.: ' + o.name + '.x' });
  if (!n || !n.trim()) return;
  const clean = cleanObjName(n);
  const taken = Object.values(app.project.objects).some((x) => x !== o && x.name.toLowerCase() === clean.toLowerCase());
  const nn = taken ? uniqueName(clean, Object.values(app.project.objects).map((x) => x.name)) : clean;
  const old = o.name;
  o.name = nn;
  // atualiza fórmulas que usam o nome antigo (Velho.x -> Novo.x)
  const re = new RegExp('(^|[^\\p{L}\\p{N}_.])' + old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.', 'gu');
  for (const s of app.project.scenes) walkEvents(s.events, (ev) => {
    for (const x of [...(ev.conds || []), ...(ev.acts || [])]) for (const k of Object.keys(x.params || {})) if (typeof x.params[k] === 'string') x.params[k] = x.params[k].replace(re, '$1' + nn + '.');
  });
  app.commit();
}

async function objectMenu(o) {
  const v = await choose(o.name, [
    { value: 'rename', label: 'Renomear', icon: 'text' },
    { value: 'dup', label: 'Duplicar objeto', icon: 'copy', desc: 'Cria outro tipo de objeto igual, com desenho próprio' },
    { value: 'icon', label: 'Usar como ícone do jogo', icon: 'star' },
    { value: 'del', label: 'Excluir objeto', icon: 'trash', danger: true, desc: 'Remove também da cena e dos eventos' },
  ]);
  if (v === 'rename') renameObject(o);
  if (v === 'dup') { const n = duplicateObject(app.project, o.id); app.commit({ render: false }); openObject(n.id); }
  if (v === 'icon') { app.project.settings.icon = o.id; app.project.settings.iconImage = null; app.commit(); toast('Ícone do jogo atualizado'); }
  if (v === 'del') {
    const uses = app.project.scenes.reduce((n, s) => n + s.instances.filter((i) => i.obj === o.id).length, 0);
    if (await confirmDlg(`Excluir "${o.name}"? ${uses ? uses + ' cópia(s) na cena e ' : ''}os blocos que usam ele serão removidos.`, { danger: true, ok: 'Excluir' })) {
      deleteObject(app.project, o.id);
      current = null;
      if (app.objSel === o.id) app.objSel = null;
      app.commit();
    }
  }
}

async function animMenu(o, im, idx) {
  const a = im.anims[idx];
  const v = await choose('Animação: ' + a.name, [
    { value: 'rename', label: 'Renomear', icon: 'text' },
    { value: 'fps', label: 'Velocidade: ' + a.fps + ' quadros por segundo', icon: 'speed' },
    { value: 'loop', label: a.loop ? 'Repetir: sim' : 'Repetir: não', icon: 'repeat' },
    { value: 'first', label: 'Usar como animação inicial', icon: 'flag' },
    { value: 'dup', label: 'Duplicar', icon: 'copy' },
    { value: 'del', label: 'Excluir', icon: 'trash', danger: true },
  ]);
  if (v === 'rename') { const n = await promptDlg('Nome', a.name); if (n) a.name = n.trim().slice(0, 20); }
  if (v === 'fps') { const n = await promptDlg('Quadros por segundo (1 a 60)', String(a.fps)); if (n && !isNaN(+n)) a.fps = Math.max(1, Math.min(60, +n)); }
  if (v === 'loop') a.loop = !a.loop;
  if (v === 'first') { im.anims.splice(idx, 1); im.anims.unshift(a); o.props.anim = a.name; }
  if (v === 'dup') im.anims.splice(idx + 1, 0, { ...a, name: a.name + '2', frames: a.frames.slice() });
  if (v === 'del') { if (im.anims.length <= 1) { toast('Precisa de pelo menos uma animação'); return; } im.anims.splice(idx, 1); }
  if (v) app.commit();
}

function editDrawing(o, animIdx) {
  const p = app.project;
  if (!o.image || !p.images[o.image]) {
    const s = 16;
    const c = document.createElement('canvas'); c.width = s; c.height = s;
    o.image = addImage(p, { name: o.name, w: s, h: s, anims: [{ name: 'padrao', fps: 8, loop: true, frames: [c.toDataURL()] }] });
  }
  // imagens compartilhadas entre objetos: copia antes de editar
  const shared = Object.values(p.objects).some((x) => x !== o && x.image === o.image);
  if (shared) {
    const im = JSON.parse(JSON.stringify(p.images[o.image]));
    im.id = undefined;
    o.image = addImage(p, im);
  }
  openPixelEditor(p, o.image, {
    anim: animIdx,
    title: o.name,
    onSave: (res) => {
      // ajusta o tamanho do objeto se a tela do desenho mudou
      if (res && res.resized) {
        const k = o.kind === 'tiled' ? 1 : pixelScale(p);
        o.w = res.w * k; o.h = res.h * k;
      }
      app.commit();
    },
  });
}

// ---------------------------------------------------------------- arte
async function changeArt(o) {
  const key = await pickArt();
  if (!key) return;
  const r = renderSprite(key);
  const p = app.project;
  o.image = addImage(p, { name: o.name, w: r.w, h: r.h, anims: r.anims.map((a) => ({ ...a, frames: a.frames.slice() })) });
  const k = o.kind === 'tiled' ? pixelScale(p) * 4 : pixelScale(p);
  o.w = r.w * k; o.h = r.h * k;
  app.commit();
}

function pickArt() {
  return new Promise((resolve) => {
    let res = null;
    sheet({
      title: 'Escolha um desenho',
      full: true,
      onClose: () => resolve(res),
      content(body, api) {
        for (const cat of ART_CATEGORIES) {
          const keys = Object.keys(SPRITES).filter((k) => SPRITES[k].cat === cat.id);
          if (!keys.length) continue;
          body.appendChild(h('h3', cat.label));
          const g = h('div.lib-grid');
          for (const k of keys) {
            const img = h('img', { alt: '' });
            lazySrc(img, 'sp|' + k + '|' + artStyle(), () => renderSprite(k).anims[0].frames[0]);
            const b = h('button.lib-it', { type: 'button' }, h('div.lib-th', img), h('b', SPRITES[k].name));
            b.addEventListener('click', () => { res = k; api.close(); });
            g.appendChild(b);
          }
          body.appendChild(g);
        }
      },
    });
  });
}

/**
 * Em qual animação entra o que vai ser importado? Com 2 ou mais animações, pergunta.
 * Devolve o índice, -1 (troca tudo: objeto sem animações ou com uma só) ou null (cancelou).
 */
async function pickTargetAnim(o) {
  const im = o.image ? app.project.images[o.image] : null;
  if (!im || !im.anims || im.anims.length < 2) return -1;
  const v = await choose('Em qual animação?', im.anims.map((a, i) => ({
    value: String(i), label: a.name, desc: a.vid || (i === 0 && im.video) ? 'Tem vídeo (vai ser trocado)' : a.frames.length + ' quadro(s)',
  })));
  return v == null ? null : +v;
}
/** A animação idx de o (ou null se é para trocar a imagem toda). */
function targetAnim(o, idx) {
  if (idx == null || idx < 0) return null;
  const im = o.image ? app.project.images[o.image] : null;
  return im && im.anims[idx] ? { im, a: im.anims[idx], idx } : null;
}

async function importArt(o, forceIdx = null) {
  const f = await pickFile('image/*,video/*,.gif,.mp4,.webm,.mov');
  if (!f) return false;
  const idx = forceIdx != null ? forceIdx : await pickTargetAnim(o);
  if (idx == null) return false;
  if (mediaKind(f) !== 'image' || (await sniffKind(f)) !== 'image') return importAnimated(o, f, idx);
  const src = await readAsDataURL(f);
  const im = await loadImage(src);
  if (!im) { toast('Imagem inválida', 'err'); return false; }
  const frames = await splitDialog(im);
  if (!frames) return false;
  const p = app.project;
  const fw = frames.w, fh = frames.h;
  const T = targetAnim(o, idx);
  if (T) {
    T.a.frames = frames.list; delete T.a.vid;
    if (T.idx === 0) { delete T.im.video; delete T.im.end; }
    app.commit();
    toast('Imagem colocada na animação ' + T.a.name);
    return true;
  }
  o.image = addImage(p, { name: o.name, w: fw, h: fh, anims: [{ name: 'padrao', fps: 8, loop: true, frames: frames.list }] });
  // tamanho na cena: pixel art pequena ganha escala; imagens grandes cabem na tela
  const maxDim = Math.min(p.settings.width, p.settings.height) * 0.5;
  let k = fw <= 64 && fh <= 64 ? pixelScale(p) : Math.min(1, maxDim / Math.max(fw, fh));
  o.w = Math.round(fw * k); o.h = Math.round(fh * k);
  app.commit();
  toast('Imagem importada');
  return true;
}

const END_OPTIONS = [
  { value: 'loop', label: 'Repetir' },
  { value: 'last', label: 'Parar no fim' },
  { value: 'hide', label: 'Sumir' },
];
const END_HELP = {
  loop: 'Quando acabar, começa de novo.',
  last: 'Quando acabar, fica parado no último quadro, como uma imagem.',
  hide: 'Quando acabar, o objeto some da tela.',
};

/** Tamanho do objeto na cena para uma imagem w x h. */
function fitObject(o, w, h) {
  const p = app.project;
  const maxDim = Math.min(p.settings.width, p.settings.height) * 0.5;
  const k = w <= 64 && h <= 64 ? pixelScale(p) : Math.min(1, maxDim / Math.max(w, h));
  o.w = Math.round(w * k); o.h = Math.round(h * k);
}

/** GIF ou vídeo. Para vídeo, pergunta antes: tocar como vídeo ou virar GIF? */
async function importAnimated(o, file, idx = -1) {
  let kind = mediaKind(file);
  if (kind === 'image') kind = await sniffKind(file);
  if (kind === 'video') {
    const how = await choose('Como usar este vídeo?', [
      { value: 'video', icon: 'play', label: 'Vídeo', desc: 'Toca liso, na velocidade certa e com som. Dá para tirar o fundo.' },
      { value: 'gif', icon: 'image', label: 'GIF (animação)', desc: 'Vira quadros de desenho, sem som. Fica mais leve e menos liso.' },
    ]);
    if (!how) return false;
    if (how === 'video') return importVideo(o, file, idx);
  }
  const what = kind === 'video' ? 'Lendo o vídeo' : 'Lendo o GIF';
  toast(what + '...');
  let m;
  try { m = await decodeMedia(file, { onProgress: (k) => toast(what + '... ' + Math.round(k * 100) + '%') }); }
  catch (e) { toast('Não foi possível abrir: ' + (e.message || e), 'err'); return false; }
  if (!m || !m.frames.length) { toast('Nenhum quadro encontrado', 'err'); return false; }
  const res = await animDialog(m);
  if (!res) return false;
  const p = app.project;
  const anim = { name: 'padrao', fps: res.fps, loop: res.end === 'loop', frames: res.list };
  if (res.end === 'hide') anim.end = 'hide';
  const T = targetAnim(o, idx);
  if (T) {
    Object.assign(T.a, { fps: anim.fps, loop: anim.loop, frames: anim.frames });
    if (anim.end) T.a.end = anim.end; else delete T.a.end;
    delete T.a.vid;
    if (T.idx === 0) { delete T.im.video; delete T.im.end; }
    app.commit();
    toast('GIF colocado na animação ' + T.a.name);
    return true;
  }
  o.image = addImage(p, { name: o.name, w: m.w, h: m.h, anims: [anim] });
  fitObject(o, m.w, m.h);
  app.commit();
  toast('GIF importado: ' + res.list.length + ' quadros');
  return true;
}

/** Modo vídeo: guarda o próprio vídeo, que toca liso no jogo. */
async function importVideo(o, file, idx = -1) {
  toast('Lendo o vídeo...');
  let m;
  try { m = await prepareVideo(file, { onProgress: (k) => toast('Deixando o vídeo mais leve... ' + Math.round(k * 100) + '%') }); }
  catch (e) { toast('Não foi possível abrir: ' + (e.message || e), 'err'); return false; }
  const res = await videoDialog(m);
  if (!res) return false;
  const p = app.project;
  const poster = (cv) => {
    if (!res.key) return cv.toDataURL('image/jpeg', 0.85);
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    const g = c.getContext('2d'); g.drawImage(cv, 0, 0); applyKey(g, c.width, c.height, res.key);
    return c.toDataURL('image/png');
  };
  const frames = [poster(m.first)]; // a foto do vídeo é sempre o começo
  const T = targetAnim(o, idx);
  if (T) {
    // o vídeo fica numa imagem só dele; a animação aponta para ela
    const vid = addImage(p, { name: o.name + ' ' + T.a.name, w: m.w, h: m.h, video: m.src, end: res.end, sound: res.sound, key: res.key, anims: [{ name: 'padrao', fps: 1, loop: true, frames: frames.slice() }] });
    Object.assign(T.a, { vid, frames, fps: 1, loop: res.end === 'loop' });
    if (res.end === 'hide') T.a.end = 'hide'; else delete T.a.end;
    if (T.idx === 0) { delete T.im.video; delete T.im.end; }
    app.commit();
    toast('Vídeo colocado na animação ' + T.a.name + ' (' + m.duration.toFixed(1).replace('.', ',') + ' s)');
    return true;
  }
  o.image = addImage(p, { name: o.name, w: m.w, h: m.h, video: m.src, end: res.end, sound: res.sound, key: res.key, anims: [{ name: 'padrao', fps: 1, loop: true, frames }] });
  fitObject(o, m.w, m.h);
  app.commit();
  toast('Vídeo importado (' + m.duration.toFixed(1).replace('.', ',') + ' s)');
  return true;
}

/** Prévia do vídeo tocando: som, tirar o fundo e o que fazer quando acabar. */
function videoDialog(m) {
  return new Promise((resolve) => {
    let res = null, end = 'loop', sound = true, cut = false, force = 'media', raf = 0;
    const baseKey = findKey(m.first);
    const key = () => (cut ? { ...baseKey, tol: KEY_STRENGTH[force] } : null);
    let vid = null;
    sheet({
      title: 'Importar vídeo',
      onClose: () => { cancelAnimationFrame(raf); if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); vid.remove(); } resolve(res); },
      content(body) {
        vid = document.createElement('video');
        vid.src = m.src; vid.playsInline = true; vid.loop = true; vid.muted = !sound;
        Object.assign(vid.style, { position: 'fixed', left: '-10px', top: '-10px', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' });
        document.body.appendChild(vid);
        const cv = h('canvas.split-cv');
        const k = Math.min(300 / m.w, 220 / m.h);
        cv.width = Math.round(m.w * k); cv.height = Math.round(m.h * k);
        const g = cv.getContext('2d', { willReadFrequently: true });
        const tick = () => {
          raf = requestAnimationFrame(tick);
          checker(g, cv.width, cv.height, 10);
          if (vid.readyState < 2 || (end === 'hide' && vid.ended)) return;
          const kk = key();
          if (!kk) { g.drawImage(vid, 0, 0, cv.width, cv.height); return; }
          const tmp = tick.tmp || (tick.tmp = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }));
          const tg = tmp.getContext('2d', { willReadFrequently: true });
          tg.clearRect(0, 0, tmp.width, tmp.height); tg.drawImage(vid, 0, 0, tmp.width, tmp.height);
          applyKey(tg, tmp.width, tmp.height, kk);
          g.drawImage(tmp, 0, 0);
        };
        const play = () => { vid.currentTime = 0; vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); }); };
        const help = h('p.help', END_HELP[end]);
        const kb = Math.round(m.bytes / 1024);
        const forceRow = h('div.field', { style: { display: 'none' } }, h('span.fl', 'Força'), segmented(force, [{ value: 'fraca', label: 'Fraca' }, { value: 'media', label: 'Média' }, { value: 'forte', label: 'Forte' }], (v) => { force = v; }));
        body.append(cv,
          h('p.help', `${m.duration.toFixed(1).replace('.', ',')} segundos, ${kb > 1024 ? (kb / 1024).toFixed(1).replace('.', ',') + ' MB' : kb + ' KB'}.`),
          h('div.field', h('span.fl', 'Quando o vídeo acabar'), segmented(end, END_OPTIONS, (v) => { end = v; vid.loop = v === 'loop'; help.textContent = END_HELP[v]; play(); })),
          help,
          h('div.tgl-row', h('span', h('b', 'Com som'), h('small', 'O som do vídeo toca junto no jogo.')), toggle(sound, (v) => { sound = v; vid.muted = !v; if (v) vid.play().catch(() => {}); })),
          h('div.tgl-row.cut-row', h('span', h('b', 'Tirar o fundo'), h('small', 'Para fundos lisos (verde, azul, branco...). A cor do fundo vem das bordas do vídeo.')), toggle(cut, (v) => { cut = v; forceRow.style.display = v ? '' : 'none'; })),
          forceRow);
        play();
        tick();
      },
      actions: [
        { label: 'Cancelar', onClick: (s) => s.close() },
        { label: 'Importar', primary: true, onClick: (s) => { res = { end, sound, key: key() }; s.close(); } },
      ],
    });
  });
}

/** Prévia tocando, com opções de velocidade, fim e tirar o fundo. */
function animDialog(m) {
  return new Promise((resolve) => {
    let res = null, fps = m.fps, end = 'loop', cut = false, raf = 0;
    let cutList = null;
    const frames = () => {
      if (!cut) return m.frames;
      if (!cutList) cutList = m.frames.map((f) => { const c = document.createElement('canvas'); c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0); removeBackground(c); return c; });
      return cutList;
    };
    sheet({
      title: m.kind === 'video' ? 'Importar como GIF' : 'Importar GIF',
      onClose: () => { cancelAnimationFrame(raf); resolve(res); },
      content(body) {
        const cv = h('canvas.split-cv');
        const k = Math.min(300 / m.w, 220 / m.h, 6);
        cv.width = Math.round(m.w * k); cv.height = Math.round(m.h * k);
        const g = cv.getContext('2d');
        let t0 = performance.now();
        const tick = () => {
          raf = requestAnimationFrame(tick);
          const list = frames();
          let i = Math.floor(((performance.now() - t0) / 1000) * fps);
          checker(g, cv.width, cv.height, 10);
          if (end === 'hide' && i >= list.length) return;
          i = end === 'loop' ? i % list.length : Math.min(i, list.length - 1);
          g.imageSmoothingEnabled = m.w > 64;
          g.drawImage(list[i], 0, 0, cv.width, cv.height);
        };
        tick();
        const help = h('p.help', END_HELP[end]);
        body.append(cv,
          h('p.help', `${m.frames.length} quadros de ${m.w}×${m.h} px` + (m.kind === 'video' ? ' (o som não entra; use a aba Sons)' : '') + '.'),
          field('Quadros por segundo', numberInput(fps, (v) => { fps = Math.max(1, Math.min(30, Math.round(v))); }, { min: 1, max: 30 })),
          h('div.field', h('span.fl', 'Quando acabar'), segmented(end, END_OPTIONS, (v) => { end = v; help.textContent = END_HELP[v]; t0 = performance.now(); })),
          help,
          h('div.tgl-row.cut-row', h('span', h('b', 'Tirar o fundo'), h('small', 'Para fundos lisos (verde, branco...). Pode demorar um pouco.')), toggle(cut, (v) => { cut = v; })));
      },
      actions: [
        { label: 'Cancelar', onClick: (s) => s.close() },
        {
          label: 'Importar', primary: true, onClick: (s) => {
            const list = frames().map((c) => (cut || m.kind === 'gif' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85)));
            res = { list, fps, end };
            s.close();
          },
        },
      ],
    });
  });
}

/** Pergunta se a imagem é uma folha de sprites e divide em quadros. */
function splitDialog(im) {
  return new Promise((resolve) => {
    let res = null;
    let cols = 1, rows = 1;
    let cut = true; // tirar o fundo
    // cópia reduzida (o mesmo tamanho que vai ser importado) para a prévia
    const k0 = Math.min(1, 512 / Math.max(im.width, im.height));
    const base = document.createElement('canvas');
    base.width = Math.max(1, Math.round(im.width * k0)); base.height = Math.max(1, Math.round(im.height * k0));
    const bgx = base.getContext('2d'); bgx.imageSmoothingEnabled = k0 < 1; bgx.drawImage(im, 0, 0, base.width, base.height);
    let cutCache = null;
    const processed = () => {
      if (!cut) return base;
      if (cutCache && cutCache.key === cols + 'x' + rows) return cutCache.cv;
      const out = document.createElement('canvas');
      out.width = base.width; out.height = base.height;
      const og = out.getContext('2d');
      const fw = Math.floor(base.width / cols), fh = Math.floor(base.height / rows);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const fr = document.createElement('canvas'); fr.width = fw; fr.height = fh;
        fr.getContext('2d').drawImage(base, c * fw, r * fh, fw, fh, 0, 0, fw, fh);
        removeBackground(fr);
        og.drawImage(fr, c * fw, r * fh);
      }
      cutCache = { key: cols + 'x' + rows, cv: out };
      return out;
    };
    sheet({
      title: 'Importar imagem',
      onClose: () => resolve(res),
      content(body) {
        const cv = h('canvas.split-cv');
        const drawPv = () => {
          const src = processed();
          const k = Math.min(300 / src.width, 220 / src.height, 8);
          cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
          const g = cv.getContext('2d');
          checker(g, cv.width, cv.height, 10);
          g.imageSmoothingEnabled = src.width < cv.width / 2 ? false : true;
          g.drawImage(src, 0, 0, cv.width, cv.height);
          g.strokeStyle = '#ff8a3d'; g.lineWidth = 2;
          for (let c = 1; c < cols; c++) { const x = (cv.width / cols) * c; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, cv.height); g.stroke(); }
          for (let r = 1; r < rows; r++) { const y = (cv.height / rows) * r; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.width, y); g.stroke(); }
        };
        body.append(
          h('div.tgl-row.cut-row', h('span', h('b', 'Tirar o fundo'), h('small', 'O xadrez mostra o que ficou transparente. O branco de dentro do desenho continua.')), toggle(cut, (v) => { cut = v; drawPv(); })),
          cv,
          h('p.help', `Imagem de ${im.width}×${im.height} px. É uma folha com vários quadros de animação? Diga quantas colunas e linhas.`),
          h('div.row2', field('Colunas', numberInput(1, (v) => { cols = Math.max(1, Math.round(v)); cutCache = null; drawPv(); }, { min: 1, max: 32 })), field('Linhas', numberInput(1, (v) => { rows = Math.max(1, Math.round(v)); cutCache = null; drawPv(); }, { min: 1, max: 32 }))));
        drawPv();
      },
      actions: [
        { label: 'Cancelar', onClick: (s) => s.close() },
        {
          label: 'Importar', primary: true, onClick: (s) => {
            const src = processed();
            const fw = Math.floor(src.width / cols), fh = Math.floor(src.height / rows);
            const list = [];
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
              const fr = document.createElement('canvas');
              fr.width = fw; fr.height = fh;
              fr.getContext('2d').drawImage(src, c * fw, r * fh, fw, fh, 0, 0, fw, fh);
              list.push(fr.toDataURL('image/png'));
            }
            res = { list, w: fw, h: fh };
            s.close();
          },
        },
      ],
    });
  });
}

// ---------------------------------------------------------------- comportamentos
// ---------------------------------------------------------------- O que é isto?
/** Linha no topo dos comportamentos: o que o objeto é (ou um convite para dizer). */
function identitySummary(o) {
  const cur = IDENTITIES.find((i) => i.id === o.identity);
  const b = h('button.idt-sum', { type: 'button', class: cur ? 'set' : '' },
    h('span.idt-sum-ic', { html: iconSvg('magic', 20) }),
    cur ? h('span', h('b', 'É ' + (o.identityText || cur.label).toLowerCase()), h('small', cur.says))
      : h('span', h('b', 'O que é isto?'), h('small', 'Diga o que o objeto é (bola, jogador, moeda...) e ele já sai funcionando')),
    icon('chevronRight', 18));
  b.addEventListener('click', () => addBehavior(o, true));
  return b;
}

/** Caixinha "O que é isto?": escrever a palavra aplica tudo e fecha. */
function identityBox(o, p, done) {
  const cur = IDENTITIES.find((i) => i.id === o.identity);
  const result = h('div.idt-result', cur ? h('span', h('b', 'Agora é ' + (o.identityText || cur.label).toLowerCase() + ': '), cur.says) : h('span', 'Escreva o que o objeto é e toque em Pronto. Ex.: bola, jogador, moeda, chão, poção de velocidade.'));
  const input = h('input.idt-input', { type: 'text', value: o.identityText || '', placeholder: 'Ex.: ' + ((matchIdentity(o.name) || {}).label || 'bola').toLowerCase(), enterkeyhint: 'done', maxlength: 40 });
  const run = (text) => {
    const idt = matchIdentity(text);
    if (!idt) {
      clear(result);
      result.append(h('span.idt-miss', 'Não conheço "' + text.trim() + '". Toque numa das ideias abaixo ou escolha um comportamento na lista.'));
      return;
    }
    const msg = applyIdentity(p, o, idt, text, app.scene);
    toast('Agora ' + o.name + ' é ' + idt.label.toLowerCase() + ': ' + msg);
    app.commit({ render: true });
    done && done();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) run(input.value); } });
  const go = btn('Pronto', () => { if (input.value.trim()) run(input.value); }, { cls: 'primary' });
  const chips = h('div.idt-chips', IDENTITIES.filter((i) => i.chip).map((i) =>
    h('button.idt-chip', { type: 'button', class: i.id === o.identity ? 'on' : '', onclick: () => { input.value = i.label; run(i.label); } }, i.label)));
  return h('div.idt',
    h('label.idt-label', 'O que é isto?'),
    h('div.idt-row', input, go),
    chips, result);
}

/** Caixinha "O que ele faz?": escrever o que o objeto faz e ele ganha os comportamentos. */
function doesBox(o, p, done) {
  const said = h('div.does-said');
  const input = h('textarea.does-in', { rows: 2, placeholder: 'Ex.: voa de um lado para o outro e machuca o jogador', maxlength: 120 });
  input.value = o.doesText || '';
  const preview = () => {
    clear(said);
    const t = input.value.trim();
    if (!t) return;
    const r = understandActions(p, o, t);
    for (const l of r.labels) said.appendChild(h('span.does-chip', l));
    for (const m of r.missed) said.appendChild(h('span.does-chip.miss', 'não entendi: ' + m));
  };
  const run = () => {
    const t = input.value.trim();
    if (!t) { input.focus(); return; }
    const r = applyActions(p, o, t);
    if (!r.behaviors.length) { toast('Não entendi. Tente uma das ideias abaixo.', 'err'); return; }
    toast(o.name + ' agora ' + r.labels.join(', '));
    app.commit({ render: true });
    done && done();
  };
  input.addEventListener('input', preview);
  const chips = h('div.does-ex', ACTION_EXAMPLES.slice(0, 4).map((t) => h('button.rw-chip', { type: 'button', onclick: () => { input.value = t; preview(); } }, t)));
  preview();
  return h('div.does',
    h('label.idt-label', 'O que ele faz?'),
    h('small.does-help', 'Escreva com as suas palavras. Os comportamentos aparecem na lista acima.'),
    input, said,
    h('div.does-row', btn('Aplicar', run, { cls: 'primary', icon: 'magic' })),
    chips);
}

/** Adicionar comportamento: primeiro a caixinha "O que é isto?", depois a lista completa. */
function addBehavior(o, focusIdentity = false) {
  const p = app.project;
  const groups = {};
  for (const def of Object.values(BEHAVIORS)) {
    if (def.hidden) continue;
    if (def.kinds && !def.kinds.includes(o.kind)) continue;
    (groups[def.group || 'Outros'] = groups[def.group || 'Outros'] || []).push(def);
  }
  sheet({
    title: 'Adicionar comportamento',
    full: true,
    content(body, api) {
      body.appendChild(identityBox(o, p, () => api.close()));
      body.appendChild(doesBox(o, p, () => api.close()));
      body.appendChild(h('h3', 'Ou escolha um comportamento'));
      const search = h('input.inp.beh-search', { type: 'search', placeholder: 'Buscar (pular, atirar, seguir...)' });
      body.appendChild(search);
      const list = h('div');
      body.appendChild(list);
      const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const draw = () => {
        clear(list);
        const q = norm(search.value.trim());
        for (const [g, defs] of Object.entries(groups)) {
          const vis = defs.filter((d) => !q || norm(d.label + ' ' + (d.desc || '')).includes(q));
          if (!vis.length) continue;
          list.appendChild(h('h4', g));
          const l = h('div.blk-list');
          for (const d of vis) {
            const has = o.behaviors.some((b) => b.type === d.type);
            const b = h('button.blk-pick', { type: 'button', class: has ? 'off' : '', style: { '--c': GROUP_COLORS[g] || '#ff9f1c' } },
              h('span.blk-ic', { html: iconSvg(d.icon || 'magic', 20) }),
              h('span.blk-pick-tx', h('b', d.label, has ? h('span.beh-tag', 'já tem') : null), d.desc ? h('small', d.desc) : null));
            b.addEventListener('click', () => {
              if (has) { toast('Este objeto já tem esse comportamento'); return; }
              const params = {};
              const player = findPlayer(p);
              for (const prm of d.params) if (prm.type === 'object' && (prm.id === 'target' || prm.id === 'by') && player && player !== o) params[prm.id] = player.id;
              o.behaviors.push({ id: uid('bh'), type: d.type, enabled: true, params });
              api.close();
              app.commit();
              toast(d.label + ' adicionado');
            });
            l.appendChild(b);
          }
          list.appendChild(l);
        }
      };
      search.addEventListener('input', draw);
      draw();
      if (focusIdentity) setTimeout(() => body.querySelector('.idt-input')?.focus(), 250);
    },
  });
}

const GROUP_COLORS = { Movimento: '#4c8dff', Inimigos: '#e5484d', Jogo: '#3fae6a', Efeitos: '#8e7cf0', 'Colisão': '#ff7a3d', 'Câmera': '#18b5c9', Toque: '#2fc28a', Outros: '#ff9f1c' };

// ---------------------------------------------------------------- colisão
function collisionCard(o, ch) {
  const c = o.collision;
  const card = h('section.card', h('h3', 'Colisão'));
  const cv = h('canvas.coll-cv', { width: 220, height: 220 });
  const draw = () => {
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 220, 220);
    const ratio = Math.abs(o.w) / Math.abs(o.h);
    const W = ratio >= 1 ? 180 : 180 * ratio, H = ratio >= 1 ? 180 / ratio : 180;
    const x0 = (220 - W) / 2, y0 = (220 - H) / 2;
    // xadrez
    for (let y = 0; y < 220; y += 10) for (let x = 0; x < 220; x += 10) { g.fillStyle = (x + y) % 20 ? '#2a2737' : '#232030'; g.fillRect(x, y, 10, 10); }
    const src = objThumb(app.project, o);
    if (src) { const im = new Image(); im.onload = () => { g.imageSmoothingEnabled = false; g.drawImage(im, x0, y0, W, H); box(); }; im.src = src; }
    else { g.fillStyle = o.props.color || '#888'; g.fillRect(x0, y0, W, H); }
    const box = () => {
      g.strokeStyle = '#ff4d6d'; g.lineWidth = 2; g.fillStyle = 'rgba(255,77,109,0.25)';
      g.fillRect(x0 + c.x * W, y0 + c.y * H, c.w * W, c.h * H);
      g.strokeRect(x0 + c.x * W, y0 + c.y * H, c.w * W, c.h * H);
    };
    box();
  };
  const pct = (k, lbl) => field(lbl, numberInput(Math.round(c[k] * 100), (v) => { c[k] = Math.max(0, Math.min(100, v)) / 100; if (c.x + c.w > 1) c.w = 1 - c.x; if (c.y + c.h > 1) c.h = 1 - c.y; draw(); ch(); }, { min: 0, max: 100, step: 5 }));
  card.append(h('div.coll-wrap', cv, h('div.coll-f', pct('x', 'Esquerda %'), pct('y', 'Topo %'), pct('w', 'Largura %'), pct('h', 'Altura %'))),
    h('div.btn-row',
      btn('Automática', async () => { const r = await autoCollision(o); if (r) { Object.assign(c, r); ch(true); } }, { icon: 'magic', cls: 'ghost' }),
      btn('Desenho inteiro', () => { Object.assign(c, { x: 0, y: 0, w: 1, h: 1 }); ch(true); }, { icon: 'rect', cls: 'ghost' })));
  draw();
  return card;
}

async function autoCollision(o) {
  const src = objThumb(app.project, o);
  if (!src) return null;
  const im = await loadImage(src);
  if (!im) return null;
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (d[(y * im.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  // um pouco menor nas laterais para ficar justo
  const W = im.width, H = im.height;
  const shrink = (x1 - x0 + 1) * 0.1;
  return { x: (x0 + shrink) / W, y: y0 / H, w: (x1 - x0 + 1 - shrink * 2) / W, h: (y1 - y0 + 1) / H };
}

// ---------------------------------------------------------------- biblioteca
/** Abre a biblioteca de objetos prontos. Retorna o objeto criado (ou null). */
export function addObjectDialog() {
  return new Promise((resolve) => {
    let res = null;
    let cat = 'personagens';
    sheet({
      title: 'Adicionar objeto',
      full: true,
      noPad: true,
      onClose: () => resolve(res),
      content(body, api) {
        const tabs = h('div.lib-tabs');
        const grid = h('div.lib-grid.pad');
        const make = async (item) => {
          let move = null;
          if (item.askMove) {
            move = await choose('Como ' + (renderSprite(item.sprite)?.name || 'ele') + ' se move?', [
              { value: 'platform', label: 'Plataforma', desc: 'Anda para os lados, pula e cai (visão de lado)', icon: 'platform' },
              { value: 'eight', label: 'Visão de cima', desc: 'Anda para todos os lados (8 direções)', icon: 'eight' },
              { value: 'none', label: 'Parado', desc: 'Sem movimento (você controla pelos eventos)', icon: 'none' },
            ]);
            if (!move) return;
          }
          const p = app.project;
          const o = addFromLibrary(p, item.key, {}, { reuse: false, move });
          if (move === 'none') o.behaviors = o.behaviors.filter((b) => b.type !== 'platform' && b.type !== 'eight');
          res = o;
          app.commit({ render: false });
          toast(o.name + ' adicionado');
          api.close();
        };
        const special = [
          { key: '__draw', label: 'Desenhar sprite', desc: 'Pixel art do zero', icon: 'brush' },
          { key: '__import', label: 'Importar', desc: 'Imagem, GIF ou vídeo MP4', icon: 'upload' },
          { key: '__art', label: 'Desenho pronto', desc: 'Sem comportamentos', icon: 'image' },
        ];
        const show = () => {
          for (const b of tabs.children) b.classList.toggle('on', b.dataset.cat === cat);
          clear(grid);
          if (cat === '__mine') {
            for (const s of special) {
              const b = h('button.lib-it', { type: 'button' }, h('div.lib-th.sp', icon(s.icon, 30)), h('b', s.label), h('small', s.desc));
              b.addEventListener('click', () => makeSpecial(s.key));
              grid.appendChild(b);
            }
            return;
          }
          for (const item of LIBRARY.filter((l) => l.cat === cat)) {
            const sp = item.sprite && SPRITES[item.sprite];
            let th;
            if (sp) { th = h('img', { alt: '' }); lazySrc(th, 'sp|' + item.sprite + '|' + artStyle(), () => renderSprite(item.sprite).anims[0].frames[0]); }
            else th = libPreview(item);
            const b = h('button.lib-it', { type: 'button' }, h('div.lib-th', th), h('b', (item.name || sp?.name || item.key).replace(/_/g, ' ')), h('small', item.desc || ''));
            b.addEventListener('click', () => make(item));
            grid.appendChild(b);
          }
        };
        const makeSpecial = async (k) => {
          const p = app.project;
          if (k === '__draw') {
            const s = 16;
            const c = document.createElement('canvas'); c.width = s; c.height = s;
            const img = addImage(p, { name: 'Sprite', w: s, h: s, anims: [{ name: 'padrao', fps: 8, loop: true, frames: [c.toDataURL()] }] });
            const o = addObject(p, { name: 'Sprite', kind: 'sprite', image: img, w: s * pixelScale(p), h: s * pixelScale(p) });
            res = o; app.commit({ render: false }); api.close();
            setTimeout(() => { app.showTab('objects'); openObject(o.id); editDrawing(o, 0); }, 50);
          } else if (k === '__import') {
            const o = addObject(p, { name: 'Imagem', kind: 'sprite', w: 32, h: 32 });
            await importArt(o);
            if (!o.image) { deleteObject(p, o.id); return; }
            res = o; api.close();
          } else if (k === '__art') {
            const key = await pickArt();
            if (!key) return;
            const r = renderSprite(key);
            const img = addImage(p, { name: r.name, w: r.w, h: r.h, anims: r.anims.map((a) => ({ ...a, frames: a.frames.slice() })) });
            const o = addObject(p, { name: r.name, kind: 'sprite', image: img, w: r.w * pixelScale(p), h: r.h * pixelScale(p) });
            res = o; app.commit({ render: false }); api.close();
          }
        };
        for (const c of [...LIBRARY_CATEGORIES, { id: '__mine', label: 'Meus desenhos' }]) {
          const b = h('button.lib-tab', { type: 'button', dataset: { cat: c.id } }, c.label);
          b.addEventListener('click', () => { cat = c.id; show(); });
          tabs.appendChild(b);
        }
        body.append(tabs, grid);
        show();
      },
    });
  });
}

function libPreview(item) {
  const pr = item.props || {};
  if (item.kind === 'joystick') return h('div.joy-pv', h('div'));
  if (item.kind === 'button') return h('div.btn-pv', { style: { background: pr.color, borderRadius: pr.square ? '10px' : '50%' } }, pr.icon && pr.icon !== 'none' ? h('span', { html: iconSvg(pr.icon === 'jump' ? 'jump' : pr.icon === 'fire' ? 'fire' : pr.icon === 'pause' ? 'pause' : 'button', 22) }) : (pr.label || ''));
  if (item.kind === 'text') return h('div.text-pv', { style: { color: pr.color } }, 'Aa');
  if (item.kind === 'bar') return pr.style === 'hearts' ? h('div.hearts-pv', h('span', { html: iconSvg('heart', 18) }), h('span', { html: iconSvg('heart', 18) }), h('span', { html: iconSvg('heart', 18) })) : h('div.bar-pv', h('div', { style: { background: pr.color } }));
  if (item.kind === 'shape') return h('div.shape-pv', { style: { background: pr.color, borderRadius: pr.shape === 'circle' ? '50%' : '4px', outline: pr.hidden ? '2px dashed #ff6bd6' : '' } });
  return icon('cube', 30);
}

const OB = { mount, render, back: () => { if (current) { current = null; render(); return true; } return false; } };
registerPanel('objects', OB);
