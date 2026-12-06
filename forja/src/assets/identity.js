// =============================================================================
// assets/identity.js — "O que é isto?": a pessoa escreve uma palavra (bola,
// jogador, moeda, chão...) e o objeto ganha sozinho os comportamentos certos,
// sem precisar montar eventos ou fórmulas.
// =============================================================================
import { newEvent, newCond, newAct, objList } from '../core/project.js';
import { libraryBehaviors, findPlayer, ensureVar, ensureSound } from './library.js';
import { uid } from '../core/util.js';

const B = (type, params = {}) => ({ id: uid('bh'), type, enabled: true, params });

export const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim();

/**
 * Cada tipo: palavras que o identificam, um resumo do que o objeto passa a fazer
 * e build(ctx) -> { behaviors, events?, role? }.
 */
export const IDENTITIES = [
  {
    id: 'bola', label: 'Bola', chip: true,
    words: ['bola', 'bolinha', 'ball', 'pelota', 'bexiga', 'balao'],
    says: 'quica, rola e qualquer personagem pode chutar',
    build: () => ({ behaviors: [B('physics', { gravity: 900, bounce: 0.7, friction: 0.35, roll: true, pushAll: true }), B('bound', { mode: 'scene' })] }),
  },
  {
    id: 'jogador', label: 'Jogador', chip: true,
    words: ['jogador', 'heroi', 'heroina', 'personagem', 'protagonista', 'player', 'boneco', 'boneca', 'menino', 'menina', 'principal', 'eu', 'ninja', 'cavaleiro', 'princesa'],
    says: 'anda com o analógico, pula com o botão A, a câmera segue e tem 3 vidas',
    build: ({ p, o, text }) => {
      const other = findPlayer(p);
      const topDown = /\b(cima|rpg|top)\b/.test(text) || (other && other !== o && other.behaviors.some((b) => b.type === 'eight'));
      let list = libraryBehaviors(p, 'heroi', { player: o });
      if (topDown) list = list.map((b) => (b.type === 'platform' ? B('eight', { speed: 140 }) : b));
      return { behaviors: list, role: 'player', note: topDown ? 'anda para todos os lados (visão de cima), a câmera segue e tem 3 vidas' : null };
    },
  },
  {
    id: 'adversario', label: 'Adversário', chip: true,
    words: ['robo', 'adversario', 'rival', 'goleiro', 'computador', 'cpu', 'oponente', 'time rival'],
    says: 'corre atrás da bola sozinho e chuta (se não houver bola, corre atrás do jogador)',
    build: ({ p, o }) => {
      const ball = findByIdentity(p, 'bola', o);
      const target = ball || findPlayer(p);
      return {
        behaviors: [
          B('platform', { speed: 120, jump: 400, control: false, autoFlip: true, autoAnim: true }),
          B('chaser', { target: target ? target.id : '', jump: true, gap: 6 }),
          B('bound', { mode: 'scene' }),
        ],
        note: ball ? 'corre atrás de ' + ball.name + ' sozinho e chuta' : null,
      };
    },
  },
  {
    id: 'inimigo', label: 'Inimigo', chip: true,
    words: ['inimigo', 'monstro', 'vilao', 'slime', 'bicho', 'zumbi', 'gosma', 'malvado', 'cogumelo'],
    says: 'anda de um lado para o outro, machuca o jogador e é derrotado se o jogador pular em cima',
    build: ({ p, o }) => ({ behaviors: libraryBehaviors(p, 'slime', { player: playerFor(p, o) }) }),
  },
  {
    id: 'perseguidor', label: 'Perseguidor',
    words: ['fantasma', 'morcego', 'perseguidor', 'persegue', 'abelha', 'cacador'],
    says: 'voa atrás do jogador quando ele chega perto e machuca ao encostar',
    build: ({ p, o }) => ({ behaviors: libraryBehaviors(p, 'fantasma', { player: playerFor(p, o) }) }),
  },
  {
    id: 'moeda', label: 'Moeda', chip: true,
    words: ['moeda', 'dinheiro', 'ouro', 'coin', 'gema', 'diamante', 'joia', 'cristal', 'fruta', 'maca', 'banana', 'item', 'premio', 'tesouro', 'estrela', 'ponto', 'coletavel'],
    says: 'some quando o jogador pega, toca um som e soma 1 em pontos',
    build: ({ p, o }) => {
      ensureVar(p, 'pontos', 0);
      const pl = playerFor(p, o);
      return { behaviors: [B('collect', { by: pl ? pl.id : '', var: 'pontos', amount: 1, sound: ensureSound(p, 'moeda'), effect: 'brilho', heal: 0 })] };
    },
  },
  {
    id: 'velocidade', label: 'Poção de velocidade', strong: true,
    words: ['velocidade', 'rapido', 'rapida', 'turbo', 'correr mais', 'acelerar', 'tenis'],
    says: 'quando o jogador encosta ou quando ela é destruída, o jogador fica super rápido por 5 segundos',
    build: ({ p, o }) => {
      const pl = playerFor(p, o);
      return { behaviors: [B('power', { power: 'speed', target: pl ? pl.id : '', secs: 5, when: 'both', mult: 1.8, sound: ensureSound(p, 'powerup') })] };
    },
  },
  {
    id: 'superpulo', label: 'Super pulo', strong: true,
    words: ['super pulo', 'pulo alto', 'pular mais', 'pocao de pulo'],
    says: 'quando o jogador encosta ou quando ela é destruída, o jogador pula mais alto por 5 segundos',
    build: ({ p, o }) => {
      const pl = playerFor(p, o);
      return { behaviors: [B('power', { power: 'jump', target: pl ? pl.id : '', secs: 5, when: 'both', mult: 1.8, sound: ensureSound(p, 'powerup') })] };
    },
  },
  {
    id: 'invencivel', label: 'Invencível', strong: true,
    words: ['invencivel', 'invencibilidade', 'escudo', 'protecao', 'super estrela'],
    says: 'quando o jogador encosta ou quando é destruído, o jogador fica invencível por 5 segundos',
    build: ({ p, o }) => {
      const pl = playerFor(p, o);
      return { behaviors: [B('power', { power: 'invincible', target: pl ? pl.id : '', secs: 5, when: 'both', mult: 1.8, sound: ensureSound(p, 'powerup') })] };
    },
  },
  {
    id: 'gigante', label: 'Ficar gigante', strong: true,
    words: ['gigante', 'crescer', 'grande', 'aumentar'],
    says: 'quando o jogador encosta ou quando é destruído, o jogador fica gigante por 5 segundos',
    build: ({ p, o }) => {
      const pl = playerFor(p, o);
      return { behaviors: [B('power', { power: 'giant', target: pl ? pl.id : '', secs: 5, when: 'both', mult: 1.8, sound: ensureSound(p, 'powerup') })] };
    },
  },
  {
    id: 'pequeno', label: 'Ficar pequeno', strong: true,
    words: ['encolher', 'pequeno', 'diminuir', 'mini'],
    says: 'quando o jogador encosta ou quando é destruído, o jogador fica pequeno por 5 segundos',
    build: ({ p, o }) => {
      const pl = playerFor(p, o);
      return { behaviors: [B('power', { power: 'tiny', target: pl ? pl.id : '', secs: 5, when: 'both', mult: 1.8, sound: ensureSound(p, 'powerup') })] };
    },
  },
  {
    id: 'vida', label: 'Vida extra',
    words: ['coracao', 'vida', 'cura', 'pocao', 'porcao', 'remedio', 'kit medico'],
    says: 'devolve 1 de vida ao jogador quando ele pega',
    build: ({ p, o }) => ({ behaviors: libraryBehaviors(p, 'coracao', { player: playerFor(p, o) }) }),
  },
  {
    id: 'chao', label: 'Chão', chip: true,
    words: ['chao', 'parede', 'bloco', 'caixa', 'tijolo', 'pedra', 'muro', 'terra', 'grama', 'piso', 'solido', 'rocha', 'montanha', 'teto'],
    says: 'é sólido: ninguém atravessa, dá para pisar em cima',
    build: () => ({ behaviors: [B('solid')] }),
  },
  {
    id: 'plataforma', label: 'Plataforma', chip: true,
    words: ['plataforma', 'ponte', 'nuvem', 'galho', 'prateleira', 'tabua'],
    says: 'dá para subir por baixo e ficar em cima',
    build: () => ({ behaviors: [B('jumpthru')] }),
  },
  {
    id: 'elevador', label: 'Plataforma que anda',
    words: ['elevador', 'plataforma movel', 'plataforma que anda', 'movel'],
    says: 'é sólida e vai e volta sozinha',
    build: () => ({ behaviors: [B('solid'), B('sine', { prop: 'x', amount: 48, period: 4, random: false })] }),
  },
  {
    id: 'perigo', label: 'Perigo', chip: true,
    words: ['espinho', 'lava', 'fogo', 'perigo', 'armadilha', 'serra', 'veneno', 'acido', 'cacto', 'bomba', 'mina'],
    says: 'machuca o jogador quando ele encosta',
    build: ({ p, o }) => {
      const pl = playerFor(p, o);
      return { behaviors: [B('hazard', { target: pl ? pl.id : '', damage: 1, stomp: false })] };
    },
  },
  {
    id: 'mola', label: 'Mola',
    words: ['mola', 'trampolim', 'pula pula', 'cama elastica'],
    says: 'joga para o alto quem pula em cima',
    build: ({ p, o }) => ({ behaviors: libraryBehaviors(p, 'mola', { player: playerFor(p, o) }) }),
  },
  {
    id: 'tiro', label: 'Tiro',
    words: ['tiro', 'bala', 'laser', 'flecha', 'projetil', 'missil', 'bola de fogo', 'magia'],
    says: 'anda reto na direção em que foi criado e some fora da tela',
    build: ({ p, o }) => ({ behaviors: libraryBehaviors(p, 'laser', { player: playerFor(p, o) }) }),
  },
  {
    id: 'nave', label: 'Nave',
    words: ['nave', 'aviao', 'foguete', 'disco voador', 'submarino'],
    says: 'voa para todos os lados com o analógico, não sai da tela e tem 3 vidas',
    build: ({ p, o }) => ({ behaviors: libraryBehaviors(p, 'nave', { player: o }), role: 'player' }),
  },
  {
    id: 'chegada', label: 'Chegada', chip: true,
    words: ['bandeira', 'chegada', 'saida', 'final', 'portal', 'meta', 'objetivo', 'porta'],
    says: 'quando o jogador encosta, vai para a próxima fase',
    build: ({ p, o, scene }) => {
      const pl = playerFor(p, o);
      if (!pl) return { behaviors: [], note: 'vai levar para a próxima fase quando existir um jogador (escreva "jogador" no personagem)' };
      const idx = p.scenes.indexOf(scene);
      const next = p.scenes[idx + 1];
      const acts = next
        ? [newAct('snd.play', null, { sound: ensureSound(p, 'vitoria'), vol: 100 }), newAct('sys.goto', null, { scene: next.id, trans: 'iris', dur: 0.6 })]
        : [newAct('snd.play', null, { sound: ensureSound(p, 'vitoria'), vol: 100 }), newAct('sys.dialog', null, { text: 'Você chegou ao final. Parabéns!', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'final' })];
      return { behaviors: [], events: [newEvent([newCond('obj.collides', pl.id, { other: o.id })], acts)], note: next ? 'quando o jogador encosta, vai para "' + next.name + '"' : 'quando o jogador encosta, mostra "Você chegou ao final"' };
    },
  },
  {
    id: 'gol', label: 'Gol', chip: true,
    words: ['gol', 'trave', 'cesta', 'rede', 'cesto'],
    says: 'quando a bola entra, soma 1 em gols e a bola volta para o meio',
    build: ({ p, o, scene }) => {
      const ball = findByIdentity(p, 'bola', o);
      if (!ball) return { behaviors: [], note: 'vai contar gols quando existir uma bola (escreva "bola" na bola)' };
      ensureVar(p, 'gols', 0);
      const cx = Math.round(scene.width / 2), cy = Math.round(Math.min(scene.height, p.settings.height) * 0.25);
      return {
        behaviors: [],
        events: [newEvent([newCond('obj.collides', ball.id, { other: o.id })], [
          newAct('var.add', null, { var: 'gols', value: 1 }),
          newAct('snd.play', null, { sound: ensureSound(p, 'vitoria'), vol: 100 }),
          newAct('obj.particles', ball.id, { preset: 'confete' }),
          newAct('obj.setPos', ball.id, { x: cx, y: cy }),
          newAct('b:physics:setVel', ball.id, { vx: 0, vy: 0 }),
        ])],
      };
    },
  },
  {
    id: 'enfeite', label: 'Enfeite', chip: true,
    words: ['enfeite', 'decoracao', 'arvore', 'flor', 'arbusto', 'cenario', 'placa', 'fundo', 'mato', 'planta', 'casa', 'predio', 'sol', 'lua'],
    says: 'é só enfeite: não atrapalha nem faz nada',
    build: () => ({ behaviors: [] }),
  },
];

function playerFor(p, o) {
  const pl = findPlayer(p);
  return pl && pl !== o ? pl : null;
}

export function findByIdentity(p, id, except) {
  const list = objList(p).filter((x) => x !== except);
  return list.find((x) => x.identity === id) || (id === 'bola' ? list.find((x) => /bola/.test(norm(x.name)) || x.library === 'bola') : null) || null;
}

/** Descobre o tipo pelo texto (aceita plural, diminutivo e frases como "a bola do jogo"). */
export function matchIdentity(text) {
  const t = ' ' + norm(text) + ' ';
  if (!t.trim()) return null;
  // poderes ganham sempre: "poção de velocidade" é velocidade, não vida
  for (const idt of IDENTITIES) {
    if (!idt.strong) continue;
    for (const w of idt.words) if (new RegExp('(^|\\s)' + w.replace(/ /g, '\\s+') + '(s|es)?(?=\\s|$)').test(t)) return idt;
  }
  // vale a primeira coisa citada ("o gol do robô" = gol); empate: a palavra mais longa
  let best = null, bestPos = Infinity, bestLen = 0;
  for (const idt of IDENTITIES) {
    for (const w of idt.words) {
      const re = new RegExp('(^|\\s)' + w.replace(/ /g, '\\s+') + '(s|es|inha|inho|zinha|zinho)?(?=\\s|$)');
      const m = re.exec(t);
      if (!m) continue;
      const pos = m.index + m[1].length;
      if (pos < bestPos || (pos === bestPos && w.length > bestLen)) { best = idt; bestPos = pos; bestLen = w.length; }
    }
  }
  return best;
}

/**
 * Aplica o tipo ao objeto: troca os comportamentos e cria os eventos automáticos
 * (marcados com auto, para não duplicar se a pessoa trocar de ideia).
 */
export function applyIdentity(p, o, idt, text, scene) {
  const r = idt.build({ p, o, text: norm(text), scene });
  o.behaviors = r.behaviors || [];
  o.identity = idt.id;
  o.identityText = String(text || idt.label).trim().slice(0, 40);
  if (r.role) o.role = r.role;
  else if (o.role === 'player') o.role = null;
  // remove eventos automáticos antigos deste objeto
  const tag = 'auto:' + o.id;
  for (const s of p.scenes) s.events = s.events.filter((ev) => ev.auto !== tag);
  if (r.events && r.events.length) {
    for (const ev of r.events) { ev.auto = tag; scene.events.push(ev); }
  }
  return r.note || idt.says;
}
