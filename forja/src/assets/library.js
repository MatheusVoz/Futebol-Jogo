// =============================================================================
// assets/library.js — Itens PRONTOS: objetos com arte + comportamentos já
// configurados. Adicionar um item cria o tipo de objeto no projeto e liga as
// referências automáticas:
//   '@player'        -> objeto do jogador (primeiro com Plataforma/8 Direções controlado)
//   '@var:nome'      -> cria a variável global se não existir
//   '@sound:preset'  -> adiciona o som pronto ao projeto
// =============================================================================
import { renderSprite } from './art.js';
import { renderBackground, BG_VERSION } from './backgrounds.js';
import { SFX_PRESETS, SONGS } from './sounds.js';
import { addObject, addImage, objList } from '../core/project.js';
import { uid } from '../core/util.js';

const B = (type, params = {}) => ({ type, params });
const solid = [B('solid')];
const hero = (move = 'platform') => [
  move === 'eight' ? B('eight', { speed: 140 }) : B('platform'),
  B('camera'),
  B('health', { hp: 3, max: 3, onDeath: 'restart', syncVar: '@var:vidas' }),
];
const enemyPatrol = (speed = 50, stomp = true) => [B('patrol', { speed }), B('hazard', { target: '@player', stomp })];

export const LIBRARY_CATEGORIES = [
  { id: 'personagens', label: 'Personagens' },
  { id: 'inimigos', label: 'Inimigos' },
  { id: 'itens', label: 'Itens' },
  { id: 'blocos', label: 'Blocos' },
  { id: 'cima', label: 'Visão de cima' },
  { id: 'nave', label: 'Nave espacial' },
  { id: 'decoracao', label: 'Decoração' },
  { id: 'interface', label: 'Controles e interface' },
  { id: 'formas', label: 'Formas e texto' },
];

// kind padrão: sprite. collision: fração da caixa (x,y,w,h).
export const LIBRARY = [
  // ---------------- personagens
  ...['heroi', 'heroina', 'ninja', 'robo', 'astronauta', 'gato', 'sapo'].map((k) => ({
    key: k, cat: 'personagens', sprite: k, role: 'player', behaviors: hero(), collision: { x: 0.22, y: 0.12, w: 0.56, h: 0.88 },
    desc: 'Jogador com Plataforma, Câmera e Vida.', askMove: true,
  })),
  // ---------------- inimigos
  { key: 'slime', cat: 'inimigos', sprite: 'slime', behaviors: enemyPatrol(45), collision: { x: 0.08, y: 0.45, w: 0.84, h: 0.55 }, desc: 'Anda e vira. Pule em cima para derrotar.' },
  { key: 'slimeAzul', cat: 'inimigos', sprite: 'slimeAzul', behaviors: enemyPatrol(80), collision: { x: 0.08, y: 0.45, w: 0.84, h: 0.55 }, desc: 'Slime mais rápido.' },
  { key: 'cogumelo', cat: 'inimigos', sprite: 'cogumelo', behaviors: enemyPatrol(40), collision: { x: 0.12, y: 0.2, w: 0.76, h: 0.8 }, desc: 'Anda e vira. Pule em cima.' },
  { key: 'espinhudo', cat: 'inimigos', sprite: 'espinhudo', behaviors: enemyPatrol(35, false), collision: { x: 0.12, y: 0.4, w: 0.76, h: 0.6 }, desc: 'Não dá para pisar: tem espinhos!' },
  { key: 'morcego', cat: 'inimigos', sprite: 'morcego', behaviors: [B('follow', { target: '@player', speed: 60, range: 200, solids: false }), B('sine', { prop: 'y', amount: 6, period: 1 }), B('hazard', { target: '@player', stomp: true })], collision: { x: 0.2, y: 0.25, w: 0.6, h: 0.5 }, desc: 'Voa atrás do jogador quando ele chega perto.' },
  { key: 'fantasma', cat: 'inimigos', sprite: 'fantasma', behaviors: [B('follow', { target: '@player', speed: 40, range: 260, solids: false }), B('sine', { prop: 'opacity', amount: 40, period: 2 }), B('hazard', { target: '@player' })], collision: { x: 0.15, y: 0.15, w: 0.7, h: 0.75 }, desc: 'Atravessa paredes e persegue.' },
  { key: 'abelha', cat: 'inimigos', sprite: 'abelha', behaviors: [B('sine', { prop: 'x', amount: 40, period: 3 }), B('hazard', { target: '@player', stomp: true })], collision: { x: 0.15, y: 0.35, w: 0.7, h: 0.55 }, desc: 'Voa de um lado para o outro.' },
  { key: 'caveira', cat: 'inimigos', sprite: 'caveira', behaviors: [B('sine', { prop: 'y', amount: 24, period: 2.5 }), B('hazard', { target: '@player' })], collision: { x: 0.18, y: 0.15, w: 0.64, h: 0.75 }, desc: 'Sobe e desce flutuando.' },
  { key: 'planta', cat: 'inimigos', sprite: 'planta', behaviors: [B('hazard', { target: '@player' })], collision: { x: 0.2, y: 0.1, w: 0.6, h: 0.9 }, desc: 'Fica parada mordendo.' },
  { key: 'torreta', cat: 'inimigos', sprite: 'metal', name: 'Torreta', behaviors: [...solid, B('shooter', { bullet: '@lib:fogo', interval: 2, aim: '@player', range: 260 })], desc: 'Bloco que atira bolas de fogo no jogador.' },
  // ---------------- itens
  { key: 'moeda', cat: 'itens', sprite: 'moeda', behaviors: [B('collect', { by: '@player', var: '@var:moedas', amount: 1, sound: '@sound:moeda', effect: 'brilho' })], desc: 'Soma 1 em "moedas" quando o jogador pega.' },
  { key: 'gema', cat: 'itens', sprite: 'gema', behaviors: [B('collect', { by: '@player', var: '@var:gemas', amount: 1, sound: '@sound:gema', effect: 'brilho' }), B('sine', { prop: 'y', amount: 3, period: 1.5 })], desc: 'Soma 1 em "gemas".' },
  { key: 'coracao', cat: 'itens', sprite: 'coracao', behaviors: [B('collect', { by: '@player', var: '', amount: 0, heal: 1, sound: '@sound:powerup', effect: 'coracoes' }), B('sine', { prop: 'y', amount: 3, period: 1.2 })], desc: 'Recupera 1 de vida.' },
  { key: 'estrela', cat: 'itens', sprite: 'estrela', behaviors: [B('collect', { by: '@player', var: '@var:pontos', amount: 50, sound: '@sound:powerup', effect: 'confete' }), B('sine', { prop: 'size', amount: 12, period: 1 })], desc: 'Vale 50 pontos.' },
  { key: 'maca', cat: 'itens', sprite: 'maca', behaviors: [B('collect', { by: '@player', var: '@var:pontos', amount: 10, sound: '@sound:moeda', effect: 'brilho' })], desc: 'Vale 10 pontos.' },
  { key: 'chave', cat: 'itens', sprite: 'chave', behaviors: [B('collect', { by: '@player', var: '@var:chaves', amount: 1, sound: '@sound:powerup', effect: 'brilho' }), B('sine', { prop: 'y', amount: 3, period: 1.4 })], desc: 'Soma 1 em "chaves".' },
  { key: 'pocao', cat: 'itens', sprite: 'pocao', behaviors: [B('collect', { by: '@player', var: '', amount: 0, heal: 3, sound: '@sound:magia', effect: 'bolhas' })], desc: 'Cura 3 de vida.' },
  { key: 'bau', cat: 'itens', sprite: 'bau', behaviors: [], desc: 'Tem as animações "fechado" e "aberto".' },
  { key: 'bandeira', cat: 'itens', sprite: 'bandeira', behaviors: [], collision: { x: 0.1, y: 0, w: 0.8, h: 1 }, desc: 'Chegada da fase (use um evento de colisão).' },
  { key: 'porta', cat: 'itens', sprite: 'porta', behaviors: [], desc: 'Porta com animações "fechada" e "aberta".' },
  { key: 'mola', cat: 'itens', sprite: 'mola', behaviors: [B('trampoline', { force: 720, sound: '@sound:mola' }), B('solid')], collision: { x: 0.1, y: 0.4, w: 0.8, h: 0.6 }, desc: 'Lança quem pular em cima.' },
  { key: 'bomba', cat: 'itens', sprite: 'bomba', behaviors: [B('physics', { bounce: 0.3, roll: false })], desc: 'Cai e quica.' },
  { key: 'bola', cat: 'itens', sprite: 'bola', behaviors: [B('physics', { pushBy: '@player', bounce: 0.65 })], collision: { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }, desc: 'Bola com física: o jogador chuta!' },
  { key: 'alvo', cat: 'itens', sprite: 'alvo', behaviors: [], desc: 'Alvo para tocar ou acertar.' },
  { key: 'gol', cat: 'itens', sprite: 'gol', behaviors: [], layer: 'fundo', desc: 'Trave de futebol.' },
  // ---------------- blocos
  ...['grama', 'terra', 'pedra', 'tijolo', 'madeira', 'surpresa', 'gelo', 'areia', 'neve', 'metal'].map((k) => ({ key: k, cat: 'blocos', sprite: k, behaviors: solid, tile: true, desc: 'Bloco sólido.' })),
  { key: 'ponte', cat: 'blocos', sprite: 'ponte', behaviors: [B('jumpthru')], collision: { x: 0, y: 0.1, w: 1, h: 0.35 }, tile: true, desc: 'Dá para subir por baixo.' },
  { key: 'nuvem', cat: 'blocos', sprite: 'nuvem', behaviors: [B('jumpthru')], collision: { x: 0.05, y: 0.2, w: 0.9, h: 0.5 }, desc: 'Plataforma que dá para subir por baixo.' },
  { key: 'plataformaMovel', cat: 'blocos', sprite: 'madeira', name: 'Plataforma_móvel', behaviors: [B('solid'), B('sine', { prop: 'x', amount: 48, period: 4, random: false })], desc: 'Bloco sólido que vai e volta (carrega o jogador).' },
  { key: 'espinhos', cat: 'blocos', sprite: 'espinhos', behaviors: [B('hazard', { target: '@player' })], collision: { x: 0.05, y: 0.55, w: 0.9, h: 0.45 }, tile: true, desc: 'Machuca quem encosta.' },
  { key: 'lava', cat: 'blocos', sprite: 'lava', behaviors: [B('hazard', { target: '@player', damage: 3 })], collision: { x: 0, y: 0.3, w: 1, h: 0.7 }, tile: true, desc: 'Muito perigosa!' },
  { key: 'agua', cat: 'blocos', sprite: 'agua', behaviors: [], tile: true, layer: 'principal', desc: 'Decoração de água.' },
  // ---------------- visão de cima
  { key: 'pisoGrama', cat: 'cima', sprite: 'pisoGrama', kind: 'tiled', size: 8, behaviors: [], layer: 'fundo', desc: 'Chão que se repete (estique para cobrir a cena).' },
  { key: 'pisoPedra', cat: 'cima', sprite: 'pisoPedra', kind: 'tiled', size: 6, behaviors: [], layer: 'fundo', desc: 'Chão de pedra que se repete.' },
  { key: 'pisoMadeira', cat: 'cima', sprite: 'pisoMadeira', kind: 'tiled', size: 6, behaviors: [], layer: 'fundo', desc: 'Assoalho que se repete.' },
  { key: 'caminho', cat: 'cima', sprite: 'caminho', kind: 'tiled', size: 4, behaviors: [], layer: 'fundo', desc: 'Caminho de terra.' },
  { key: 'parede', cat: 'cima', sprite: 'parede', behaviors: solid, tile: true, desc: 'Parede sólida.' },
  { key: 'arvoreCima', cat: 'cima', sprite: 'arvore', name: 'Árvore_sólida', behaviors: solid, collision: { x: 0.35, y: 0.62, w: 0.3, h: 0.35 }, desc: 'Árvore que bloqueia a passagem.' },
  { key: 'rochaCima', cat: 'cima', sprite: 'rocha', name: 'Rocha_sólida', behaviors: solid, desc: 'Rocha que bloqueia.' },
  { key: 'placa', cat: 'cima', sprite: 'placa', behaviors: [], desc: 'Use um evento para mostrar uma mensagem.' },
  // ---------------- nave
  { key: 'nave', cat: 'nave', sprite: 'nave', role: 'player', behaviors: [B('eight', { speed: 220, autoFlip: false, autoAnim: false }), B('bound', { mode: 'screen' }), B('health', { hp: 3, max: 3, onDeath: 'nothing', syncVar: '@var:vidas', knockback: 0 })], collision: { x: 0.2, y: 0.15, w: 0.6, h: 0.75 }, desc: 'Nave do jogador (8 direções, não sai da tela).' },
  { key: 'laser', cat: 'nave', sprite: 'laser', behaviors: [B('bullet', { speed: 480, rotate: true, onSolid: 'destroy', life: 2 }), B('destroyOutside')], desc: 'Tiro que vai reto.', angle: -90 },
  { key: 'ovni', cat: 'nave', sprite: 'ovni', behaviors: [B('bullet', { speed: 70, life: 0, onSolid: 'pass' }), B('sine', { prop: 'x', amount: 30, period: 2 }), B('hazard', { target: '@player', noHealth: 'destroy' }), B('destroyOutside', { margin: 80 })], desc: 'Disco voador inimigo.', angle: 90 },
  { key: 'caca', cat: 'nave', sprite: 'caca', behaviors: [B('bullet', { speed: 110, life: 0, onSolid: 'pass' }), B('hazard', { target: '@player', noHealth: 'destroy' }), B('destroyOutside', { margin: 80 })], desc: 'Nave inimiga que desce.', angle: 90 },
  { key: 'asteroide', cat: 'nave', sprite: 'asteroide', behaviors: [B('bullet', { speed: 70, life: 0, onSolid: 'pass' }), B('rotate', { speed: 60 }), B('hazard', { target: '@player', noHealth: 'destroy' }), B('destroyOutside', { margin: 80 })], desc: 'Pedra espacial que gira.', angle: 90 },
  { key: 'bolinha', cat: 'nave', sprite: 'bolinha', behaviors: [B('bullet', { speed: 160, onSolid: 'destroy' }), B('hazard', { target: '@player', noHealth: 'destroy' }), B('destroyOutside')], desc: 'Tiro inimigo.' },
  { key: 'fogo', cat: 'nave', sprite: 'fogo', behaviors: [B('bullet', { speed: 150, onSolid: 'destroy', rotate: true }), B('hazard', { target: '@player' }), B('destroyOutside')], desc: 'Bola de fogo.' },
  { key: 'explosao', cat: 'nave', sprite: 'explosao', behaviors: [B('lifetime', { s: 0.45, fade: false })], desc: 'Animação de explosão que some sozinha.' },
  { key: 'capsula', cat: 'nave', sprite: 'capsula', behaviors: [B('collect', { by: '@player', var: '@var:pontos', amount: 25, sound: '@sound:powerup', effect: 'brilho' }), B('bullet', { speed: 60, life: 0, onSolid: 'pass' }), B('destroyOutside')], desc: 'Bônus que desce.', angle: 90 },
  // ---------------- decoração
  ...['arvore', 'pinheiro', 'arbusto', 'flor', 'rocha', 'cerca', 'nuvemDeco', 'tocha', 'cristal', 'gramaDeco'].map((k) => ({ key: k, cat: 'decoracao', sprite: k, behaviors: [], layer: 'fundo', desc: 'Decoração (fica atrás dos personagens).' })),
  // ---------------- interface
  { key: 'analogico', cat: 'interface', kind: 'joystick', name: 'Analógico', w: 120, h: 120, props: { color: '#ffffff', floating: false, mode: 'all' }, layer: 'hud', desc: 'Move o jogador (Plataforma e 8 Direções usam sozinhos).' },
  { key: 'botaoA', cat: 'interface', kind: 'button', name: 'Botão_Pular', w: 80, h: 80, props: { key: 'A', label: '', icon: 'jump', color: '#ff8a3d' }, layer: 'hud', desc: 'Botão A: pular.' },
  { key: 'botaoB', cat: 'interface', kind: 'button', name: 'Botão_Ação', w: 72, h: 72, props: { key: 'B', label: '', icon: 'fire', color: '#3d8bff' }, layer: 'hud', desc: 'Botão B: atirar / ação (use nos eventos).' },
  { key: 'botaoPausa', cat: 'interface', kind: 'button', name: 'Botão_Pausa', w: 44, h: 44, props: { key: '', label: '', icon: 'pause', color: '#4b4f63', square: true }, layer: 'hud', desc: 'Botão para eventos (ex.: pausar).' },
  { key: 'botaoTexto', cat: 'interface', kind: 'button', name: 'Botão_Jogar', w: 160, h: 56, props: { key: '', label: 'JOGAR', icon: 'none', color: '#2fc28a', square: true }, layer: 'hud', desc: 'Botão com texto para menus.' },
  { key: 'textoPontos', cat: 'interface', kind: 'text', name: 'Texto_Pontos', w: 200, h: 24, props: { text: 'Pontos: {pontos}', size: 16, color: '#ffffff', font: 'pixel', align: 'left', outline: '#1a1423' }, layer: 'hud', desc: 'Mostra a variável "pontos".', vars0: ['pontos'] },
  { key: 'coracoes', cat: 'interface', kind: 'bar', name: 'Corações', w: 96, h: 28, props: { style: 'hearts', value: 'vidas', max: '3', color: '#ff4d6d', bg: '#00000055', borderColor: '#1a1423' }, layer: 'hud', desc: 'Mostra a vida em corações (variável "vidas").', vars0: ['vidas'] },
  { key: 'barraVida', cat: 'interface', kind: 'bar', name: 'Barra_de_vida', w: 140, h: 16, props: { value: 'vidas', max: '3', color: '#2fc28a', bg: '#00000088', borderColor: '#ffffff' }, layer: 'hud', desc: 'Barra que mostra uma variável.', vars0: ['vidas'] },
  // ---------------- formas e texto
  { key: 'texto', cat: 'formas', kind: 'text', name: 'Texto', w: 220, h: 40, props: { text: 'Olá!', size: 24, color: '#ffffff', font: 'pixel', align: 'center', outline: '#1a1423' }, desc: 'Texto livre. Use {variável} para mostrar valores.' },
  { key: 'titulo', cat: 'formas', kind: 'text', name: 'Título', w: 420, h: 60, props: { text: 'MEU JOGO', size: 40, color: '#ffd23f', font: 'pixel', align: 'center', outline: '#1a1423' }, desc: 'Texto grande para títulos.' },
  { key: 'retangulo', cat: 'formas', kind: 'shape', name: 'Retângulo', w: 64, h: 32, props: { shape: 'rect', color: '#4ade80' }, desc: 'Retângulo colorido.' },
  { key: 'circulo', cat: 'formas', kind: 'shape', name: 'Círculo', w: 40, h: 40, props: { shape: 'circle', color: '#f472b6' }, desc: 'Círculo colorido.' },
  { key: 'paredeInvisivel', cat: 'formas', kind: 'shape', name: 'Parede_invisível', w: 32, h: 128, props: { shape: 'rect', color: '#ff00ff55', hidden: true }, behaviors: solid, desc: 'Sólido que não aparece no jogo.' },
  { key: 'zona', cat: 'formas', kind: 'shape', name: 'Zona', w: 96, h: 96, props: { shape: 'rect', color: '#00e5ff44', hidden: true }, desc: 'Área invisível para detectar colisões (gatilhos).' },
];

export const libByKey = (k) => LIBRARY.find((l) => l.key === k);

/** Escala de pixel para a resolução do projeto (sprites 16px -> 32px em 640×360). */
export function pixelScale(project) {
  const s = project.settings;
  return Math.max(1, Math.round(Math.min(s.width, s.height) / 180));
}

/** Nome padrão bonito a partir do sprite. */
function libName(item) {
  if (item.name) return item.name;
  const s = item.sprite && renderSprite(item.sprite);
  return s ? s.name : item.key;
}

export function ensureVar(project, name, value = 0, persist = false) {
  let g = project.globals.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!g) { g = { name, value, persist }; project.globals.push(g); }
  return g;
}

export function ensureSound(project, preset) {
  const P = SFX_PRESETS[preset];
  if (!P) return '';
  const ex = Object.values(project.sounds).find((s) => s.preset === preset);
  if (ex) return ex.id;
  const id = uid('sd');
  project.sounds[id] = { id, name: preset, kind: 'sfx', preset, synth: { ...P.synth } };
  return id;
}

export function ensureMusic(project, song) {
  const ex = Object.values(project.sounds).find((s) => s.kind === 'music' && s.song === song);
  if (ex) return ex.id;
  const id = uid('sd');
  project.sounds[id] = { id, name: 'música_' + song, kind: 'music', song };
  return id;
}

export function findPlayer(project) {
  return objList(project).find((o) => o.role === 'player' || o.behaviors.some((b) => (b.type === 'platform' || b.type === 'eight') && b.params.control !== false)) || null;
}

function resolveParams(project, params, ctx) {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'string' && v.startsWith('@')) {
      if (v === '@player') out[k] = ctx.player ? ctx.player.id : '';
      else if (v.startsWith('@var:')) { const n = v.slice(5); ensureVar(project, n, n === 'vidas' ? 3 : 0); out[k] = n; }
      else if (v.startsWith('@sound:')) out[k] = ensureSound(project, v.slice(7));
      else if (v.startsWith('@lib:')) { const o = addFromLibrary(project, v.slice(5), ctx); out[k] = o ? o.id : ''; }
      else out[k] = '';
    } else out[k] = v;
  }
  return out;
}

/** Cria a imagem do sprite da biblioteca dentro do projeto. */
export function imageFromSprite(project, spriteKey, name) {
  const r = renderSprite(spriteKey);
  if (!r) return null;
  const id = addImage(project, { name: name || r.name, w: r.w, h: r.h, anims: r.anims.map((a) => ({ ...a, frames: a.frames.slice() })) });
  project.images[id].spriteKey = spriteKey;
  return id;
}

export function imageFromBackground(project, bgKey) {
  const ex = Object.values(project.images).find((im) => im.bgKey === bgKey);
  if (ex) return ex.id;
  const r = renderBackground(bgKey);
  if (!r) return null;
  const id = addImage(project, { name: r.name, w: r.w, h: r.h, anims: r.anims });
  project.images[id].bgKey = bgKey;
  project.images[id].bgv = BG_VERSION;
  return id;
}

/**
 * Adiciona um item da biblioteca como tipo de objeto.
 * opts: { move:'platform'|'eight'|'none', reuse:true (reaproveita se já existe) }
 */
export function addFromLibrary(project, key, ctx = {}, opts = {}) {
  const item = libByKey(key);
  if (!item) return null;
  if (opts.reuse !== false) {
    const ex = objList(project).find((o) => o.library === key);
    if (ex) return ex;
  }
  const scale = pixelScale(project);
  const c = { player: ctx.player || findPlayer(project) };
  let behaviors = item.behaviors || [];
  if (item.askMove && opts.move) {
    behaviors = behaviors.filter((b) => b.type !== 'platform' && b.type !== 'eight');
    if (opts.move === 'platform') behaviors = [B('platform'), ...behaviors];
    if (opts.move === 'eight') behaviors = [B('eight', { speed: 140 }), ...behaviors];
  }
  const def = {
    name: libName(item),
    kind: item.kind || 'sprite',
    props: { ...(item.props || {}) },
    collision: item.collision,
    library: key,
    vars: [],
  };
  if (item.vars0) for (const v of item.vars0) ensureVar(project, v, v === 'vidas' ? 3 : 0);
  if (item.sprite) {
    const r = renderSprite(item.sprite);
    def.image = imageFromSprite(project, item.sprite, def.name);
    const k = item.kind === 'tiled' ? scale * (item.size || 4) : scale;
    def.w = r.w * k;
    def.h = r.h * k;
    if (item.kind === 'tiled') { def.props.tileScale = scale; def.props.tileW = r.w; }
  } else {
    def.w = item.w; def.h = item.h;
  }
  const o = addObject(project, { ...def, behaviors: [] });
  o.behaviors = behaviors.map((b) => ({ id: uid('bh'), type: b.type, enabled: true, params: resolveParams(project, b.params || {}, c) }));
  if (item.role) o.role = item.role;
  if (item.layer) o.defaultLayer = item.layer;
  if (item.angle !== undefined) o.defaultAngle = item.angle;
  if (item.tile) o.tile = true;
  return o;
}

/** Comportamentos de um item da biblioteca já resolvidos para o projeto (usado por "O que é isto?"). */
export function libraryBehaviors(project, key, ctx = {}) {
  const item = libByKey(key);
  if (!item) return [];
  const c = { player: ctx.player || findPlayer(project) };
  return (item.behaviors || []).map((b) => ({ id: uid('bh'), type: b.type, enabled: true, params: resolveParams(project, b.params || {}, c) }));
}

export { SONGS };
