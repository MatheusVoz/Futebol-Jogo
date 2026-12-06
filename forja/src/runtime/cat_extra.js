// =============================================================================
// runtime/cat_extra.js — Diálogos, funções, luz e escuridão.
// =============================================================================
import { defCond, defAct, defBehavior } from './catalog.js';

// ---------------------------------------------------------------- Diálogo
defAct('sys.dialog', {
  cat: 'sys', label: 'Diálogo', text: 'Diálogo {name} "{text}"', icon: 'dialog',
  help: 'O jogo pausa enquanto o diálogo está aberto. Vários diálogos seguidos entram em fila.',
  params: [
    { id: 'text', label: 'fala', type: 'text', default: 'Olá, viajante!' },
    { id: 'name', label: 'quem fala', type: 'text', default: '' },
    { id: 'portrait', label: 'retrato', type: 'object', default: '' },
    { id: 'pos', label: 'posição', type: 'choice', default: 'bottom', options: [{ value: 'bottom', label: 'Embaixo' }, { value: 'top', label: 'Em cima' }] },
    { id: 'speed', label: 'letras por segundo (0 = na hora)', type: 'number', default: 40 },
    { id: 'tag', label: 'marcador', type: 'text', default: '', help: 'Usado pela condição "Ao fechar diálogo".' },
  ],
  run: (rt, _, P) => {
    rt.say({
      text: P.s('text'), name: P.s('name'), portrait: P.raw('portrait') || '',
      pos: P.raw('pos') || 'bottom', speed: Math.max(0, P.n('speed')), tag: String(P.s('tag') || '').trim(),
    });
  },
});

defCond('sys.dialogClosed', {
  cat: 'sys', label: 'Ao fechar diálogo', text: 'Ao fechar o diálogo {tag}', trigger: true, icon: 'dialog',
  params: [{ id: 'tag', label: 'marcador (vazio = qualquer um)', type: 'text', default: '' }],
  test: (rt, P) => {
    const set = rt.closedNow;
    if (!set || !set.size) return false;
    const tag = String(P.s('tag') || '').trim();
    return tag ? set.has(tag) : true;
  },
});

// ---------------------------------------------------------------- Funções
defAct('fn.call', {
  cat: 'fn', label: 'Chamar função', text: 'Chamar {name} ({a}, {b})', icon: 'func',
  help: 'Roda na hora os eventos "Ao chamar função" com este nome. Dentro deles, use arg1 e arg2.',
  params: [
    { id: 'name', label: 'nome', type: 'text', default: 'minhaFuncao' },
    { id: 'a', label: 'arg1', type: 'expr', default: '0' },
    { id: 'b', label: 'arg2', type: 'expr', default: '0' },
  ],
  run: (rt, _, P) => { rt.callFunction(P.s('name'), [P.v('a'), P.v('b')]); },
});

defAct('fn.return', {
  cat: 'fn', label: 'Devolver valor', text: 'Devolver {value}', icon: 'back',
  help: 'Depois de "Chamar função", o valor fica em retorno.',
  params: [{ id: 'value', label: 'valor', type: 'expr', default: '0' }],
  run: (rt, _, P) => { if (rt.fnCall) rt.fnCall.ret = P.v('value'); },
});

defCond('fn.on', {
  cat: 'fn', label: 'Ao chamar função', text: 'Ao chamar a função {name}', trigger: true, icon: 'func',
  params: [{ id: 'name', label: 'nome', type: 'text', default: 'minhaFuncao' }],
  test: (rt, P) => !!rt.fnCall && rt.fnCall.name === String(P.s('name')).trim().toLowerCase(),
});

defCond('fn.compareArg', {
  cat: 'fn', label: 'Comparar argumento', text: 'arg{n} {op} {value}', icon: 'compare',
  params: [
    { id: 'n', label: 'argumento', type: 'choice', default: '1', options: [{ value: '1', label: 'arg1' }, { value: '2', label: 'arg2' }] },
    { id: 'op', label: 'comparação', type: 'compare', default: '=' },
    { id: 'value', label: 'valor', type: 'expr', default: '0' },
  ],
  test: (rt, P) => {
    const args = rt.fnCall ? rt.fnCall.args : [];
    const a = args[P.raw('n') === '2' ? 1 : 0];
    const b = P.v('value');
    const op = P.raw('op');
    if (typeof a === 'string' || typeof b === 'string') {
      const x = String(a ?? '').toLowerCase(), y = String(b ?? '').toLowerCase();
      return op === '!=' ? x !== y : op === '=' ? x === y : false;
    }
    const x = Number(a) || 0, y = Number(b) || 0;
    switch (op) {
      case '!=': return x !== y; case '<': return x < y; case '<=': return x <= y;
      case '>': return x > y; case '>=': return x >= y; default: return x === y;
    }
  },
});

// ---------------------------------------------------------------- Escuridão
defAct('cam.darkness', {
  cat: 'cam', label: 'Escuridão', text: 'Escuridão em {amount}% ({dur} s)', icon: 'moon',
  help: 'Objetos com o comportamento Luz iluminam a escuridão. 0% desliga.',
  params: [
    { id: 'amount', label: 'quanto (0 a 100)', type: 'number', default: 85 },
    { id: 'color', label: 'cor', type: 'color', default: '#05060f' },
    { id: 'dur', label: 'transição (s)', type: 'number', default: 0.5 },
  ],
  run: (rt, _, P) => rt.setDarkness(P.n('amount') / 100, P.raw('color') || '#05060f', P.n('dur')),
});

defCond('cam.isDark', {
  cat: 'cam', label: 'Comparar escuridão', text: 'Escuridão {op} {value}%', icon: 'moon',
  params: [{ id: 'op', label: 'comparação', type: 'compare', default: '>' }, { id: 'value', label: 'valor', type: 'number', default: 50 }],
  test: (rt, P) => {
    const x = Math.round((rt.dark ? rt.dark.amount : 0) * 100), y = P.n('value');
    switch (P.raw('op')) {
      case '!=': return x !== y; case '<': return x < y; case '<=': return x <= y;
      case '>': return x > y; case '>=': return x >= y; default: return x === y;
    }
  },
});

// ---------------------------------------------------------------- Luz
defBehavior('light', {
  label: 'Luz', group: 'Efeitos', icon: 'bulb', kinds: ['sprite', 'shape', 'tiled', 'text'],
  desc: 'Ilumina ao redor do objeto quando a cena está escura (Cena > Escuridão ou ação Escuridão).',
  params: [
    { id: 'radius', label: 'Raio', type: 'number', default: 110 },
    { id: 'intensity', label: 'Intensidade (%)', type: 'number', default: 100 },
    { id: 'color', label: 'Cor do brilho', type: 'color', default: '#ffcf80' },
    { id: 'glow', label: 'Brilho colorido (%)', type: 'number', default: 25 },
    { id: 'flicker', label: 'Tremular (tocha)', type: 'bool', default: false },
  ],
  init(rt, inst, st) { st.seed = Math.random() * 100; st.r = st.params.radius; },
  acts: {
    radius: {
      label: 'Mudar raio da luz', text: '{obj}: raio da luz = {r}', icon: 'bulb',
      params: [{ id: 'r', label: 'raio', type: 'expr', default: '150' }],
      run: (rt, inst, st, P) => { st.params = { ...st.params, radius: Math.max(0, P.n('r')) }; },
    },
    color: {
      label: 'Mudar cor da luz', text: '{obj}: cor da luz {c}', icon: 'palette',
      params: [{ id: 'c', label: 'cor', type: 'color', default: '#80c0ff' }],
      run: (rt, inst, st, P) => { st.params = { ...st.params, color: P.raw('c') || '#ffffff' }; },
    },
  },
  exprs: { raio: (inst, st) => st.params.radius },
});
