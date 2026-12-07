// =============================================================================
// assets/actions.js — "O que ele faz?": a pessoa escreve o que o objeto faz
// ("voa de um lado para o outro", "persegue o jogador e atira") e o objeto
// ganha os comportamentos certos. Funciona sem internet, por palavras.
// =============================================================================
import { findPlayer, addFromLibrary } from './library.js';
import { uid } from '../core/util.js';
import { norm } from './identity.js';

const B = (type, params = {}) => ({ id: uid('bh'), type, enabled: true, params });
const has = (t, re) => re.test(t);
const num = (t, re, def) => { const m = re.exec(t); return m ? Number(m[1]) : def; };

const VAI_VOLTA = /(lado para o outro|lado pro outro|vaivolta|de um lado|patrulh|ronda)/;
const VOA = /\b(voa|voando|voador|voadora|voar|plana|planando)/;
const SOBE_DESCE = /(sobedesce|cima pra baixo|cima para baixo|vertical)/;

/**
 * Cada regra: quando bate com a frase, devolve { add: [comportamentos], label }.
 * `k` é o fator de velocidade (rápido = 2, devagar = 0,5).
 */
const RULES = [
  { test: (t) => VOA.test(t) && (has(t, /(persegue|segue|atras|caca)/)), make: (c) => ({ add: [B('follow', { target: c.player, speed: Math.round(80 * c.k), range: 400, solids: false, autoFlip: true }), B('sine', { prop: 'y', amount: 4, period: 0.8 })], label: 'voa atrás do jogador' }) },
  { test: (t) => VOA.test(t) && SOBE_DESCE.test(t), make: (c) => ({ add: [B('patrol', { speed: Math.round(50 * c.k), gravity: 0, edges: false, distance: 64, vertical: true })], label: 'voa subindo e descendo' }) },
  { test: (t) => VOA.test(t) && VAI_VOLTA.test(t), make: (c) => ({ add: [B('patrol', { speed: Math.round(60 * c.k), gravity: 0, edges: false, distance: c.dist || 120, autoFlip: true }), B('sine', { prop: 'y', amount: 4, period: 0.8 })], label: 'voa de um lado para o outro' }) },
  { test: (t) => VOA.test(t), make: () => ({ add: [B('sine', { prop: 'y', amount: 5, period: 1.2 })], label: 'voa' }) },
  { test: (t) => SOBE_DESCE.test(t), make: (c) => ({ add: [B('patrol', { speed: Math.round(50 * c.k), gravity: 0, edges: false, distance: 64, vertical: true })], label: 'sobe e desce' }) },
  { test: (t) => has(t, /\bpulsa\b/), make: () => ({ add: [B('sine', { prop: 'size', amount: 0.15, period: 1.2 })], label: 'pulsa' }) },
  { test: (t) => VAI_VOLTA.test(t) || has(t, /\b(anda|andando|caminha|caminhando|passeia)\b/) && !has(t, /(analogico|controle|setas|teclado)/),
    make: (c) => (c.fly ? { add: [B('patrol', { speed: Math.round(60 * c.k), gravity: 0, edges: false, distance: c.dist || 120, autoFlip: true })], label: 'voa de um lado para o outro' }
      : { add: [B('patrol', { speed: Math.round(50 * c.k), gravity: 1200, edges: true, distance: c.dist || 0, autoFlip: true })], label: 'anda de um lado para o outro' }) },
  { test: (t) => has(t, /(analogico|controle|setas|teclado|eu controlo|jogador controla)/), make: (c) => ({ add: has(c.t, /(cima|todos os lados|todas as direcoes)/) ? [B('eight', { speed: 150 })] : [B('platform', {})], label: 'anda com o analógico', role: 'player' }) },
  { test: (t) => has(t, /(corre atras da bola|chuta)/), make: (c) => ({ add: [B('platform', { speed: 120, control: false }), B('chaser', { target: c.ball || c.player, jump: true, gap: 6 })], label: 'corre atrás da bola' }) },
  { test: (t) => has(t, /(persegue|segue|vai atras|corre atras|caca|perseguir|seguir)/), make: (c) => ({ add: [B('follow', { target: c.player, speed: Math.round(70 * c.k), range: c.fly ? 400 : 260, solids: !c.fly, autoFlip: true })], label: c.fly ? 'voa atrás do jogador' : 'persegue o jogador' }) },
  { test: (t) => has(t, /(atira|dispara|lanca|cospe|joga (bola|fogo|tiro))/), make: (c) => ({ add: [B('shooter', { bullet: c.bullet(has(c.t, /fogo/) ? 'fogo' : 'bolinha'), interval: num(c.t, /cada (\d+) segundo/, 1.5), aim: has(c.t, /(jogador|em mim|no heroi)/) ? c.player : '', angle: 180, range: 300 })], label: has(c.t, /(jogador|em mim)/) ? 'atira no jogador' : 'atira' }) },
  { test: (t) => has(t, /\b(gira|girando|roda|rodando|rodopia)\b/), make: (c) => ({ add: [B('rotate', { speed: Math.round(120 * c.k) })], label: 'gira' }) },
  { test: (t) => has(t, /(flutua|balanca|boia|boiando|levita)/), make: () => ({ add: [B('sine', { prop: 'y', amount: 6, period: 2 })], label: 'flutua' }) },
  { test: (t) => has(t, /(pisca|brilha|piscando)/), make: () => ({ add: [B('sine', { prop: 'opacity', amount: 0.5, period: 1 })], label: 'pisca' }) },
  { test: (t) => has(t, /(pulsa|cresce e diminui|aumenta e diminui)/), make: () => ({ add: [B('sine', { prop: 'size', amount: 0.15, period: 1.2 })], label: 'pulsa' }) },
  { test: (t) => has(t, /(machuca|mata|dano|perigo|fere|tira vida|queima)/), make: (c) => ({ add: [B('hazard', { target: c.player, damage: 1, stomp: has(c.t, /(pula em cima|pisa|pisar)/) })], label: 'machuca o jogador' }) },
  { test: (t) => has(t, /(pula em cima|pisa em cima|pisar em cima)/), make: (c) => ({ add: [B('hazard', { target: c.player, damage: 1, stomp: true })], label: 'morre se pularem em cima' }) },
  { test: (t) => has(t, /(pode ser pego|pode pegar|coleta|se pega|da ponto|vale ponto|soma ponto)/), make: (c) => ({ add: [B('collect', { by: c.player, var: c.pointsVar, amount: num(c.t, /(\d+) pontos?/, 1) })], label: 'pode ser pego e dá pontos' }) },
  { test: (t) => has(t, /(\d+) vidas?/) || has(t, /tem vida/), make: (c) => { const n = num(c.t, /(\d+) vidas?/, 3); return { add: [B('health', { hp: n, max: n, onDeath: 'destroy' })], label: 'tem ' + n + (n === 1 ? ' vida' : ' vidas') }; } },
  { test: (t) => has(t, /(some|desaparece|dura|sumir) (depois de |apos |em )?(\d+)/), make: (c) => { const s = num(c.t, /(\d+) segundo/, 3); return { add: [B('lifetime', { s, fade: true })], label: 'some depois de ' + s + ' s' }; } },
  { test: (t) => has(t, /(nao sai da tela|fica na tela|nao sai da cena)/), make: () => ({ add: [B('bound', { mode: 'scene' })], label: 'não sai da tela' }) },
  { test: (t) => has(t, /(atravessa as bordas|sai de um lado e aparece)/), make: () => ({ add: [B('wrap', {})], label: 'atravessa as bordas' }) },
  { test: (t) => has(t, /(quica|cai|gravidade|rola)/), make: () => ({ add: [B('physics', { gravity: 900, bounce: 0.6, friction: 0.4 })], label: 'cai e quica' }) },
  { test: (t) => has(t, /(arrasta|arrastar|arrastavel|mover com o dedo)/), make: () => ({ add: [B('drag', { axis: 'both' })], label: 'pode ser arrastado com o dedo' }) },
  { test: (t) => has(t, /(faz pular|mola|trampolim|joga pra cima)/), make: () => ({ add: [B('trampoline', { force: 720 })], label: 'faz o jogador pular alto' }) },
  { test: (t) => has(t, /(solido|parede|chao|bloqueia|ninguem passa)/), make: () => ({ add: [B('solid', {})], label: 'é sólido' }) },
];

/** Partes da frase: "voa de um lado para o outro e atira no jogador". */
const KEEP = [[/vai e volta/g, 'vaivolta'], [/vai e vem/g, 'vaivolta'], [/ida e volta/g, 'vaivolta'], [/pra la e pra ca/g, 'vaivolta'], [/para la e para ca/g, 'vaivolta'],
  [/sobe e desce/g, 'sobedesce'], [/cima e baixo/g, 'sobedesce'], [/(cresce|aumenta) e diminui/g, 'pulsa']];
function clauses(t) {
  for (const [re, w] of KEEP) t = t.replace(re, w);
  return t.split(/\s*(?:,|;| e depois | e tambem | e | tambem )\s*/).map((s) => s.trim()).filter(Boolean);
}

/**
 * Entende a frase. Devolve { behaviors, labels, missed, role }.
 * Não muda o projeto (só cria o objeto do tiro quando `apply` for chamado).
 */
export function understandActions(p, o, text, { createBullet = false } = {}) {
  const all = norm(text);
  const k = has(all, /(muito rapido|rapidissimo)/) ? 2.5 : has(all, /(rapido|depressa|veloz)/) ? 1.8 : has(all, /(devagar|lento|devagarinho)/) ? 0.5 : 1;
  const pl = findPlayer(p);
  const player = pl && pl !== o ? pl.id : '';
  const ball = Object.values(p.objects).find((x) => x.identity === 'bola' && x !== o);
  const bullets = {};
  const ctx = {
    k, fly: VOA.test(all), player, ball: ball ? ball.id : '', dist: num(all, /(\d+) (?:pixels|px|passos)/, 0) * (has(all, /passos/) ? 16 : 1),
    pointsVar: p.globals.some((g) => g.name === 'pontos') ? 'pontos' : (p.globals[0] ? p.globals[0].name : ''),
    bullet: (key) => {
      if (!createBullet) return 'tiro';
      if (!bullets[key]) { const b = addFromLibrary(p, key, { player: pl }); bullets[key] = b ? b.id : ''; }
      return bullets[key];
    },
  };
  const out = [], labels = [], missed = [];
  let role = null;
  // tenta a frase inteira primeiro em cada parte; cada parte pode ativar uma regra
  for (const part of clauses(all)) {
    const rule = RULES.find((r) => r.test(part));
    if (!rule) { missed.push(part); continue; }
    const r = rule.make({ ...ctx, t: part });
    for (const b of r.add) {
      const i = out.findIndex((x) => x.type === b.type);
      if (i >= 0) out[i] = b; else out.push(b);
    }
    labels.push(r.label);
    if (r.role) role = r.role;
  }
  return { behaviors: out, labels, missed, role };
}

/** Aplica no objeto: soma aos comportamentos que ele já tem (troca os do mesmo tipo). */
export function applyActions(p, o, text) {
  const r = understandActions(p, o, text, { createBullet: true });
  if (!r.behaviors.length) return r;
  // andar sozinho e ser controlado não combinam: o novo movimento substitui o antigo
  const MOVES = ['patrol', 'follow', 'platform', 'eight', 'chaser', 'physics'];
  const newMove = r.behaviors.some((b) => MOVES.includes(b.type));
  o.behaviors = o.behaviors.filter((b) => !r.behaviors.some((n) => n.type === b.type) && !(newMove && MOVES.includes(b.type)));
  o.behaviors.push(...r.behaviors);
  if (r.role) o.role = r.role;
  o.doesText = String(text).trim().slice(0, 80);
  return r;
}

export const ACTION_EXAMPLES = [
  'voa de um lado para o outro',
  'anda de um lado para o outro',
  'persegue o jogador',
  'atira no jogador a cada 2 segundos',
  'gira e machuca o jogador',
  'flutua e pode ser pego',
];
