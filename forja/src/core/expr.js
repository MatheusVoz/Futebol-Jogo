// =============================================================================
// core/expr.js — Fórmulas (expressões) seguras, sem eval.
//
//   pontos + 10            "Vidas: " & vidas        aleatorio(1, 6)
//   Herói.x + 32           este.angulo              distancia(Herói.x, Herói.y, toqueX, toqueY)
//   vidas > 0 e pontos >= 100
//
// compile(src) -> { fn(ctx), error }   (resultados em cache)
// O ctx fornecido pelo runtime implementa:
//   ctx.global(name)               -> valor da variável global (ou undefined)
//   ctx.member(objName, prop)      -> propriedade do objeto escolhido (Herói.x)
//   ctx.selfMember(prop)           -> propriedade da instância atual (este.x)
//   ctx.sys(name)                  -> valores do sistema (tempo, toqueX...)
// =============================================================================

const FUNCS = {
  aleatorio: (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)),
  sorteio: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  inteiro: (x) => Math.trunc(x),
  arred: (x, n = 0) => { const p = Math.pow(10, n); return Math.round(x * p) / p; },
  piso: (x) => Math.floor(x),
  teto: (x) => Math.ceil(x),
  abs: (x) => Math.abs(x),
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  limitar: (x, a, b) => Math.min(Math.max(x, a), b),
  raiz: (x) => Math.sqrt(x),
  seno: (d) => Math.sin((d * Math.PI) / 180),
  cosseno: (d) => Math.cos((d * Math.PI) / 180),
  distancia: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
  angulo: (x1, y1, x2, y2) => (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
  texto: (x) => String(x),
  numero: (x) => Number(x) || 0,
  tamanho: (s) => String(s).length,
  maiusculas: (s) => String(s).toUpperCase(),
  zeros: (n, d = 2) => String(Math.trunc(n)).padStart(d, '0'),
  tempoFormatado: (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  se: (c, a, b) => (c ? a : b),
  escolher: (...a) => a[Math.floor(Math.random() * a.length)],
  lerp: (a, b, t) => a + (b - a) * t,
};
// apelidos sem acento/inglês
const ALIAS = { random: 'aleatorio', int: 'inteiro', round: 'arred', floor: 'piso', ceil: 'teto', sqrt: 'raiz', sin: 'seno', cos: 'cosseno', distance: 'distancia', angle: 'angulo', clamp: 'limitar', str: 'texto', choose: 'escolher', if: 'se' };

export const EXPR_FUNCTIONS = [
  { name: 'aleatorio(a, b)', desc: 'número aleatório entre a e b' },
  { name: 'sorteio(a, b)', desc: 'número inteiro aleatório de a até b' },
  { name: 'inteiro(x)', desc: 'remove as casas decimais' },
  { name: 'arred(x)', desc: 'arredonda' },
  { name: 'abs(x)', desc: 'valor absoluto' },
  { name: 'min(a, b)', desc: 'o menor' },
  { name: 'max(a, b)', desc: 'o maior' },
  { name: 'limitar(x, min, max)', desc: 'mantém x entre min e max' },
  { name: 'distancia(x1, y1, x2, y2)', desc: 'distância entre dois pontos' },
  { name: 'angulo(x1, y1, x2, y2)', desc: 'ângulo de um ponto a outro' },
  { name: 'seno(graus)', desc: 'seno' },
  { name: 'cosseno(graus)', desc: 'cosseno' },
  { name: 'zeros(n, 3)', desc: 'número com zeros à esquerda (007)' },
  { name: 'tempoFormatado(seg)', desc: 'segundos como 1:05' },
  { name: 'escolher(a, b, c)', desc: 'escolhe um ao acaso' },
  { name: 'se(condição, a, b)', desc: 'a se verdadeiro, senão b' },
];

export const SYS_VALUES = {
  tempo: 'segundos desde o início da cena',
  tempototal: 'segundos desde o início do jogo',
  dt: 'duração do quadro (s)',
  telalargura: 'largura da tela (px)',
  telaaltura: 'altura da tela (px)',
  cenalargura: 'largura da cena',
  cenaaltura: 'altura da cena',
  toquex: 'X do último toque (na cena)',
  toquey: 'Y do último toque (na cena)',
  camerax: 'X do centro da câmera',
  cameray: 'Y do centro da câmera',
  analogicox: 'analógico horizontal (-1 a 1)',
  analogicoy: 'analógico vertical (-1 a 1)',
  fps: 'quadros por segundo',
  objetos: 'quantidade de objetos na cena',
  escuridao: 'escuridão da cena (0 a 100)',
  arg1: 'primeiro argumento da função',
  arg2: 'segundo argumento da função',
  retorno: 'valor devolvido pela última função',
  pi: '3,14159…',
};

const KEYWORDS = { e: 'and', and: 'and', ou: 'or', or: 'or', nao: 'not', não: 'not', not: 'not', verdadeiro: 'true', true: 'true', falso: 'false', false: 'false' };

// ---------------------------------------------------------------- Tokenizer
function tokenize(src) {
  const t = [];
  let i = 0;
  const isIdStart = (c) => /[\p{L}_]/u.test(c);
  const isId = (c) => /[\p{L}\p{N}_]/u.test(c);
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      // vírgula decimal brasileira: 1,5 dentro de número sem espaço só se seguido de dígito e não for separador de argumentos
      t.push({ k: 'num', v: parseFloat(src.slice(i, j)) });
      i = j; continue;
    }
    if (c === '"' || c === "'" || c === '“' || c === '”') {
      const close = c === '“' ? '”' : c;
      let j = i + 1, s = '';
      while (j < src.length && src[j] !== close && !(close === '"' && src[j] === '”')) { s += src[j]; j++; }
      if (j >= src.length) throw new Error('Texto sem aspas de fechamento');
      t.push({ k: 'str', v: s });
      i = j + 1; continue;
    }
    if (isIdStart(c)) {
      let j = i;
      while (j < src.length && isId(src[j])) j++;
      const word = src.slice(i, j);
      const kw = KEYWORDS[word.toLowerCase()];
      if (kw === 'true' || kw === 'false') t.push({ k: 'num', v: kw === 'true' ? 1 : 0 });
      else if (kw) t.push({ k: 'op', v: kw });
      else t.push({ k: 'id', v: word });
      i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (['<=', '>=', '!=', '<>', '==', '&&', '||'].includes(two)) {
      t.push({ k: 'op', v: two === '&&' ? 'and' : two === '||' ? 'or' : two === '<>' ? '!=' : two === '==' ? '=' : two });
      i += 2; continue;
    }
    if ('+-*/%^()<>=,.&!?:'.includes(c)) {
      t.push({ k: 'op', v: c === '!' ? 'not' : c });
      i++; continue;
    }
    if (c === '×') { t.push({ k: 'op', v: '*' }); i++; continue; }
    if (c === '÷') { t.push({ k: 'op', v: '/' }); i++; continue; }
    throw new Error(`Caractere inesperado "${c}"`);
  }
  return t;
}

// ---------------------------------------------------------------- Parser -> closures
function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const isOp = (v) => tokens[p] && tokens[p].k === 'op' && tokens[p].v === v;
  const expect = (v) => {
    if (!isOp(v)) throw new Error(`Esperava "${v}"`);
    p++;
  };
  const num = (v) => (typeof v === 'number' ? v : typeof v === 'string' ? (v.trim() === '' ? 0 : Number(v) || 0) : v ? 1 : 0);
  const truthy = (v) => (typeof v === 'string' ? v !== '' : !!v);
  const eq = (a, b) => (typeof a === 'string' || typeof b === 'string' ? String(a).toLowerCase() === String(b).toLowerCase() : a === b);

  function ternary() {
    const c = or();
    if (isOp('?')) {
      p++;
      const a = ternary();
      expect(':');
      const b = ternary();
      return (ctx) => (truthy(c(ctx)) ? a(ctx) : b(ctx));
    }
    return c;
  }
  function or() {
    let l = and();
    while (isOp('or')) { p++; const a = l, b = and(); l = (ctx) => (truthy(a(ctx)) || truthy(b(ctx)) ? 1 : 0); }
    return l;
  }
  function and() {
    let l = cmp();
    while (isOp('and')) { p++; const a = l, b = cmp(); l = (ctx) => (truthy(a(ctx)) && truthy(b(ctx)) ? 1 : 0); }
    return l;
  }
  function cmp() {
    let l = add();
    const t = peek();
    if (t && t.k === 'op' && ['=', '!=', '<', '<=', '>', '>='].includes(t.v)) {
      p++;
      const a = l, b = add(), op = t.v;
      l = (ctx) => {
        const x = a(ctx), y = b(ctx);
        switch (op) {
          case '=': return eq(x, y) ? 1 : 0;
          case '!=': return eq(x, y) ? 0 : 1;
          case '<': return x < y ? 1 : 0;
          case '<=': return x <= y ? 1 : 0;
          case '>': return x > y ? 1 : 0;
          default: return x >= y ? 1 : 0;
        }
      };
    }
    return l;
  }
  function add() {
    let l = mul();
    for (;;) {
      if (isOp('+')) {
        p++; const a = l, b = mul();
        l = (ctx) => { const x = a(ctx), y = b(ctx); return typeof x === 'string' || typeof y === 'string' ? fmt(x) + fmt(y) : num(x) + num(y); };
      } else if (isOp('-')) {
        p++; const a = l, b = mul(); l = (ctx) => num(a(ctx)) - num(b(ctx));
      } else if (isOp('&')) {
        p++; const a = l, b = mul(); l = (ctx) => fmt(a(ctx)) + fmt(b(ctx));
      } else break;
    }
    return l;
  }
  function mul() {
    let l = unary();
    for (;;) {
      if (isOp('*')) { p++; const a = l, b = unary(); l = (ctx) => num(a(ctx)) * num(b(ctx)); }
      else if (isOp('/')) { p++; const a = l, b = unary(); l = (ctx) => { const d = num(b(ctx)); return d === 0 ? 0 : num(a(ctx)) / d; }; }
      else if (isOp('%')) { p++; const a = l, b = unary(); l = (ctx) => { const d = num(b(ctx)); return d === 0 ? 0 : ((num(a(ctx)) % d) + d) % d; }; }
      else break;
    }
    return l;
  }
  function unary() {
    if (isOp('-')) { p++; const a = unary(); return (ctx) => -num(a(ctx)); }
    if (isOp('+')) { p++; return unary(); }
    if (isOp('not')) { p++; const a = unary(); return (ctx) => (truthy(a(ctx)) ? 0 : 1); }
    return power();
  }
  function power() {
    const base = primary();
    if (isOp('^')) { p++; const e = unary(); return (ctx) => Math.pow(num(base(ctx)), num(e(ctx))); }
    return base;
  }
  function args() {
    const list = [];
    expect('(');
    if (!isOp(')')) {
      list.push(ternary());
      while (isOp(',')) { p++; list.push(ternary()); }
    }
    expect(')');
    return list;
  }
  function primary() {
    const t = peek();
    if (!t) throw new Error('Fórmula incompleta');
    if (t.k === 'num') { p++; const v = t.v; return () => v; }
    if (t.k === 'str') { p++; const v = t.v; return () => v; }
    if (isOp('(')) { p++; const e = ternary(); expect(')'); return e; }
    if (t.k === 'id') {
      p++;
      const name = t.v;
      const lower = name.toLowerCase();
      // função
      if (isOp('(')) {
        const fname = ALIAS[lower] || Object.keys(FUNCS).find((k) => k.toLowerCase() === lower);
        if (!fname || !FUNCS[fname]) throw new Error(`Função desconhecida "${name}"`);
        const f = FUNCS[fname];
        const a = args();
        return (ctx) => f(...a.map((x) => num(x(ctx))));
      }
      // membro: Obj.prop
      if (isOp('.')) {
        p++;
        const m = peek();
        if (!m || m.k !== 'id') throw new Error(`Esperava uma propriedade depois de "${name}."`);
        p++;
        const prop = m.v.toLowerCase();
        if (lower === 'este' || lower === 'self') return (ctx) => ctx.selfMember(prop);
        return (ctx) => ctx.member(name, prop);
      }
      if (lower === 'pi') return () => Math.PI;
      return (ctx) => {
        const g = ctx.global(name);
        if (g !== undefined) return g;
        return ctx.sys(lower);
      };
    }
    throw new Error(`Símbolo inesperado "${t.v}"`);
  }

  const root = ternary();
  if (p < tokens.length) throw new Error(`Símbolo inesperado "${tokens[p].v}"`);
  return root;
}

/** Formata número para texto (sem 0.30000000004). */
export function fmt(v) {
  if (typeof v === 'number') {
    if (!isFinite(v)) return '0';
    if (Number.isInteger(v)) return String(v);
    return String(Math.round(v * 1000) / 1000);
  }
  return String(v ?? '');
}

const cache = new Map();
const NUM_RE = /^\s*-?\d+(\.\d+)?\s*$/;

export function compile(src) {
  if (typeof src === 'number') return { fn: () => src };
  src = String(src ?? '');
  let c = cache.get(src);
  if (c) return c;
  if (NUM_RE.test(src)) {
    const v = parseFloat(src);
    c = { fn: () => v };
  } else if (src.trim() === '') {
    c = { fn: () => 0 };
  } else {
    try {
      c = { fn: parse(tokenize(src)) };
    } catch (e) {
      c = { fn: () => 0, error: e.message };
    }
  }
  if (cache.size > 4000) cache.clear();
  cache.set(src, c);
  return c;
}

/** Valida uma fórmula. Retorna null se ok, ou a mensagem de erro. */
export function validate(src) {
  return compile(src).error || null;
}

export function evaluate(src, ctx) {
  try {
    return compile(src).fn(ctx);
  } catch (e) {
    return 0;
  }
}
