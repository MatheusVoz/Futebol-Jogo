// =============================================================================
// runtime/catalog.js — Registro dos BLOCOS (condições, ações) e COMPORTAMENTOS.
//
// Cada bloco tem metadados para o editor (rótulo, texto, parâmetros, categoria)
// e a implementação usada pelo runtime. O editor só lê os metadados.
//
// defCond(type, { cat, label, text, params, scope:'global'|'object', kinds?, trigger?, loop?,
//                 test(rt,P,ctx) | pick(rt,inst,P,ctx) | custom(rt,ctx,cond,P) })
// defAct(type,  { cat, label, text, params, scope, kinds?, run(rt, inst|null, P, ctx) })
// defBehavior(type, { label, desc, icon, group, params, kinds?, init, tick, conds, acts, exprs })
//
// Tipos de parâmetro: number, text (com {fórmulas}), expr, object, choice, bool, color,
//   sound, music, scene, var, ivar, anim, key, button, particle, ease, compare, dir, behavior
// =============================================================================

export const CONDS = {};
export const ACTS = {};
export const BEHAVIORS = {};

export const CATEGORIES = {
  sys: { label: 'Sistema', color: '#8b6cff', icon: 'gear' },
  time: { label: 'Tempo', color: '#ff5d8f', icon: 'clock' },
  var: { label: 'Variáveis', color: '#f5a524', icon: 'variable' },
  touch: { label: 'Toque', color: '#2fc28a', icon: 'touch' },
  ctl: { label: 'Controles', color: '#18b5c9', icon: 'gamepad' },
  obj: { label: 'Objeto', color: '#3d8bff', icon: 'cube' },
  move: { label: 'Movimento', color: '#ff7a3d', icon: 'move' },
  look: { label: 'Aparência', color: '#e05bd8', icon: 'eye' },
  snd: { label: 'Som', color: '#f2577a', icon: 'sound' },
  cam: { label: 'Câmera e tela', color: '#7a8cff', icon: 'camera' },
  beh: { label: 'Comportamento', color: '#ff9f1c', icon: 'magic' },
  fn: { label: 'Funções', color: '#5fb3a1', icon: 'func' },
};

export const COMPARE_OPS = [
  { value: '=', label: 'igual a', sym: '=' },
  { value: '!=', label: 'diferente de', sym: '≠' },
  { value: '<', label: 'menor que', sym: '<' },
  { value: '<=', label: 'menor ou igual a', sym: '≤' },
  { value: '>', label: 'maior que', sym: '>' },
  { value: '>=', label: 'maior ou igual a', sym: '≥' },
];

export function compare(a, op, b) {
  if (typeof a === 'string' || typeof b === 'string') {
    const x = String(a).toLowerCase(), y = String(b).toLowerCase();
    if (op === '=') return x === y;
    if (op === '!=') return x !== y;
  }
  a = Number(a) || 0; b = Number(b) || 0;
  switch (op) {
    case '=': return Math.abs(a - b) < 1e-9;
    case '!=': return Math.abs(a - b) >= 1e-9;
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    default: return false;
  }
}

export const DIRECTIONS = [
  { value: 'left', label: 'esquerda' },
  { value: 'right', label: 'direita' },
  { value: 'up', label: 'cima' },
  { value: 'down', label: 'baixo' },
];

export const EASES = [
  { value: 'linear', label: 'Linear' },
  { value: 'outQuad', label: 'Suave' },
  { value: 'inOutQuad', label: 'Suave nas pontas' },
  { value: 'outBack', label: 'Passa e volta' },
  { value: 'outBounce', label: 'Quicando' },
  { value: 'outElastic', label: 'Elástico' },
];

export const BUTTON_KEYS = [
  { value: 'A', label: 'A (pular)' },
  { value: 'B', label: 'B (ação/tiro)' },
  { value: 'C', label: 'C' },
  { value: 'D', label: 'D' },
];

export const KEYS = [
  'Espaço', 'Enter', 'Esquerda', 'Direita', 'Cima', 'Baixo', 'Shift', 'Esc',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), ...'0123456789'.split(''),
];

export function defCond(type, def) { CONDS[type] = { type, scope: 'global', params: [], ...def }; }
export function defAct(type, def) { ACTS[type] = { type, scope: 'global', params: [], ...def }; }

export function defBehavior(type, def) {
  const b = { type, params: [], conds: {}, acts: {}, exprs: {}, kinds: ['sprite', 'shape', 'tiled', 'text'], ...def };
  BEHAVIORS[type] = b;
  // registra blocos de comportamento como condições/ações de objeto
  for (const [k, c] of Object.entries(b.conds)) {
    CONDS[`b:${type}:${k}`] = {
      type: `b:${type}:${k}`, cat: 'beh', scope: 'object', behavior: type, params: [], ...c,
      pick: c.pick ? (rt, inst, P, ctx) => { const st = rt.behState(inst, type); return st ? c.pick(rt, inst, st, P, ctx) : false; } : undefined,
    };
  }
  for (const [k, a] of Object.entries(b.acts)) {
    ACTS[`b:${type}:${k}`] = {
      type: `b:${type}:${k}`, cat: 'beh', scope: 'object', behavior: type, params: [], ...a,
      run: (rt, inst, P, ctx) => { const st = rt.behState(inst, type); if (st) a.run(rt, inst, st, P, ctx); },
    };
  }
}

/** Valores padrão dos parâmetros de um comportamento. */
export function behaviorDefaults(type) {
  const b = BEHAVIORS[type];
  const out = {};
  if (b) for (const p of b.params) out[p.id] = p.default;
  return out;
}

/** Valores padrão dos parâmetros de um bloco. */
export function blockDefaults(def) {
  const out = {};
  for (const p of def.params) out[p.id] = p.default !== undefined ? p.default : p.type === 'number' ? 0 : p.type === 'compare' ? '=' : '';
  return out;
}

/** Blocos disponíveis para um tipo de objeto (filtra por tipo/comportamentos). */
export function blocksForObject(table, obj) {
  const list = [];
  for (const def of Object.values(table)) {
    if (def.scope !== 'object') continue;
    if (def.hidden) continue;
    if (def.kinds && !def.kinds.includes(obj.kind)) continue;
    if (def.behavior && !obj.behaviors.some((b) => b.type === def.behavior)) continue;
    list.push(def);
  }
  return list;
}

export function globalBlocks(table, cat) {
  return Object.values(table).filter((d) => d.scope === 'global' && !d.hidden && (!cat || d.cat === cat));
}
