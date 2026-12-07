// =============================================================================
// assets/gamegen.js — "Escreva o seu jogo": transforma uma frase como
// "ping-pong num banheiro com um gato" num jogo pronto. Funciona sem internet:
// escolhe o tipo de jogo, o cenário, o personagem e o inimigo pelas palavras.
// =============================================================================
import { createFromTemplate } from './templates.js';
import { imageFromBackground, imageFromSprite, findPlayer } from './library.js';
import { objList } from '../core/project.js';
import { setArtStyle, artStyle } from './pix.js';

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim();
const hasAny = (t, words) => words.some((w) => new RegExp('(^|[^a-z])' + w).test(t));
const firstPos = (t, words) => { let best = Infinity; for (const w of words) { const m = new RegExp('(^|[^a-z])' + w).exec(t); if (m && m.index < best) best = m.index; } return best; };
/** O item que aparece primeiro na frase. */
const earliest = (t, list) => { let best = null, bp = Infinity; for (const x of list) { const i = firstPos(t, x.words); if (i < bp) { bp = i; best = x; } } return best; };

// ordem importa: o primeiro que bater vence
const GENRES = [
  { id: 'pingpong', label: 'Ping-pong', words: ['ping ?-?pong', 'pingue ?-?pongue', 'tenis de mesa', 'pong', 'raquete'] },
  { id: 'blocos', label: 'Quebra-blocos', words: ['quebra ?-?blocos?', 'quebrar (os )?(blocos|tijolos)', 'tijolos?'] },
  { id: 'futebol', label: 'Futebol', words: ['futebol', 'futsal', 'gols?', 'chut', 'penalti', 'bola'] },
  { id: 'nave', label: 'Nave espacial', words: ['nave', 'aliens?', 'alienigena', 'foguete', 'asteroide', 'disco voador', 'ovni', 'atirar', 'tiro', 'invas'] },
  { id: 'corredor', label: 'Corrida', words: ['corrida', 'correr', 'corre', 'fugir', 'foge', 'infinito', 'sem fim'] },
  { id: 'aventura', label: 'Aventura', words: ['aventura', 'explorar', 'tesouro', 'labirinto', 'masmorra', 'rpg', 'missao'] },
  { id: 'plataforma', label: 'Plataforma', words: ['plataforma', 'pular', 'pulo', 'pula', 'fases?'] },
];

const THEMES = [
  { bg: 'banheiro', prep: 'no', label: 'Banheiro', words: ['banheiro', 'banho', 'privada', 'chuveiro', 'banheira'], ground: 'pisoPedra' },
  { bg: 'cozinha', prep: 'na', label: 'Cozinha', words: ['cozinha', 'geladeira', 'fogao', 'comida', 'restaurante'], ground: 'pisoMadeira' },
  { bg: 'quarto', prep: 'no', label: 'Quarto', words: ['quarto', 'cama', 'casa', 'sala'], ground: 'pisoMadeira' },
  { bg: 'escola', prep: 'na', label: 'Escola', words: ['escola', 'sala de aula', 'colegio', 'aula', 'professor'], ground: 'pisoPedra' },
  { bg: 'oceano', prep: 'na', label: 'Praia', words: ['praia', 'mar', 'oceano', 'ilha', 'pirata', 'agua'], ground: 'areia' },
  { bg: 'planeta', prep: 'no', label: 'Espaço', words: ['espaco', 'planeta', 'lua', 'galaxia', 'estrelas', 'marte'], ground: 'metal' },
  { bg: 'noite', prep: 'à', label: 'Noite', words: ['noite', 'escuro', 'terror', 'assombrad', 'cemiterio', 'halloween'], ground: 'pedra' },
  { bg: 'floresta', prep: 'na', label: 'Floresta', words: ['floresta', 'selva', 'mata', 'bosque', 'acampamento'], ground: 'grama' },
  { bg: 'cidade', prep: 'na', label: 'Cidade', words: ['cidade', 'rua', 'predios?', 'metropole', 'telhado'], ground: 'pedra' },
  { bg: 'deserto', prep: 'no', label: 'Deserto', words: ['deserto', 'egito', 'piramide', 'areia'], ground: 'areia' },
  { bg: 'neve', prep: 'na', label: 'Neve', words: ['neve', 'gelo', 'inverno', 'polo', 'pinguim', 'natal'], ground: 'neve' },
  { bg: 'caverna', prep: 'na', label: 'Caverna', words: ['caverna', 'mina', 'subterr', 'gruta', 'vulcao', 'lava'], ground: 'pedra' },
  { bg: 'montanhas', prep: 'nas', label: 'Montanhas', words: ['montanhas?', 'serra'], ground: 'grama' },
  { bg: 'porDoSol', prep: 'no', label: 'Pôr do sol', words: ['por do sol', 'entardecer', 'tarde'], ground: 'grama' },
];

const HEROES = [
  { key: 'gato', label: 'Gato', words: ['gat[oa]', 'gatinh'] },
  { key: 'sapo', label: 'Sapo', words: ['sapo', 'ra '] },
  { key: 'ninja', label: 'Ninja', words: ['ninja', 'samurai'] },
  { key: 'robo', label: 'Robô', words: ['robo'] },
  { key: 'astronauta', label: 'Astronauta', words: ['astronauta'] },
  { key: 'heroina', label: 'Aventureira', words: ['menina', 'garota', 'princesa', 'heroina', 'aventureira', 'mulher'] },
];
const ENEMIES = [
  { key: 'fantasma', label: 'Fantasma', words: ['fantasmas?'] },
  { key: 'morcego', label: 'Morcego', words: ['morcegos?', 'vampiro'] },
  { key: 'abelha', label: 'Abelha', words: ['abelhas?', 'insetos?'] },
  { key: 'caveira', label: 'Caveira', words: ['caveiras?', 'esqueletos?', 'zumbis?'] },
  { key: 'cogumelo', label: 'Cogumelo bravo', words: ['cogumelos?'] },
  { key: 'planta', label: 'Planta carnívora', words: ['plantas?'] },
  { key: 'slimeAzul', label: 'Slime azul', words: ['slime azul', 'gosma'] },
];
const TOP_DOWN = { grama: 'pisoGrama', terra: 'caminho', areia: 'caminho', pedra: 'pisoPedra', neve: 'pisoPedra', metal: 'pisoPedra', pisoPedra: 'pisoPedra', pisoMadeira: 'pisoMadeira' };
const ENEMY_KEYS = new Set(['slime', 'slimeAzul', 'morcego', 'fantasma', 'cogumelo', 'abelha', 'espinhudo', 'caveira', 'planta']);

/** O que a Forja entendeu da frase (para mostrar antes de criar). */
export function understand(text) {
  const t = norm(text);
  const genre = GENRES.find((g) => hasAny(t, g.words)) || GENRES[GENRES.length - 1];
  const theme = earliest(t, THEMES);
  const hero = earliest(t, HEROES);
  const enemy = earliest(t, ENEMIES);
  const title = makeTitle(text, genre, theme);
  // título curto para caber na tela do menu
  const short = title.length <= 16 ? title : ((hero ? hero.label : genre.label) + (theme ? ' ' + theme.prep + ' ' + theme.label : '')).slice(0, 22);
  return { genre, theme, hero, enemy, title, short, name: title.length <= 26 && !title.endsWith('...') ? title : short };
}

function makeTitle(text, genre, theme) {
  let s = String(text || '').trim()
    .replace(/^(eu )?(quero )?(fazer |criar )?(um |uma )?(jogo|game)( de| do| da| sobre| onde| em que| que| com)?\s*/i, '')
    .replace(/[.!?]+$/, '');
  s = s.replace(/^(um|uma|o|a|os|as)\s+/i, '');
  if (!s) s = genre.label + (theme ? ' - ' + theme.label : '');
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return s.length > 32 ? s.slice(0, 31).trim() + '...' : s;
}

/** Cria o projeto a partir da frase. */
export function gameFromText(text, { style = 'pixel', name } = {}) {
  const u = understand(text);
  const p = createFromTemplate(u.genre.id, { name: name || u.name, style });
  const prevStyle = artStyle();
  setArtStyle(style);
  try { swapArt(p, u); } finally { setArtStyle(prevStyle); }
  p.name = name || u.name;
  return { project: p, understood: u };
}

function swapArt(p, u) {
  // cenário
  if (u.theme) {
    const img = imageFromBackground(p, u.theme.bg);
    for (const sc of p.scenes) {
      if (sc.background && sc.background.image !== undefined) sc.background.image = img;
    }
    if (u.theme.ground) {
      for (const o of objList(p)) {
        if (o.library === 'grama') o.image = imageFromSprite(p, u.theme.ground, o.name);
        // jogos vistos de cima usam o piso equivalente
        else if (o.library === 'pisoGrama') o.image = imageFromSprite(p, TOP_DOWN[u.theme.ground] || 'pisoGrama', o.name);
      }
    }
  }
  // personagem
  if (u.hero) {
    const pl = findPlayer(p);
    if (pl && pl.kind === 'sprite') { pl.image = imageFromSprite(p, u.hero.key, u.hero.label); pl.name = u.hero.label.replace(/\s+/g, '_'); }
    for (const o of objList(p)) if (o.library === 'heroi' && o !== pl && o.kind === 'sprite') o.image = imageFromSprite(p, u.hero.key, o.name);
  }
  // inimigo
  if (u.enemy) {
    for (const o of objList(p)) if (ENEMY_KEYS.has(o.library)) { o.image = imageFromSprite(p, u.enemy.key, u.enemy.label); o.name = u.enemy.label.replace(/\s+/g, '_'); }
  }
  // título no menu
  for (const sc of p.scenes) for (const i of sc.instances) {
    const o = p.objects[i.obj];
    if (o && o.library === 'titulo' && /menu/i.test(sc.name) && i.text !== undefined) { i.text = u.short.toUpperCase(); break; }
  }
}

/** Ideias curtas para a tela inicial. */
export const GAME_IDEAS = ['Ping-pong no banheiro', 'Gato na cozinha', 'Nave contra aliens', 'Futebol na praia'];

export const GAME_EXAMPLES = [
  'Ping-pong num banheiro',
  'Um gato pulando plataformas na cozinha',
  'Nave espacial contra aliens',
  'Futebol na praia',
  'Ninja correndo na cidade à noite',
  'Aventura na floresta com fantasmas',
];
