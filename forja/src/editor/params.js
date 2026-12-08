// =============================================================================
// editor/params.js — Campos dos parâmetros dos blocos e comportamentos, editor
// de fórmulas e texto legível dos blocos ("Herói colide com Moeda").
// =============================================================================
import { h, icon, iconBtn, btn, sheet, choose, promptDlg, toast, numberInput, toggle, select, segmented, colorSwatch } from './ui.js';
import { COMPARE_OPS, DIRECTIONS, EASES, BUTTON_KEYS, KEYS, BEHAVIORS } from '../runtime/catalog.js';
import { PARTICLE_PRESETS } from '../runtime/particles.js';
import { BUTTON_ICONS } from '../runtime/render.js';
import { EXPR_FUNCTIONS, SYS_VALUES, validate } from '../core/expr.js';
import { objList, objThumb } from '../core/project.js';
import { SFX_PRESETS, SONG_LIST } from '../assets/sounds.js';
import { ensureSound, ensureMusic, ensureVar } from '../assets/library.js';
import { audio } from '../runtime/audio.js';
import { uid } from '../core/util.js';

export const particleOptions = Object.entries(PARTICLE_PRESETS).map(([value, p]) => ({ value, label: p.label }));
const INST_PROPS = [
  ['x', 'posição X'], ['y', 'posição Y'], ['largura', 'largura'], ['altura', 'altura'], ['angulo', 'ângulo'],
  ['opacidade', 'opacidade (0-100)'], ['texto', 'texto'], ['animacao', 'nome da animação'], ['quadro', 'quadro da animação'],
  ['topo', 'borda de cima'], ['base', 'borda de baixo'], ['esquerda', 'borda esquerda'], ['direita', 'borda direita'],
];

// ---------------------------------------------------------------- seletores
export async function pickObject(project, { title = 'Escolha o objeto', current = null, allowNone = false, filter = null } = {}) {
  const opts = [];
  if (allowNone) opts.push({ value: '', label: 'Nenhum', icon: 'none' });
  for (const o of objList(project)) {
    if (filter && !filter(o)) continue;
    const t = objThumb(project, o);
    opts.push({ value: o.id, label: o.name, desc: kindLabel(o), thumb: t || undefined, icon: t ? undefined : kindIcon(o.kind) });
  }
  if (!opts.length) { toast('Crie um objeto primeiro na aba Objetos'); return null; }
  return choose(title, opts, { current, search: opts.length > 8, grid: false });
}
export const kindIcon = (k) => ({ sprite: 'sprite', text: 'text', shape: 'shape', tiled: 'tiled', joystick: 'joystick', button: 'button', bar: 'bar' }[k] || 'cube');
function kindLabel(o) {
  const b = o.behaviors.map((x) => BEHAVIORS[x.type]?.label).filter(Boolean);
  return b.length ? b.slice(0, 3).join(', ') : ({ sprite: 'Sprite', text: 'Texto', shape: 'Forma', tiled: 'Fundo repetido', joystick: 'Analógico', button: 'Botão', bar: 'Barra' }[o.kind] || '');
}

export async function pickVar(project, current) {
  const opts = project.globals.map((g) => ({ value: g.name, label: g.name, desc: 'valor inicial: ' + g.value + (g.persist ? ' · salva' : ''), icon: 'variable' }));
  opts.push({ value: '__new', label: 'Nova variável', icon: 'plus' });
  const v = await choose('Variável do jogo', opts, { current });
  if (v !== '__new') return v;
  const n = await promptDlg('Nome da nova variável', '', { placeholder: 'ex.: pontos, vidas, nivel', help: 'Variáveis guardam números ou textos: pontos, vidas, tempo...' });
  if (!n) return null;
  const name = n.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
  if (!name) return null;
  ensureVar(project, name, 0);
  return name;
}

async function pickIVar(obj, current) {
  if (!obj) { toast('Escolha o objeto do bloco primeiro'); return null; }
  const opts = obj.vars.map((v) => ({ value: v.name, label: v.name, desc: 'valor inicial: ' + v.value, icon: 'variable' }));
  opts.push({ value: '__new', label: 'Nova variável do objeto', icon: 'plus' });
  const v = await choose('Variável de ' + obj.name, opts, { current });
  if (v !== '__new') return v;
  const n = await promptDlg('Nome da variável (cada ' + obj.name + ' tem a sua)', '', { placeholder: 'ex.: vida, velocidade' });
  if (!n) return null;
  const name = n.trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
  if (!name) return null;
  if (!obj.vars.some((x) => x.name.toLowerCase() === name.toLowerCase())) obj.vars.push({ name, value: 0 });
  return name;
}

export async function pickSound(project, current) {
  const opts = Object.values(project.sounds).filter((s) => s.kind !== 'music').map((s) => ({ value: s.id, label: s.name, icon: 'sound' }));
  opts.push({ header: 'Sons prontos' });
  for (const [k, p] of Object.entries(SFX_PRESETS)) if (!Object.values(project.sounds).some((s) => s.preset === k)) opts.push({ value: 'preset:' + k, label: p.label, icon: 'plus', desc: 'adicionar ao projeto' });
  const v = await choose('Som', opts, { current, search: true });
  if (v && v.startsWith('preset:')) return ensureSound(project, v.slice(7));
  if (v && project.sounds[v]) audio.play(project.sounds[v]);
  return v;
}

export async function pickMusic(project, current) {
  const opts = Object.values(project.sounds).filter((s) => s.kind === 'music').map((s) => ({ value: s.id, label: s.name, icon: 'music' }));
  opts.push({ header: 'Músicas prontas' });
  for (const s of SONG_LIST) if (!Object.values(project.sounds).some((x) => x.song === s.value)) opts.push({ value: 'song:' + s.value, label: s.label, icon: 'plus', desc: 'adicionar ao projeto' });
  const v = await choose('Música', opts, { current });
  if (v && v.startsWith('song:')) return ensureMusic(project, v.slice(5));
  return v;
}

// ---------------------------------------------------------------- editor de fórmulas
/** Abre o editor de fórmula. mode: 'expr' (número/valor) ou 'text' (texto com {fórmulas}). */
export function exprEditor(value, ctx, { mode = 'expr', title = 'Fórmula' } = {}) {
  return new Promise((resolve) => {
    let res = null;
    let ta, msg;
    const insert = (s) => {
      const ins = mode === 'text' ? '{' + s + '}' : s;
      const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? ta.value.length;
      ta.value = ta.value.slice(0, a) + ins + ta.value.slice(b);
      ta.focus();
      const p = a + ins.length - (ins.endsWith(')') && ins.includes('(') ? 1 : 0);
      ta.setSelectionRange(p, p);
      check();
    };
    const check = () => {
      if (mode === 'text') {
        const parts = [...ta.value.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
        const bad = parts.map((p) => validate(p)).find((e) => e);
        msg.textContent = bad ? 'Erro: ' + bad : 'Use {nome} para mostrar valores. Ex.: Pontos: {pontos}';
        msg.className = 'expr-msg' + (bad ? ' err' : '');
      } else {
        const e = String(ta.value).trim() ? validate(ta.value) : null;
        msg.textContent = e ? 'Erro: ' + e : 'Fórmula válida';
        msg.className = 'expr-msg' + (e ? ' err' : ' ok');
      }
    };
    sheet({
      title,
      onClose: () => resolve(res),
      content(body) {
        ta = h('textarea.inp.expr-ta', { rows: mode === 'text' ? 3 : 2, spellcheck: 'false', autocapitalize: 'off' });
        ta.value = value == null ? '' : String(value);
        msg = h('div.expr-msg');
        ta.addEventListener('input', check);
        const chips = (title2, items) => h('div.expr-sec', h('div.expr-h', title2), h('div.chips', items));
        const chip = (label, ins, desc) => { const c = h('button.chip', { type: 'button', title: desc || '' }, label); c.addEventListener('click', () => insert(ins)); return c; };
        const p = ctx.project;
        const ops = ['+', '-', '*', '/', '(', ')', '=', '<', '>', ' e ', ' ou ', '&'].map((o) => { const c = h('button.chip.op', { type: 'button' }, o.trim()); c.addEventListener('click', () => { const a = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, a) + o + ta.value.slice(ta.selectionEnd ?? a); ta.focus(); ta.setSelectionRange(a + o.length, a + o.length); check(); }); return c; });
        body.append(ta, msg, mode === 'expr' ? h('div.chips.ops', ops) : null);
        if (p.globals.length) body.append(chips('Variáveis do jogo', p.globals.map((g) => chip(g.name, g.name))));
        if (ctx.obj && ctx.obj.vars.length) body.append(chips('Variáveis deste objeto (este.)', ctx.obj.vars.map((v) => chip('este.' + v.name, 'este.' + v.name))));
        if (ctx.obj) body.append(chips('Este objeto', INST_PROPS.slice(0, 6).map(([k, d]) => chip('este.' + k, 'este.' + k, d))));
        const objs = objList(p).filter((o) => o.kind !== 'joystick');
        if (objs.length) {
          body.append(chips('Objetos (toque para escolher o valor)', objs.slice(0, 40).map((o) => {
            const c = h('button.chip.obj', { type: 'button' }, o.name);
            c.addEventListener('click', async () => {
              const props = [...INST_PROPS, ...o.vars.map((v) => [v.name, 'variável'])];
              const k = await choose(o.name + '.', props.map(([k, d]) => ({ value: k, label: o.name + '.' + k, desc: d })));
              if (k) insert(o.name + '.' + k);
            });
            return c;
          })));
        }
        body.append(chips('Sistema', Object.entries(SYS_VALUES).map(([k, d]) => chip(k, k, d))));
        body.append(chips('Funções', EXPR_FUNCTIONS.map((f) => chip(f.name.replace(/\(.*\)/, '()'), f.name.replace(/\(.*\)/, '()'), f.name + ': ' + f.desc))));
        check();
        setTimeout(() => ta.focus(), 80);
      },
      actions: [
        { label: 'Cancelar', onClick: (s) => s.close() },
        { label: 'OK', primary: true, onClick: (s) => { res = ta.value; s.close(); } },
      ],
    });
  });
}

// ---------------------------------------------------------------- controles
/**
 * Cria o controle de um parâmetro. ctx: { project, obj (objeto do bloco), scene }
 * onChange(valor) é chamado a cada mudança.
 */
export function paramControl(param, value, onChange, ctx) {
  const p = ctx.project;
  const t = param.type;
  const pickBtn = (label, thumb, onClick, ic) => {
    const b = h('button.pick', { type: 'button' }, thumb ? h('img', { src: thumb, alt: '' }) : ic ? icon(ic, 18) : null, h('span', label || 'Escolher...'), icon('chevronDown', 16));
    b.addEventListener('click', onClick);
    return b;
  };
  switch (t) {
    case 'number': case 'expr': {
      const wrap = h('div.exprin');
      const inp = h('input.inp', { type: 'text', inputmode: t === 'number' ? 'decimal' : 'text', spellcheck: 'false', autocapitalize: 'off' });
      inp.value = value ?? '';
      const commit = () => {
        const s = inp.value.trim();
        const num = Number(s.replace(',', '.'));
        if (t === 'number' && s !== '' && !isNaN(num)) { onChange(num); inp.classList.remove('bad'); return; }
        const e = s === '' ? null : validate(s);
        inp.classList.toggle('bad', !!e);
        onChange(s === '' ? (t === 'number' ? 0 : '') : s);
      };
      inp.addEventListener('change', commit);
      const fx = iconBtn('variable', async () => {
        const r = await exprEditor(inp.value, ctx, { title: param.label });
        if (r != null) { inp.value = r; commit(); }
      }, 'Fórmula', 'fx');
      if (t !== 'number') { wrap.append(inp, fx); return wrap; }
      // número: botões - e + que andam de 1 em 1 (ou o passo do parâmetro) e atalhos
      const step = param.step || (Number.isInteger(Number(param.default ?? 0)) ? 1 : 0.1);
      const fmt = (n) => String(Math.round(n * 1000) / 1000);
      const bump = (d) => {
        const cur = Number(String(inp.value).replace(',', '.'));
        let n = (isNaN(cur) ? Number(param.default) || 0 : cur) + d * step;
        if (param.min != null) n = Math.max(param.min, n);
        if (param.max != null) n = Math.min(param.max, n);
        inp.value = fmt(n); commit(); markQuick();
      };
      const minus = h('button.stp', { type: 'button', 'aria-label': 'Menos' }, '−');
      const plus = h('button.stp', { type: 'button', 'aria-label': 'Mais' }, '+');
      minus.addEventListener('click', () => bump(-1));
      plus.addEventListener('click', () => bump(1));
      wrap.classList.add('num');
      wrap.append(minus, inp, plus, fx);
      let quick = null;
      const markQuick = () => { if (quick) for (const b of quick.children) b.classList.toggle('on', b.dataset.v === String(inp.value).trim()); };
      inp.addEventListener('input', () => markQuick());
      if (!param.quick) return wrap;
      quick = h('div.quick');
      const unit = /segundo/.test(param.label || '') || param.id === 's' ? ' s' : '';
      for (const q of param.quick) {
        const b = h('button.qk', { type: 'button', dataset: { v: String(q) } }, q + unit);
        b.addEventListener('click', () => { inp.value = String(q); commit(); markQuick(); });
        quick.appendChild(b);
      }
      markQuick();
      return h('div.numbox', wrap, quick);
    }
    case 'text': {
      const wrap = h('div.exprin');
      const inp = h('input.inp', { type: 'text' });
      inp.value = value ?? '';
      inp.addEventListener('change', () => onChange(inp.value));
      const fx = iconBtn('edit', async () => {
        const r = await exprEditor(inp.value, ctx, { mode: 'text', title: param.label });
        if (r != null) { inp.value = r; onChange(r); }
      }, 'Editar texto', 'fx');
      wrap.append(inp, fx);
      return wrap;
    }
    case 'bool': return toggle(value === true || value === 'true', onChange);
    case 'color': return colorSwatch(value || '#ffffff', onChange, { alpha: true });
    case 'choice': {
      const opts = param.options || [];
      if (opts.length <= 3 && opts.every((o) => String(o.label).length <= 12)) return segmented(String(value ?? param.default), opts.map((o) => ({ value: String(o.value), label: o.label })), (v) => onChange(typeof param.default === 'number' ? Number(v) : v));
      return select(value ?? param.default, opts, (v) => onChange(typeof param.default === 'number' ? Number(v) : v));
    }
    case 'compare': return segmented(value || '=', COMPARE_OPS.map((o) => ({ value: o.value, label: o.sym })), onChange);
    case 'dir': return select(value || 'right', DIRECTIONS, onChange);
    case 'ease': return select(value || 'outQuad', EASES, onChange);
    case 'button': return segmented(value || 'A', BUTTON_KEYS.map((b) => ({ value: b.value, label: b.value })), onChange);
    case 'key': return select(value || 'Espaço', KEYS.map((k) => ({ value: k, label: k })), onChange);
    case 'particle': return select(value || '', [{ value: '', label: 'Nenhum' }, ...particleOptions], onChange);
    case 'icon': return select(value || 'none', BUTTON_ICONS, onChange);
    case 'scene': return select(value || '', [{ value: '', label: '(escolha)' }, ...p.scenes.map((s) => ({ value: s.id, label: s.name }))], onChange);
    case 'layer': return select(value || 'principal', (ctx.scene ? ctx.scene.layers : []).map((l) => ({ value: l.id, label: l.name })), onChange);
    case 'anim': {
      const im = ctx.obj && ctx.obj.image ? p.images[ctx.obj.image] : null;
      const anims = im ? im.anims.map((a) => ({ value: a.name, label: a.name })) : [];
      if (!anims.length) return h('div.muted', 'Este objeto não tem animações');
      return select(value || anims[0].value, anims, onChange);
    }
    case 'point': {
      const pts = ctx.obj && ctx.obj.points ? ctx.obj.points : [];
      return h('div', select(value || '', [{ value: '', label: 'Centro' }, ...pts.map((q) => ({ value: q.id, label: q.name }))], onChange),
        pts.length ? null : h('small.fh', 'Marque pontos no objeto: aba Objetos, card "Pontos".'));
    }
    case 'behavior': {
      const list = ctx.obj ? ctx.obj.behaviors.map((b) => ({ value: b.type, label: BEHAVIORS[b.type]?.label || b.type })) : [];
      if (!list.length) return h('div.muted', 'Sem comportamentos');
      return select(value || list[0].value, list, onChange);
    }
    case 'object': {
      const o = p.objects[value];
      const b = pickBtn(o ? o.name : param.allowNone !== false ? 'Nenhum' : 'Escolher...', o ? objThumb(p, o) : null, async () => {
        const v = await pickObject(p, { current: value, allowNone: true, title: param.label });
        if (v != null) { value = v; onChange(v); const no = p.objects[v]; b.querySelector('span').textContent = no ? no.name : 'Nenhum'; const im = b.querySelector('img'); if (im) im.remove(); if (no && objThumb(p, no)) b.prepend(h('img', { src: objThumb(p, no), alt: '' })); }
      }, o ? null : 'cube');
      return b;
    }
    case 'var': {
      const b = pickBtn(value || 'Escolher...', null, async () => {
        const v = await pickVar(p, value);
        if (v != null) { value = v; onChange(v); b.querySelector('span').textContent = v || 'Nenhuma'; }
      }, 'variable');
      return b;
    }
    case 'ivar': {
      const b = pickBtn(value || 'Escolher...', null, async () => {
        const v = await pickIVar(ctx.obj, value);
        if (v != null) { value = v; onChange(v); b.querySelector('span').textContent = v; }
      }, 'variable');
      return b;
    }
    case 'sound': {
      const s = p.sounds[value];
      const wrap = h('div.exprin');
      const b = pickBtn(s ? s.name : 'Nenhum', null, async () => {
        const v = await pickSound(p, value);
        if (v != null) { value = v; onChange(v); b.querySelector('span').textContent = p.sounds[v]?.name || 'Nenhum'; }
      }, 'sound');
      wrap.append(b, iconBtn('play', () => { const x = p.sounds[value]; if (x) { audio.unlock(); audio.play(x); } }, 'Ouvir', 'fx'));
      return wrap;
    }
    case 'music': {
      const s = p.sounds[value];
      const b = pickBtn(s ? s.name : 'Escolher...', null, async () => {
        const v = await pickMusic(p, value);
        if (v != null) { value = v; onChange(v); b.querySelector('span').textContent = p.sounds[v]?.name || ''; }
      }, 'music');
      return b;
    }
    default: {
      const inp = h('input.inp', { type: 'text' });
      inp.value = value ?? '';
      inp.addEventListener('change', () => onChange(inp.value));
      return inp;
    }
  }
}

/** Formulário completo de uma lista de parâmetros. values é alterado no lugar. */
export function paramsForm(params, values, ctx, onAnyChange) {
  const box = h('div.pform');
  for (const prm of params) {
    if (prm.hidden) continue;
    if (prm.showIf && !prm.showIf(values)) continue;
    const ctl = paramControl(prm, values[prm.id], (v) => { values[prm.id] = v; onAnyChange && onAnyChange(prm.id, v); }, ctx);
    box.appendChild(h('div.field', h('span.fl', prm.label), ctl, prm.help ? h('small.fh', prm.help) : null));
  }
  return box;
}

// ---------------------------------------------------------------- texto legível
/** Segmentos para mostrar um bloco: [{t:'texto'} | {chip, thumb, color}] */
export function blockSegments(def, node, project) {
  const segs = [];
  const tpl = def.text || def.label;
  const re = /\{(\w+)\}/g;
  let last = 0, m;
  while ((m = re.exec(tpl))) {
    if (m.index > last) segs.push({ t: tpl.slice(last, m.index) });
    segs.push(paramSeg(m[1], def, node, project));
    last = re.lastIndex;
  }
  if (last < tpl.length) segs.push({ t: tpl.slice(last) });
  return segs;
}
function paramSeg(id, def, node, project) {
  if (id === 'obj') {
    const o = project.objects[node.obj];
    return { chip: o ? o.name : '?', thumb: o ? objThumb(project, o) : null, kind: 'obj' };
  }
  const prm = def.params.find((x) => x.id === id);
  const v = node.params ? node.params[id] : undefined;
  if (!prm) return { chip: String(v ?? '') };
  switch (prm.type) {
    case 'object': { const o = project.objects[v]; return { chip: o ? o.name : prm.optional ? 'qualquer coisa' : 'nenhum', thumb: o ? objThumb(project, o) : null, kind: 'obj' }; }
    case 'point': { const o = project.objects[node.obj]; const q = o && o.points ? o.points.find((x) => x.id === v) : null; return { chip: q ? q.name : 'centro' }; }
    case 'compare': return { t: ' ' + (COMPARE_OPS.find((o) => o.value === v)?.sym || v) + ' ' };
    case 'choice': return { chip: prm.options?.find((o) => String(o.value) === String(v))?.label ?? String(v) };
    case 'bool': return { chip: v === true || v === 'true' ? 'sim' : 'não' };
    case 'sound': case 'music': return { chip: project.sounds[v]?.name || 'nenhum', kind: 'snd' };
    case 'scene': return { chip: project.scenes.find((s) => s.id === v)?.name || '?', kind: 'scene' };
    case 'color': return { swatch: v || '#fff' };
    case 'dir': return { chip: DIRECTIONS.find((d) => d.value === v)?.label || v };
    case 'ease': return { chip: EASES.find((d) => d.value === v)?.label || v };
    case 'particle': return { chip: PARTICLE_PRESETS[v]?.label || 'nenhum' };
    case 'behavior': return { chip: BEHAVIORS[v]?.label || v };
    case 'var': case 'ivar': return { chip: v || '?', kind: 'var' };
    case 'text': return v === '' || v == null ? { t: '' } : { chip: String(v), kind: 'txt' };
    default: return { chip: v === '' || v == null ? '0' : String(v), kind: 'val' };
  }
}

export { INST_PROPS };
