// =============================================================================
// assets/templates.js — Modelos de jogo prontos para começar (com fases, HUD,
// controles na tela e EVENTOS de exemplo para aprender).
// =============================================================================
import { newProject, newScene, newInstance, newEvent, newCond, newAct, newComment, objList, addObject } from '../core/project.js';
import { setArtStyle, artStyle } from './pix.js';
import { addFromLibrary, ensureVar, ensureSound, ensureMusic, imageFromBackground, pixelScale, findPlayer } from './library.js';
import { SFX_PRESETS } from './sounds.js';

export const TEMPLATES = [
  { id: 'plataforma', name: 'Plataforma', desc: 'Pule, pegue moedas, pise nos inimigos e chegue à bandeira.', orientation: 'landscape', thumb: 'heroi' },
  { id: 'nave', name: 'Nave espacial', desc: 'Atire nos inimigos, desvie dos asteroides e bata o recorde.', orientation: 'portrait', thumb: 'nave' },
  { id: 'aventura', name: 'Aventura', desc: 'Explore a floresta, colete gemas e abra o tesouro.', orientation: 'landscape', thumb: 'heroina' },
  { id: 'futebol', name: 'Futebol', desc: 'Chute a bola no gol do robô. Quem fizer 5 vence!', orientation: 'landscape', thumb: 'bola' },
  { id: 'corredor', name: 'Corrida', desc: 'Toque para pular os espinhos. Quanto mais longe, mais rápido!', orientation: 'landscape', thumb: 'ninja' },
  { id: 'pingpong', name: 'Ping-pong', desc: 'Rebata a bolinha contra o robô. Quem fizer 5 pontos vence.', orientation: 'landscape', thumb: 'bola' },
  { id: 'blocos', name: 'Quebra-blocos', desc: 'Rebata a bola com a raquete e quebre todos os tijolos.', orientation: 'portrait', thumb: 'bola' },
  { id: 'vazio', name: 'Vazio', desc: 'Comece do zero com controles na tela.', orientation: 'landscape', thumb: null },
];

function helpers(p) {
  const scale = pixelScale(p);
  const T = 16 * scale;
  const ctx = {};
  const lib = (key, opts = {}) => {
    const o = addFromLibrary(p, key, { player: ctx.player }, opts);
    if (o && o.role === 'player' && !ctx.player) ctx.player = o;
    return o;
  };
  const put = (sc, obj, x, y, extra = {}) => {
    const i = newInstance(obj, x, y, extra.layer || obj.defaultLayer || 'principal');
    if (obj.defaultAngle !== undefined) i.angle = obj.defaultAngle;
    Object.assign(i, extra);
    sc.instances.push(i);
    return i;
  };
  /** Coloca na célula (tx,ty) do grid; objetos maiores que 1 tile assentam no chão da célula. */
  const at = (sc, obj, tx, ty, extra = {}) => put(sc, obj, tx * T + T / 2, (ty + 1) * T - obj.h / 2, extra);
  const row = (sc, obj, tx0, tx1, ty) => { for (let x = tx0; x <= tx1; x++) at(sc, obj, x, ty); };
  const fill = (sc, obj, tx0, tx1, ty0, ty1) => { for (let y = ty0; y <= ty1; y++) row(sc, obj, tx0, tx1, y); };
  return { scale, T, lib, put, at, row, fill, ctx };
}

const E = (conds, acts, extra = {}) => Object.assign(newEvent(conds, acts), extra);
const c = newCond, a = newAct;

function defaultSounds(p) {
  for (const k of ['pulo', 'moeda', 'dano', 'explosao', 'powerup', 'clique', 'vitoria', 'derrota', 'tiro']) ensureSound(p, k);
}
const snd = (p, k) => ensureSound(p, k);
const mus = (p, k) => ensureMusic(p, k);

/** HUD padrão (paisagem): analógico + botão A + texto + corações. */
function hudPlatform(h, p, sc, { text = 'Moedas: {moedas}', buttonB = false } = {}) {
  const W = p.settings.width, H = p.settings.height;
  const stick = h.lib('analogico');
  const btnA = h.lib('botaoA');
  h.put(sc, stick, 92, H - 82, { layer: 'hud' });
  h.put(sc, btnA, W - 70, H - 76, { layer: 'hud' });
  if (buttonB) h.put(sc, h.lib('botaoB'), W - 160, H - 56, { layer: 'hud' });
  const txt = h.lib('textoPontos');
  const ti = h.put(sc, txt, 122, 24, { layer: 'hud' });
  ti.text = text;
  const hearts = h.lib('coracoes');
  h.put(sc, hearts, 70, 54, { layer: 'hud' });
}

// ============================================================ PLATAFORMA
function buildPlatform(p) {
  const h = helpers(p);
  const { T } = h;
  defaultSounds(p);
  ensureVar(p, 'moedas', 0); ensureVar(p, 'pontos', 0); ensureVar(p, 'vidas', 3); ensureVar(p, 'dicaVista', 0);
  ensureSound(p, 'pisar'); ensureSound(p, 'mola');

  const sc = p.scenes[0];
  sc.name = 'Fase 1';
  sc.width = 100 * T; sc.height = p.settings.height;
  sc.bgColor = '#5fb8ff';
  sc.background = { image: imageFromBackground(p, 'ceu'), mode: 'parallax', parallax: 0.15 };

  const heroi = h.lib('heroi', { move: 'platform' });
  const grama = h.lib('grama'), terra = h.lib('terra'), madeira = h.lib('madeira'), surpresa = h.lib('surpresa'), ponte = h.lib('ponte');
  const nuvem = h.lib('nuvem'), espinhos = h.lib('espinhos'), lava = h.lib('lava'), mola = h.lib('mola'), pedra = h.lib('pedra');
  const movel = h.lib('plataformaMovel');
  const moeda = h.lib('moeda'), coracao = h.lib('coracao'), estrela = h.lib('estrela');
  const slime = h.lib('slime'), cogumelo = h.lib('cogumelo'), morcego = h.lib('morcego'), espinhudo = h.lib('espinhudo'), abelha = h.lib('abelha');
  const bandeira = h.lib('bandeira'), placa = h.lib('placa');
  const arvore = h.lib('arvore'), arbusto = h.lib('arbusto'), flor = h.lib('flor'), pinheiro = h.lib('pinheiro'), gramaDeco = h.lib('gramaDeco');

  // chão com buracos
  const ground = [[0, 18], [22, 40], [45, 62], [63, 66, 'lava'], [67, 99]];
  for (const [x0, x1, kind] of ground) {
    if (kind === 'lava') { h.row(sc, lava, x0, x1, 9); h.fill(sc, terra, x0, x1, 10, 11); continue; }
    h.row(sc, grama, x0, x1, 9); h.fill(sc, terra, x0, x1, 10, 11);
  }
  // plataformas e obstáculos
  h.row(sc, ponte, 6, 8, 6);
  h.row(sc, surpresa, 12, 14, 5);
  h.at(sc, madeira, 30, 8); h.at(sc, madeira, 31, 8); h.at(sc, madeira, 31, 7); h.at(sc, madeira, 32, 8); h.at(sc, madeira, 32, 7); h.at(sc, madeira, 32, 6);
  h.row(sc, espinhos, 25, 26, 8);
  h.at(sc, movel, 42, 7); h.at(sc, movel, 43, 7);
  h.at(sc, nuvem, 50, 5); h.at(sc, nuvem, 54, 4);
  h.at(sc, mola, 58, 8);
  h.row(sc, ponte, 63, 66, 5);
  h.fill(sc, pedra, 74, 75, 7, 8); h.row(sc, ponte, 76, 79, 6); h.fill(sc, pedra, 80, 81, 6, 8);
  // moedas
  for (const x of [6, 7, 8]) h.at(sc, moeda, x, 5);
  for (const x of [12, 13, 14]) h.at(sc, moeda, x, 3);
  for (const x of [19, 20, 21]) h.at(sc, moeda, x, 6);
  for (const x of [41, 42, 43, 44]) h.at(sc, moeda, x, 5);
  h.at(sc, moeda, 50, 3); h.at(sc, moeda, 54, 2);
  for (const y of [1, 2, 3]) h.at(sc, moeda, 58, y);
  for (const x of [63, 64, 65, 66]) h.at(sc, moeda, x, 4);
  for (const x of [76, 77, 78, 79]) h.at(sc, moeda, x, 5);
  for (const x of [86, 87, 88]) h.at(sc, moeda, x, 7);
  h.at(sc, coracao, 60, 2);
  h.at(sc, estrela, 90, 5);
  // inimigos
  h.at(sc, slime, 15, 8); h.at(sc, cogumelo, 36, 8); h.at(sc, slime, 52, 8); h.at(sc, morcego, 70, 4);
  h.at(sc, espinhudo, 84, 8); h.at(sc, abelha, 92, 6); h.at(sc, cogumelo, 28, 8);
  // decoração
  for (const x of [3, 24, 47, 72, 89]) h.at(sc, arvore, x, 8, { layer: 'fundo' });
  for (const x of [11, 38, 57, 94]) h.at(sc, pinheiro, x, 8, { layer: 'fundo' });
  for (const x of [9, 34, 60, 82]) h.at(sc, arbusto, x, 8, { layer: 'fundo' });
  for (const x of [5, 17, 27, 49, 69, 86, 97]) h.at(sc, flor, x, 8, { layer: 'fundo' });
  for (const x of [1, 14, 39, 53, 77]) h.at(sc, gramaDeco, x, 8, { layer: 'fundo' });
  h.at(sc, placa, 4, 8);
  h.at(sc, bandeira, 96, 8);
  h.at(sc, heroi, 2, 8);
  hudPlatform(h, p, sc);

  sc.events = [
    newComment('Estes são os EVENTOS: as regras do jogo em blocos. QUANDO algo acontece... FAÇA isso. Toque em um bloco para editar, ou no + para criar.'),
    E([c('sys.start')], [a('snd.music', null, { music: mus(p, 'aventura') }), a('var.set', null, { var: 'moedas', value: '0' })]),
    E([c('obj.collides', heroi.id, { other: placa.id }), c('var.compare', null, { var: 'dicaVista', op: '=', value: '0' })], [a('var.set', null, { var: 'dicaVista', value: '1' }), a('sys.message', null, { text: 'Use o analógico para andar e o botão laranja para pular. Pegue as moedas, pise nos inimigos e chegue até a bandeira!' })]),
    E([c(`b:hazard:stomped`, slime.id), c(`b:hazard:stomped`, cogumelo.id)], [a('snd.play', null, { sound: snd(p, 'pisar') }), a('var.add', null, { var: 'pontos', value: 10 })], { mode: 'or' }),
    E([c('b:health:onHurt', heroi.id)], [a('snd.play', null, { sound: snd(p, 'dano') }), a('cam.shake', null, { f: 5, s: 0.25 }), a('sys.vibrate', null, { ms: 60 })]),
    E([c('obj.comparePos', heroi.id, { axis: 'y', op: '>', value: 'cenaAltura + 60' })], [a('snd.play', null, { sound: snd(p, 'derrota') }), a('sys.restart')]),
    E([c('b:platform:onJump', heroi.id)], [a('snd.play', null, { sound: snd(p, 'pulo') })]),
    E([c('obj.collides', heroi.id, { other: bandeira.id })], [
      a('snd.stopMusic'), a('snd.play', null, { sound: snd(p, 'vitoria') }),
      a('obj.particles', bandeira.id, { preset: 'confete' }),
      a('obj.behEnable', heroi.id, { on: 'off', beh: 'platform' }),
      a('sys.wait', null, { s: 2 }),
      a('sys.goto', null, { scene: 'Vitória' }),
    ]),
  ];

  // ---- Menu
  const menu = newScene(p, 'Menu');
  menu.width = p.settings.width; menu.height = p.settings.height;
  menu.background = { image: imageFromBackground(p, 'ceu'), mode: 'parallax', parallax: 0.2, scrollX: 12 };
  const W = p.settings.width, H = p.settings.height;
  const titulo = h.lib('titulo');
  const ti = h.put(menu, titulo, W / 2, H * 0.3, { layer: 'hud' });
  ti.text = 'AVENTURA PIXEL';
  const heroMenu = addFromLibrary(p, 'heroi', {}, { reuse: false });
  heroMenu.name = 'Herói_menu'; heroMenu.behaviors = [{ id: 'bhm1', type: 'sine', enabled: true, params: { prop: 'y', amount: 6, period: 1.2, random: false } }];
  h.put(menu, heroMenu, W / 2, H * 0.55, { w: heroMenu.w * 2, h: heroMenu.h * 2 });
  const toque = addFromLibrary(p, 'texto', {}, { reuse: false });
  toque.name = 'Texto_toque'; toque.props.text = 'Toque para jogar'; toque.props.size = 16;
  toque.behaviors = [{ id: 'bhm2', type: 'sine', enabled: true, params: { prop: 'opacity', amount: 80, period: 1.4, random: false } }];
  h.put(menu, toque, W / 2, H * 0.8, { layer: 'hud' });
  for (let x = 0; x * h.T < W; x++) { h.at(menu, grama, x, Math.floor(H / h.T) - 1); }
  menu.events = [
    E([c('sys.start')], [a('snd.music', null, { music: mus(p, 'calma') }), a('var.set', null, { var: 'pontos', value: '0' })]),
    E([c('touch.tap'), c('ctl.pressed', null, { btn: 'A' })], [a('snd.play', null, { sound: snd(p, 'clique') }), a('sys.goto', null, { scene: 'Fase 1' })], { mode: 'or' }),
  ];
  p.scenes.unshift(menu);
  p.settings.startScene = menu.id;

  // ---- Vitória
  const win = newScene(p, 'Vitória');
  win.width = W; win.height = H;
  win.background = { image: imageFromBackground(p, 'porDoSol'), mode: 'cover' };
  const t1 = h.put(win, titulo, W / 2, H * 0.28, { layer: 'hud' }); t1.text = 'VOCÊ VENCEU!';
  const score = addFromLibrary(p, 'texto', {}, { reuse: false });
  score.name = 'Texto_placar'; score.props.text = 'Moedas: {moedas}   Pontos: {pontos}'; score.props.size = 16; score.w = 420;
  h.put(win, score, W / 2, H * 0.47, { layer: 'hud' });
  const jogar = h.lib('botaoTexto');
  const bi = h.put(win, jogar, W / 2, H * 0.72, { layer: 'hud' });
  win.events = [
    E([c('sys.start')], [a('snd.music', null, { music: mus(p, 'festa') })]),
    E([c('sys.every', null, { s: 0.5 })], [a('sys.particles', null, { preset: 'confete', x: 'aleatorio(40, telaLargura - 40)', y: '50' })]),
    E([c('obj.tapped', jogar.id)], [a('snd.play', null, { sound: snd(p, 'clique') }), a('var.set', null, { var: 'pontos', value: '0' }), a('sys.goto', null, { scene: 'Menu' })]),
  ];
  bi.text = '';
  p.scenes.push(win);
}

// ============================================================ NAVE
function buildShooter(p) {
  const h = helpers(p);
  defaultSounds(p);
  ensureSound(p, 'laser');
  ensureVar(p, 'pontos', 0); ensureVar(p, 'vidas', 3);
  const rec = ensureVar(p, 'recorde', 0, true);
  rec.persist = true;
  const W = p.settings.width, H = p.settings.height;
  const sc = p.scenes[0];
  sc.name = 'Espaço';
  sc.width = W; sc.height = H;
  sc.bgColor = '#0a0718';
  const bg = imageFromBackground(p, 'espaco');
  sc.background = { image: bg, mode: 'tile', parallax: 0, scrollY: -30, tileScale: h.scale };

  const nave = h.lib('nave');
  const laser = h.lib('laser'), caca = h.lib('caca'), ast = h.lib('asteroide'), explosao = h.lib('explosao'), capsula = h.lib('capsula');
  const gen = addObject(p, { name: 'Gerador_inimigos', kind: 'shape', w: 40, h: 20, props: { shape: 'rect', color: '#ff00ff55', hidden: true } });
  gen.behaviors = [{ id: 'g1', type: 'spawner', enabled: true, params: { object: caca.id, interval: 1.3, spreadX: W / 2 - 30, spreadY: 0, max: 14, hide: true } }];
  const gen2 = addObject(p, { name: 'Gerador_asteroides', kind: 'shape', w: 40, h: 20, props: { shape: 'rect', color: '#ff00ff55', hidden: true } });
  gen2.behaviors = [{ id: 'g2', type: 'spawner', enabled: true, params: { object: ast.id, interval: 2.4, spreadX: W / 2 - 30, spreadY: 0, max: 10, hide: true } }];
  const gen3 = addObject(p, { name: 'Gerador_bônus', kind: 'shape', w: 40, h: 20, props: { shape: 'rect', color: '#ff00ff55', hidden: true } });
  gen3.behaviors = [{ id: 'g3', type: 'spawner', enabled: true, params: { object: capsula.id, interval: 9, spreadX: W / 2 - 30, spreadY: 0, max: 2, hide: true } }];
  h.put(sc, gen, W / 2, -24); h.put(sc, gen2, W / 2, -30); h.put(sc, gen3, W / 2, -30);
  h.put(sc, nave, W / 2, H - 150);

  const stick = h.lib('analogico');
  stick.props.floating = true;
  h.put(sc, stick, 80, H - 90, { layer: 'hud' });
  const btnB = h.lib('botaoB');
  btnB.w = btnB.h = 84;
  h.put(sc, btnB, W - 62, H - 80, { layer: 'hud', w: 84, h: 84 });
  const txt = h.lib('textoPontos');
  h.put(sc, txt, 112, 24, { layer: 'hud' });
  const hearts = h.lib('coracoes');
  h.put(sc, hearts, W - 58, 24, { layer: 'hud' });

  sc.events = [
    newComment('Segure o botão azul para atirar. Cada evento abaixo é uma regra: tente mudar os números!'),
    E([c('sys.start')], [a('snd.music', null, { music: mus(p, 'espaco') }), a('var.set', null, { var: 'pontos', value: '0' })]),
    E([c('ctl.down', null, { btn: 'B' }), c('sys.every', null, { s: 0.2 })], [a('obj.spawn', nave.id, { object: laser.id, dx: 0, dy: -14, aim: true }), a('snd.play', null, { sound: snd(p, 'laser'), vol: 35 })]),
    E([c('obj.collides', laser.id, { other: caca.id })], [
      a('obj.destroy', laser.id), a('obj.spawn', caca.id, { object: explosao.id, dx: 0, dy: 0, aim: false }), a('obj.particles', caca.id, { preset: 'explosao' }),
      a('obj.destroy', caca.id), a('var.add', null, { var: 'pontos', value: 10 }), a('snd.play', null, { sound: snd(p, 'explosao') }), a('cam.shake', null, { f: 3, s: 0.15 }),
    ]),
    E([c('obj.collides', laser.id, { other: ast.id })], [
      a('obj.destroy', laser.id), a('obj.particles', ast.id, { preset: 'fumaca' }), a('obj.particles', ast.id, { preset: 'faiscas' }),
      a('obj.destroy', ast.id), a('var.add', null, { var: 'pontos', value: 5 }), a('snd.play', null, { sound: snd(p, 'explosao'), vol: 60 }),
    ]),
    E([c('b:health:onHurt', nave.id)], [a('snd.play', null, { sound: snd(p, 'dano') }), a('cam.shake', null, { f: 7, s: 0.3 }), a('cam.flash', null, { color: '#ff3b3b', s: 0.2 }), a('sys.vibrate', null, { ms: 120 })]),
    E([c('b:health:onDeath', nave.id)], [
      a('obj.spawn', nave.id, { object: explosao.id, dx: 0, dy: 0, aim: false }), a('obj.setVisible', nave.id, { show: 'hide' }), a('obj.behEnable', nave.id, { on: 'off', beh: 'eight' }),
      a('snd.stopMusic'), a('snd.play', null, { sound: snd(p, 'explosao') }), a('var.record', null, { var: 'recorde', value: 'pontos' }),
      a('sys.wait', null, { s: 2 }), a('sys.goto', null, { scene: 'Fim' }),
    ]),
  ];

  const fim = newScene(p, 'Fim');
  fim.width = W; fim.height = H; fim.bgColor = '#0a0718';
  fim.background = { image: bg, mode: 'tile', parallax: 0, scrollY: -15, tileScale: h.scale };
  const titulo = h.lib('titulo'); titulo.w = 320; titulo.props.size = 32;
  const t1 = h.put(fim, titulo, W / 2, H * 0.3, { layer: 'hud', w: 320 }); t1.text = 'FIM DE JOGO';
  const info = addFromLibrary(p, 'texto', {}, { reuse: false });
  info.name = 'Texto_resultado'; info.props.text = 'Pontos: {pontos}\nRecorde: {recorde}'; info.props.size = 16; info.w = 300; info.h = 60;
  h.put(fim, info, W / 2, H * 0.45, { layer: 'hud' });
  const jogar = h.lib('botaoTexto');
  h.put(fim, jogar, W / 2, H * 0.65, { layer: 'hud' });
  fim.events = [
    E([c('sys.start')], [a('snd.play', null, { sound: snd(p, 'derrota') })]),
    E([c('obj.tapped', jogar.id)], [a('snd.play', null, { sound: snd(p, 'clique') }), a('sys.goto', null, { scene: 'Espaço' })]),
  ];
  p.scenes.push(fim);
}

// ============================================================ AVENTURA (VISÃO DE CIMA)
function buildAdventure(p) {
  const h = helpers(p);
  const { T } = h;
  defaultSounds(p);
  ensureSound(p, 'magia');
  ensureVar(p, 'gemas', 0); ensureVar(p, 'chaves', 0); ensureVar(p, 'pontos', 0); ensureVar(p, 'vidas', 3);
  const sc = p.scenes[0];
  sc.name = 'Floresta';
  const cols = 40, rows = 23;
  sc.width = cols * T; sc.height = rows * T;
  sc.bgColor = '#3d8f43';

  const heroi = h.lib('heroina', { move: 'eight' });
  const piso = h.lib('pisoGrama'), caminho = h.lib('caminho'), parede = h.lib('parede'), arvore = h.lib('arvoreCima'), rocha = h.lib('rochaCima');
  const gema = h.lib('gema'), chave = h.lib('chave'), bau = h.lib('bau'), placa = h.lib('placa'), fantasma = h.lib('fantasma'), coracao = h.lib('coracao');
  const flor = h.lib('flor'), agua = h.lib('agua'), arbusto = h.lib('arbusto');

  h.put(sc, piso, sc.width / 2, sc.height / 2, { w: sc.width, h: sc.height, layer: 'fundo' });
  h.put(sc, caminho, 14 * T, 11.5 * T, { w: 26 * T, h: 2 * T, layer: 'fundo' });
  h.put(sc, caminho, 26 * T, 6 * T, { w: 2 * T, h: 11 * T, layer: 'fundo' });
  h.row(sc, parede, 0, cols - 1, 0); h.row(sc, parede, 0, cols - 1, rows - 1);
  for (let y = 1; y < rows - 1; y++) { h.at(sc, parede, 0, y); h.at(sc, parede, cols - 1, y); }
  // lago
  h.fill(sc, agua, 18, 22, 15, 18);
  h.fill(sc, rocha, 17, 17, 15, 18); h.fill(sc, rocha, 23, 23, 15, 18); h.row(sc, rocha, 17, 23, 14); h.row(sc, rocha, 17, 23, 19);
  const trees = [[4, 4], [7, 3], [10, 6], [5, 17], [8, 19], [12, 16], [30, 3], [34, 6], [33, 15], [36, 18], [29, 19], [21, 5], [15, 4], [24, 9], [37, 10], [3, 10]];
  for (const [x, y] of trees) h.at(sc, arvore, x, y);
  for (const [x, y] of [[13, 9], [20, 12], [31, 11], [9, 13], [35, 14]]) h.at(sc, rocha, x, y);
  for (const [x, y] of [[6, 8], [16, 18], [28, 14], [38, 4]]) h.at(sc, arbusto, x, y, { layer: 'fundo' });
  for (let i = 0; i < 18; i++) h.at(sc, flor, 2 + ((i * 7) % 36), 2 + ((i * 5) % 19), { layer: 'fundo' });
  const gems = [[6, 6], [11, 3], [18, 8], [22, 3], [32, 8], [36, 13], [27, 17], [13, 20], [4, 14], [24, 21]];
  for (const [x, y] of gems) h.at(sc, gema, x, y);
  h.at(sc, chave, 20, 17);
  h.at(sc, coracao, 31, 19);
  h.at(sc, bau, 37, 2);
  h.at(sc, placa, 5, 11);
  for (const [x, y] of [[16, 12], [30, 16], [33, 4]]) h.at(sc, fantasma, x, y);
  h.at(sc, heroi, 3, 12);

  const W = p.settings.width, H = p.settings.height;
  const stick = h.lib('analogico');
  h.put(sc, stick, 92, H - 82, { layer: 'hud' });
  const txt = h.lib('textoPontos');
  const ti = h.put(sc, txt, 122, 24, { layer: 'hud' }); ti.text = 'Gemas: {gemas}/10';
  h.put(sc, h.lib('coracoes'), 70, 54, { layer: 'hud' });

  sc.events = [
    E([c('sys.start')], [a('snd.music', null, { music: mus(p, 'misterio') }), a('var.set', null, { var: 'gemas', value: '0' }), a('var.set', null, { var: 'chaves', value: '0' })]),
    E([c('obj.collides', heroi.id, { other: placa.id })], [a('sys.message', null, { text: 'Pegue as 10 gemas da floresta! Cuidado com os fantasmas. Dizem que há um tesouro trancado no canto de cima...' })]),
    Object.assign(E([c('obj.collides', heroi.id, { other: bau.id })], []), {
      subs: [
        E([c('var.compare', null, { var: 'chaves', op: '>=', value: '1' }), c('obj.animIs', bau.id, { anim: 'fechado' })], [
          a('obj.anim', bau.id, { anim: 'aberto' }), a('snd.play', null, { sound: snd(p, 'powerup') }), a('obj.particles', bau.id, { preset: 'confete' }),
          a('var.add', null, { var: 'pontos', value: 100 }), a('var.sub', null, { var: 'chaves', value: 1 }), a('sys.message', null, { text: 'Você abriu o tesouro! +100 pontos.' }),
        ]),
        E([c('obj.animIs', bau.id, { anim: 'fechado' })], [a('sys.message', null, { text: 'O baú está trancado. Procure a chave perto do lago!' })], { else: true }),
      ],
    }),
    E([c('b:health:onHurt', heroi.id)], [a('snd.play', null, { sound: snd(p, 'dano') }), a('cam.shake', null, { f: 4, s: 0.2 })]),
    E([c('obj.count', gema.id, { op: '=', n: 0 }), c('sys.once')], [
      a('snd.play', null, { sound: snd(p, 'vitoria') }), a('sys.particles', null, { preset: 'confete', x: `${heroi.name}.x`, y: `${heroi.name}.y - 20` }),
      a('sys.dialog', null, { text: 'Incrível! Você pegou todas as gemas! Pontos: {pontos}', name: '', portrait: heroi.id, pos: 'bottom', speed: 40, tag: 'fim' }),
    ]),
    E([c('sys.dialogClosed', null, { tag: 'fim' })], [a('sys.restart')]),
  ];
}

// ============================================================ FUTEBOL
function buildSoccer(p) {
  const h = helpers(p);
  const { T } = h;
  defaultSounds(p);
  ensureSound(p, 'pisar');
  ensureVar(p, 'gols', 0); ensureVar(p, 'golsRobo', 0); ensureVar(p, 'vidas', 3);
  const W = p.settings.width, H = p.settings.height;
  const sc = p.scenes[0];
  sc.name = 'Estádio';
  sc.width = W; sc.height = H;
  sc.background = { image: imageFromBackground(p, 'estadio'), mode: 'cover' };

  const jogador = h.lib('heroi', { move: 'platform' });
  jogador.behaviors = jogador.behaviors.filter((b) => b.type !== 'camera' && b.type !== 'health');
  jogador.behaviors.push({ id: 'bnd1', type: 'bound', enabled: true, params: { mode: 'scene' } });
  const robo = addFromLibrary(p, 'robo', {}, { reuse: false, move: 'platform' });
  const bola = h.lib('bola');
  // "O que é isto?": cada objeto já sabe o que é, sem fórmulas nos eventos
  bola.identity = 'bola'; bola.identityText = 'bola';
  bola.behaviors = [
    { id: 'bl1', type: 'physics', enabled: true, params: { gravity: 900, bounce: 0.7, friction: 0.35, roll: true, pushAll: true } },
    { id: 'bl2', type: 'bound', enabled: true, params: { mode: 'scene' } },
  ];
  robo.role = null;
  robo.identity = 'adversario'; robo.identityText = 'adversário';
  robo.behaviors = [
    { id: 'rb1', type: 'platform', enabled: true, params: { speed: 120, jump: 400, gravity: 1200, accel: 1400, maxFall: 700, doubleJump: false, control: false, jumpOnUp: false, autoFlip: true, autoAnim: true } },
    { id: 'rb3', type: 'chaser', enabled: true, params: { target: bola.id, speed: 120, jump: true, gap: 6 } },
    { id: 'rb2', type: 'bound', enabled: true, params: { mode: 'scene' } },
  ];
  jogador.identity = 'jogador'; jogador.identityText = 'jogador';
  const grama = h.lib('grama'), terra = h.lib('terra'), gol = h.lib('gol');
  const zona = h.lib('zona');
  const zonaR = addFromLibrary(p, 'zona', {}, { reuse: false }); zonaR.name = 'Gol_do_robô';
  zona.name = 'Gol_do_jogador';
  const ty = Math.floor(H / T) - 2;
  h.row(sc, grama, 0, Math.ceil(W / T), ty); h.row(sc, terra, 0, Math.ceil(W / T), ty + 1);
  const groundY = ty * T;
  h.put(sc, gol, 26, groundY - gol.h / 2, {});
  h.put(sc, gol, W - 26, groundY - gol.h / 2, { flip: true });
  h.put(sc, zona, 20, groundY - 40, { w: 40, h: 80 });
  h.put(sc, zonaR, W - 20, groundY - 40, { w: 40, h: 80 });
  h.put(sc, jogador, W * 0.3, groundY - jogador.h / 2);
  h.put(sc, robo, W * 0.7, groundY - robo.h / 2, { flip: true });
  h.put(sc, bola, W / 2, groundY - 120);

  const stick = h.lib('analogico'); stick.props.mode = 'horizontal';
  h.put(sc, stick, 92, H - 82, { layer: 'hud' });
  h.put(sc, h.lib('botaoA'), W - 70, H - 76, { layer: 'hud' });
  const placar = addFromLibrary(p, 'titulo', {}, { reuse: false });
  placar.name = 'Placar'; placar.props.text = 'VOCÊ {gols} x {golsRobo} ROBÔ'; placar.props.size = 24; placar.w = 420; placar.h = 40;
  h.put(sc, placar, W / 2, 30, { layer: 'hud' });
  const golTxt = addFromLibrary(p, 'titulo', {}, { reuse: false });
  golTxt.name = 'Texto_GOL'; golTxt.props.text = 'GOOOL!'; golTxt.props.size = 48;
  h.put(sc, golTxt, W / 2, H * 0.4, { layer: 'hud', visible: false });

  const reset = [
    a('obj.setPos', bola.id, { x: Math.round(W / 2), y: 80 }), a('b:physics:setVel', bola.id, { vx: 0, vy: 0 }),
    a('obj.setPos', jogador.id, { x: Math.round(W * 0.3), y: Math.round(groundY - jogador.h / 2) }),
    a('obj.setPos', robo.id, { x: Math.round(W * 0.7), y: Math.round(groundY - robo.h / 2) }),
  ];
  const zerar = [a('var.set', null, { var: 'gols', value: '0' }), a('var.set', null, { var: 'golsRobo', value: '0' }), a('sys.restart')];
  sc.events = [
    newComment('O robô corre atrás da bola sozinho: veja o comportamento "Correr atrás" nele. A bola é chutável por qualquer personagem.'),
    E([c('sys.start')], [a('snd.music', null, { music: mus(p, 'festa') })]),
    E([c('obj.collides', bola.id, { other: zonaR.id })], [
      a('var.add', null, { var: 'gols', value: 1 }), a('snd.play', null, { sound: snd(p, 'vitoria') }), a('obj.particles', bola.id, { preset: 'confete' }),
      a('obj.setVisible', golTxt.id, { show: 'show' }), a('sys.wait', null, { s: 1 }), a('obj.setVisible', golTxt.id, { show: 'hide' }), ...reset,
    ]),
    E([c('obj.collides', bola.id, { other: zona.id })], [
      a('var.add', null, { var: 'golsRobo', value: 1 }), a('snd.play', null, { sound: snd(p, 'derrota') }), a('cam.shake', null, { f: 4, s: 0.3 }), a('sys.wait', null, { s: 1 }), ...reset,
    ]),
    E([c('b:platform:onJump', jogador.id)], [a('snd.play', null, { sound: snd(p, 'pulo') })]),
    newComment('Quem fizer 5 gols primeiro vence.'),
    E([c('var.compare', null, { var: 'gols', op: '>=', value: '5' }), c('sys.once')], [a('snd.play', null, { sound: snd(p, 'vitoria') }), a('sys.dialog', null, { text: 'Você venceu o robô! {gols} x {golsRobo}', name: '', portrait: jogador.id, pos: 'bottom', speed: 40, tag: 'fim' })]),
    E([c('var.compare', null, { var: 'golsRobo', op: '>=', value: '5' }), c('sys.once')], [a('sys.dialog', null, { text: 'O robô venceu... {golsRobo} x {gols}. Tente de novo!', name: 'Robô', portrait: robo.id, pos: 'bottom', speed: 40, tag: 'fim' })]),
    E([c('sys.dialogClosed', null, { tag: 'fim' })], zerar),
  ];
}

// ============================================================ VAZIO
// ============================================================ CORRIDA INFINITA
function buildRunner(p) {
  const h = helpers(p);
  defaultSounds(p);
  const W = p.settings.width, H = p.settings.height, T = h.T;
  ensureVar(p, 'pontos', 0); ensureVar(p, 'velocidade', 240);
  ensureVar(p, 'recorde', 0, true).persist = true;
  const sc = p.scenes[0];
  sc.name = 'Corrida';
  sc.width = W; sc.height = H;
  sc.bgColor = '#7cc6ff';
  sc.background = { image: imageFromBackground(p, 'montanhas'), mode: 'tile', parallax: 0, scrollX: -40, tileScale: h.scale };
  const groundY = H - T * 2; // topo do chão
  const grama = h.lib('grama'), terra = h.lib('terra');
  const cols = Math.ceil(W / T);
  h.row(sc, grama, 0, cols, Math.round(groundY / T));
  h.row(sc, terra, 0, cols, Math.round(groundY / T) + 1);

  const heroi = h.lib('ninja', { move: 'platform' });
  heroi.behaviors = heroi.behaviors.filter((b) => b.type === 'platform');
  const plat = heroi.behaviors[0];
  if (plat) Object.assign(plat.params, { speed: 0, jump: 520, gravity: 1500, autoFlip: false, doubleJump: true });
  h.put(sc, heroi, T * 3, groundY - heroi.h / 2);

  const espinho = h.lib('espinhos');
  espinho.behaviors = [];
  espinho.name = 'Espinho';
  const moeda = h.lib('moeda');
  moeda.behaviors = moeda.behaviors.filter((b) => b.type !== 'collect');

  const btnA = h.lib('botaoA');
  h.put(sc, btnA, W - 70, H - 76, { layer: 'hud' });
  const txt = h.lib('textoPontos');
  const ti = h.put(sc, txt, 150, 24, { layer: 'hud', w: 280 });
  ti.text = 'Pontos: {pontos}   Recorde: {recorde}';

  const mv = (id) => a('obj.moveBy', id, { dx: '-velocidade * dt', dy: '0' });
  sc.events = [
    newComment('Toque na tela (ou no botão laranja) para pular. Dá para pular duas vezes no ar!'),
    E([c('sys.start')], [a('var.set', null, { var: 'pontos', value: '0' }), a('var.set', null, { var: 'velocidade', value: '240' }), a('snd.music', null, { music: mus(p, 'aventura') })]),
    E([c('touch.tap')], [a('b:platform:jump', heroi.id, { f: 520 }), a('snd.play', null, { sound: snd(p, 'pulo'), vol: 60 })]),
    newComment('Tudo anda para a esquerda: parece que o ninja está correndo.'),
    E([c('sys.always')], [mv(espinho.id), mv(moeda.id)]),
    E([c('sys.every', null, { s: 1.6 })], [a('sys.create', null, { object: espinho.id, x: String(W + T), y: String(groundY - espinho.h / 2) })]),
    E([c('sys.every', null, { s: 1.1 }), c('sys.chance', null, { p: 60 })], [a('sys.create', null, { object: moeda.id, x: String(W + T * 2), y: `escolher(${groundY - T * 2}, ${groundY - T * 4})` })]),
    E([c('obj.comparePos', espinho.id, { axis: 'x', op: '<', value: String(-T) })], [a('obj.destroy', espinho.id)]),
    E([c('obj.comparePos', moeda.id, { axis: 'x', op: '<', value: String(-T) })], [a('obj.destroy', moeda.id)]),
    E([c('sys.every', null, { s: 0.1 })], [a('var.add', null, { var: 'pontos', value: 1 })]),
    E([c('sys.every', null, { s: 5 })], [a('var.add', null, { var: 'velocidade', value: 20 })]),
    E([c('obj.collides', heroi.id, { other: moeda.id })], [a('obj.destroy', moeda.id), a('var.add', null, { var: 'pontos', value: 25 }), a('snd.play', null, { sound: snd(p, 'moeda') })]),
    E([c('obj.collides', heroi.id, { other: espinho.id })], [
      a('snd.play', null, { sound: snd(p, 'dano') }), a('cam.shake', null, { f: 8, s: 0.3 }), a('sys.vibrate', null, { ms: 150 }),
      a('var.record', null, { var: 'recorde', value: 'pontos' }),
      a('sys.dialog', null, { text: 'Fim da corrida! Você fez {pontos} pontos.', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' }),
    ]),
    E([c('sys.dialogClosed', null, { tag: 'fim' })], [a('sys.restart')]),
  ];
}

// ============================================================ QUEBRA-BLOCOS
function buildBreakout(p) {
  const h = helpers(p);
  defaultSounds(p);
  ensureSound(p, 'quebrar');
  const W = p.settings.width, H = p.settings.height, T = h.T;
  ensureVar(p, 'pontos', 0); ensureVar(p, 'vidas', 3);
  const sc = p.scenes[0];
  sc.name = 'Quebra-blocos';
  sc.width = W; sc.height = H;
  sc.bgColor = '#14122a';
  sc.background = { image: imageFromBackground(p, 'noite'), mode: 'cover' };

  const parede = addObject(p, { name: 'Parede', kind: 'shape', w: 20, h: H, props: { shape: 'rect', color: '#ff00ff55', hidden: true } });
  parede.behaviors = [{ id: 'pw', type: 'solid', enabled: true, params: {} }];
  h.put(sc, parede, -10, H / 2);
  h.put(sc, parede, W + 10, H / 2);
  h.put(sc, parede, W / 2, -10, { w: W + 40, h: 20 });

  const tijolo = h.lib('tijolo');
  tijolo.behaviors = [];
  tijolo.name = 'Tijolo';
  const cols = Math.floor((W - T) / T), x0 = (W - cols * T) / 2 + T / 2;
  const tints = ['', '#ffd166', '#7ad7ff', '#a6f08a', '#ff9ec7'];
  for (let r = 0; r < 5; r++) for (let i = 0; i < cols; i++) {
    const inst = h.put(sc, tijolo, x0 + i * T, T * 3 + r * Math.round(T * 0.7), { w: T - 3, h: Math.round(T * 0.6) });
    if (tints[r]) inst.tint = tints[r];
  }

  const raquete = addObject(p, { name: 'Raquete', kind: 'shape', w: Math.round(T * 2.8), h: Math.round(T * 0.45), props: { shape: 'rect', color: '#e8823a', radius: 6, stroke: '#1d1726', strokeW: 2 } });
  raquete.behaviors = [
    { id: 'r1', type: 'eight', enabled: true, params: { speed: 360, dirs: 'h', autoFlip: false, autoAnim: false } },
    { id: 'r2', type: 'bound', enabled: true, params: { mode: 'scene' } },
  ];
  const ry = H - T * 3;
  h.put(sc, raquete, W / 2, ry);

  const bola = addObject(p, { name: 'Bola', kind: 'shape', w: 12, h: 12, props: { shape: 'circle', color: '#f2f4fa', stroke: '#1d1726', strokeW: 2 } });
  bola.behaviors = [{ id: 'b1', type: 'bullet', enabled: true, params: { speed: 300, gravity: 0, onSolid: 'bounce', rotate: false, life: 0 } }];
  bola.name = 'Bola';
  h.put(sc, bola, W / 2, ry - T * 2, { angle: -60 });

  const txt = h.lib('textoPontos');
  h.put(sc, txt, 112, 24, { layer: 'hud' });
  const hearts = h.lib('coracoes');
  h.put(sc, hearts, W - 58, 24, { layer: 'hud' });

  sc.events = [
    newComment('Arraste o dedo na tela para mover a raquete. Quebre todos os tijolos!'),
    E([c('sys.start')], [a('var.set', null, { var: 'pontos', value: '0' }), a('var.set', null, { var: 'vidas', value: '3' }), a('snd.music', null, { music: mus(p, 'festa') })]),
    E([c('touch.holding')], [a('obj.followTouch', raquete.id, { axis: 'x' })]),
    newComment('A bola sai para o lado em que bateu na raquete.'),
    E([c('obj.collides', bola.id, { other: raquete.id })], [
      a('b:bullet:bounceOff', bola.id, { other: raquete.id, mode: 'paddle' }),
      a('snd.play', null, { sound: snd(p, 'clique'), vol: 70 }),
    ]),
    E([c('obj.collides', bola.id, { other: tijolo.id })], [
      a('b:bullet:bounceOff', bola.id, { other: tijolo.id, mode: 'normal' }),
      a('obj.particles', tijolo.id, { preset: 'faiscas' }),
      a('obj.destroy', tijolo.id), a('var.add', null, { var: 'pontos', value: 10 }), a('snd.play', null, { sound: snd(p, 'quebrar'), vol: 70 }),
    ]),
    E([c('obj.comparePos', bola.id, { axis: 'y', op: '>', value: String(H + 20) })], [
      a('var.sub', null, { var: 'vidas', value: 1 }), a('snd.play', null, { sound: snd(p, 'dano') }), a('cam.shake', null, { f: 5, s: 0.25 }),
      a('obj.setPos', bola.id, { x: Math.round(W / 2), y: Math.round(ry - T * 2) }), a('b:bullet:setAngle', bola.id, { a: -60 }),
    ]),
    E([c('var.compare', null, { var: 'vidas', op: '<=', value: '0' }), c('sys.once')], [
      a('snd.play', null, { sound: snd(p, 'derrota') }),
      a('sys.dialog', null, { text: 'Fim de jogo! Você fez {pontos} pontos.', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' }),
    ]),
    E([c('obj.count', tijolo.id, { op: '=', n: 0 }), c('sys.once')], [
      a('snd.play', null, { sound: snd(p, 'vitoria') }),
      a('sys.dialog', null, { text: 'Você quebrou todos os tijolos! {pontos} pontos.', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' }),
    ]),
    E([c('sys.dialogClosed', null, { tag: 'fim' })], [a('sys.restart')]),
  ];
}

// ============================================================ PING-PONG
function buildPong(p) {
  const h = helpers(p);
  defaultSounds(p);
  const W = p.settings.width, H = p.settings.height, T = h.T;
  ensureVar(p, 'pontos', 0); ensureVar(p, 'pontosRobo', 0);
  const sc = p.scenes[0];
  sc.name = 'Partida';
  sc.width = W; sc.height = H;
  sc.bgColor = '#1d6f4a';
  sc.background = { image: imageFromBackground(p, 'quarto'), mode: 'cover' };

  const parede = addObject(p, { name: 'Parede', kind: 'shape', w: W + 40, h: 20, props: { shape: 'rect', color: '#ff00ff55', hidden: true } });
  parede.behaviors = [{ id: 'pw', type: 'solid', enabled: true, params: {} }];
  h.put(sc, parede, W / 2, -10);
  h.put(sc, parede, W / 2, H + 10);
  // mesa de verdade: sombra, tampo azul com borda branca, linha do meio e rede
  const sombra = addObject(p, { name: 'Sombra_da_mesa', kind: 'shape', w: W - 56, h: H - 86, props: { shape: 'round', color: '#00000055', radius: 10 } });
  h.put(sc, sombra, W / 2 + 6, H / 2 + 18);
  const mesa = addObject(p, { name: 'Mesa', kind: 'shape', w: W - 60, h: H - 90, props: { shape: 'round', color: '#1f5fae', stroke: '#ffffff', strokeW: 4, radius: 8 } });
  h.put(sc, mesa, W / 2, H / 2 + 10);
  const linha = addObject(p, { name: 'Linha_do_meio', kind: 'shape', w: W - 68, h: 2, props: { shape: 'rect', color: '#ffffffaa' } });
  h.put(sc, linha, W / 2, H / 2 + 10);
  const rede = addObject(p, { name: 'Rede', kind: 'shape', w: 6, h: H - 80, props: { shape: 'rect', color: '#f2f4fa', stroke: '#1d1726', strokeW: 2 } });
  h.put(sc, rede, W / 2, H / 2 + 10);

  const ph = Math.round(T * 2.4), pw = Math.round(T * 0.45);
  const raquete = addObject(p, { name: 'Raquete', kind: 'shape', w: pw, h: ph, props: { shape: 'rect', color: '#e8423f', radius: 6, stroke: '#1d1726', strokeW: 2 } });
  raquete.identity = 'jogador'; raquete.role = 'player';
  raquete.behaviors = [
    { id: 'r1', type: 'eight', enabled: true, params: { speed: 320, dirs: 'v', autoFlip: false, autoAnim: false } },
    { id: 'r2', type: 'bound', enabled: true, params: { mode: 'scene' } },
  ];
  const bola = addObject(p, { name: 'Bolinha', kind: 'shape', w: 14, h: 14, props: { shape: 'circle', color: '#ff9a3d', stroke: '#1d1726', strokeW: 2 } });
  bola.behaviors = [{ id: 'b1', type: 'bullet', enabled: true, params: { speed: 260, gravity: 0, onSolid: 'bounce', rotate: false, life: 0 } }];
  const robo = addObject(p, { name: 'Raquete_do_robô', kind: 'shape', w: pw, h: ph, props: { shape: 'rect', color: '#2a2f3a', radius: 6, stroke: '#1d1726', strokeW: 2 } });
  robo.behaviors = [{ id: 'rr1', type: 'track', enabled: true, params: { target: bola.id, axis: 'y', speed: 170 } }];
  h.put(sc, raquete, 44, H / 2 + 10);
  h.put(sc, robo, W - 44, H / 2 + 10);
  h.put(sc, bola, W / 2, H / 2 + 10, { angle: 200 });

  const placar = addFromLibrary(p, 'titulo', {}, { reuse: false });
  placar.name = 'Placar'; placar.props.text = 'VOCÊ {pontos} x {pontosRobo} ROBÔ'; placar.props.size = 22; placar.w = 420; placar.h = 36;
  h.put(sc, placar, W / 2, 24, { layer: 'hud' });

  const saque = (ang) => [a('obj.setPos', bola.id, { x: Math.round(W / 2), y: Math.round(H / 2 + 10) }), a('b:bullet:setAngle', bola.id, { a: ang })];
  sc.events = [
    newComment('Arraste o dedo para cima e para baixo para mover a sua raquete. O robô acompanha a bolinha sozinho.'),
    E([c('sys.start')], [a('var.set', null, { var: 'pontos', value: '0' }), a('var.set', null, { var: 'pontosRobo', value: '0' }), a('snd.music', null, { music: mus(p, 'festa') }), a('sys.countdown', null, { from: 3, final: 'VAI!', freeze: true })]),
    E([c('touch.holding')], [a('obj.followTouch', raquete.id, { axis: 'y' })]),
    E([c('obj.collides', bola.id, { other: raquete.id })], [a('b:bullet:bounceOff', bola.id, { other: raquete.id, mode: 'paddle' }), a('snd.play', null, { sound: snd(p, 'clique'), vol: 80 })]),
    E([c('obj.collides', bola.id, { other: robo.id })], [a('b:bullet:bounceOff', bola.id, { other: robo.id, mode: 'paddle' }), a('snd.play', null, { sound: snd(p, 'clique'), vol: 80 })]),
    newComment('A bolinha passou de um lado: ponto para o outro.'),
    E([c('obj.comparePos', bola.id, { axis: 'x', op: '>', value: String(W + 20) })], [a('var.add', null, { var: 'pontos', value: 1 }), a('snd.play', null, { sound: snd(p, 'moeda') }), a('obj.particles', raquete.id, { preset: 'confete' }), ...saque(160)]),
    E([c('obj.comparePos', bola.id, { axis: 'x', op: '<', value: '-20' })], [a('var.add', null, { var: 'pontosRobo', value: 1 }), a('snd.play', null, { sound: snd(p, 'dano') }), a('cam.shake', null, { f: 4, s: 0.25 }), ...saque(20)]),
    E([c('var.compare', null, { var: 'pontos', op: '>=', value: '5' }), c('sys.once')], [a('snd.play', null, { sound: snd(p, 'vitoria') }), a('sys.dialog', null, { text: 'Você venceu! {pontos} x {pontosRobo}', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' })]),
    E([c('var.compare', null, { var: 'pontosRobo', op: '>=', value: '5' }), c('sys.once')], [a('snd.play', null, { sound: snd(p, 'derrota') }), a('sys.dialog', null, { text: 'O robô venceu... {pontosRobo} x {pontos}. Tente de novo!', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' })]),
    E([c('sys.dialogClosed', null, { tag: 'fim' })], [a('sys.restart')]),
  ];
}

function buildEmpty(p) {
  const h = helpers(p);
  defaultSounds(p);
  ensureVar(p, 'pontos', 0);
  const sc = p.scenes[0];
  sc.width = p.settings.width; sc.height = p.settings.height;
  sc.background = { image: imageFromBackground(p, 'ceu'), mode: 'cover' };
  sc.events = [newComment('Adicione objetos na aba OBJETOS, posicione na CENA e crie as regras aqui com o botão "+ Evento".')];
}

/** Cria um projeto a partir de um modelo. */
export function createFromTemplate(id, { name, orientation, style = 'pixel' } = {}) {
  const t = TEMPLATES.find((x) => x.id === id) || TEMPLATES[TEMPLATES.length - 1];
  const p = newProject({ name: name || t.name, orientation: orientation || t.orientation });
  const prevStyle = artStyle();
  setArtStyle(style);
  p.settings.artStyle = style === 'smooth' || style === 'desenho' ? style : 'pixel';
  p.settings.pixelArt = p.settings.artStyle === 'pixel';
  switch (t.id) {
    case 'plataforma': buildPlatform(p); break;
    case 'nave': buildShooter(p); break;
    case 'aventura': buildAdventure(p); break;
    case 'futebol': buildSoccer(p); break;
    case 'corredor': buildRunner(p); break;
    case 'blocos': buildBreakout(p); break;
    case 'pingpong': buildPong(p); break;
    default: buildEmpty(p);
  }
  // referências de cena por nome -> id
  const byName = new Map(p.scenes.map((s) => [s.name.toLowerCase(), s.id]));
  for (const s of p.scenes) {
    const fix = (list) => { for (const ev of list) { for (const x of [...(ev.conds || []), ...(ev.acts || [])]) if (x.params && typeof x.params.scene === 'string' && byName.has(x.params.scene.toLowerCase())) x.params.scene = byName.get(x.params.scene.toLowerCase()); if (ev.subs) fix(ev.subs); } };
    fix(s.events);
  }
  // ícone padrão: o jogador
  const pl = findPlayer(p) || objList(p).find((o) => o.kind === 'sprite');
  if (pl) p.settings.icon = pl.id;
  setArtStyle(prevStyle);
  return p;
}

export { SFX_PRESETS };
