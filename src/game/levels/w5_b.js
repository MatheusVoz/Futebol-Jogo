// =============================================================================
// levels/w5_b.js — MUNDO 5 (O Coração da Dimensão), fases 3 e 4.
//   w5_3 "Ruínas dos Mundos" — pedaços da Floresta, dos Relógios, do Oceano e do
//         Pesadelo costurados juntos; cristais da fenda (A/B), ruínas que caem (u),
//         bonecos de pano iguais ao Costureiro (placas w5_ruins_1/2), Eco (w5_tecela_2),
//         primeiro par de portais.
//   w5_4 "Labirinto de Portais" — 3 andares em zigue-zague; muralhas de fase com
//         portais para contorná-las, sala secreta só por portal, nichos de estrela.
// =============================================================================
import { registerLevel } from '../registry.js';
import { grid, pit, back, hide, isle, isle5, hangWall, npc, W5, rect, threadDoor, arena, phaseFlip, hooks, vault } from './w5_a.js';

// =============================================================================
// w5_3 — Ruínas dos Mundos. Chão na linha 21.
// =============================================================================
{
  const m = grid(364, 28), G = 21;
  m.ground(0, 363, G);
  // --- A: pedaço da Floresta ---------------------------------------------------
  m.put(3, 20, 'P'); m.sign(7, 20, 'w5_ruins_1');
  m.fill(14, 6, 14, 20, ':');
  m.plat(11, 13, 17); m.plat(15, 18, 13); m.plat(10, 13, 9); m.put(11, 8, '*');      // ★1 (copa)
  m.line(15, 18, 12); m.put(12, 16, 'o');
  m.put(24, 20, 'a');
  m.fill(30, 21, 40, 24, '~'); m.line(31, 39, 23, 'o', 2); m.put(36, 15, 'g');
  // --- B: pedaço dos Relógios ---------------------------------------------------
  m.put(44, 20, 'h'); m.put(46, 20, 'K');
  pit(m, 52, 57, G); m.fill(52, G, 57, G, 'u'); m.line(52, 57, 18);
  m.put(64, 16, 'b');
  m.put(68, 20, 'l');
  rect(m, 72, 14, 73, 20, 'm'); hangWall(m, 72, 73, 13);
  // --- C: Eco da Tecelã, bonecos de pano, poço de fases -------------------------
  npc(m, 80, 20, 'tecela', 'w5_tecela_2');
  m.sign(84, 20, 'w5_ruins_2');
  pit(m, 89, 102, G); m.fill(95, 21, 96, 27, '%');
  rect(m, 90, 19, 93, 19, 'p'); rect(m, 98, 19, 101, 19, 'm'); m.put(95, 20, 'l');
  m.line(90, 101, 17, 'o', 2);
  rect(m, 99, 15, 100, 15, 'm'); m.put(100, 12, '*');        // ★2 (degrau vermelho)
  m.put(110, 20, 'd');
  hangWall(m, 116, 117, 14); m.fill(116, 15, 117, 20, 'S');
  m.put(120, 20, 'K'); m.put(122, 20, 'h');
  // --- D: pedaço do Oceano ------------------------------------------------------
  m.fill(128, 21, 160, 25, '~');
  m.plat(140, 144, 17); m.line(140, 144, 16);
  m.line(130, 158, 24, 'o', 4); m.put(136, 14, 'g'); m.put(152, 14, 'g');
  m.put(166, 20, 'a'); m.put(163, 20, 'K');
  // --- E: pedaço do Pesadelo (túnel) --------------------------------------------
  hangWall(m, 168, 205, 16, '#');
  m.put(170, 19, 'v'); m.put(173, 19, 'v');
  m.fill(180, 17, 180, 20, 'Y');
  m.put(188, 20, 'a'); m.put(192, 17, 'g');
  m.fill(196, 17, 196, 20, 'Y'); m.put(194, 19, 'v');
  m.put(186, G, 'H'); m.put(187, G, 'H');                    // segredo
  m.put(183, 23, 'X'); m.put(190, 23, 'r'); m.line(184, 185, 23); m.line(188, 189, 23);
  hide(m, 182, 22, 191, 23);
  m.line(198, 204, 19, 'o', 2);
  // --- F: portais, saída ---------------------------------------------------------
  m.put(212, 20, 'K'); m.put(214, 20, 'h');
  m.sign(217, 20, 'w5_sign_portal');
  m.put(220, 20, 'j', { pair: 'w53a' });
  isle5(m, 232, 238, 11, 2, '#', 1); m.put(234, 10, 'j', { pair: 'w53a' }); m.put(237, 10, '*');   // ★3
  m.line(224, 230, 18, 'o', 2);
  m.put(244, 20, 'a'); m.put(250, 15, 'b');
  m.put(256, 20, 'K'); m.put(254, 20, 'h');
  // --- G: A SALA VIRA — a fenda troca sozinha; pule NA HORA da virada ------------------
  m.sign(259, 20, 'w5_sign_flip');
  pit(m, 262, 301, G);
  const flips = [[264, 19, 'm'], [269, 18, 'p'], [274, 17, 'm'], [279, 16, 'p'], [289, 16, 'p'], [294, 17, 'm'], [298, 18, 'p']];
  for (const [x, y, ch] of flips) { rect(m, x, y, x + 2, y, ch); m.put(x + 1, y - 2, 'o'); }
  isle5(m, 283, 286, 17, 2, '#', 1); m.put(284, 16, 'h');           // ilhota de respiro no meio
  phaseFlip(m, { id: 'w53f', x0: 257, x1: 301, period: 3 });
  // --- H: ARENA DAS RUÍNAS (inimigos de todos os mundos costurados juntos) ------------
  m.put(303, 20, 'K');
  arena(m, { id: 'w53a', x0: 306, x1: 322, floor: G, title: 'Ecos de todos os mundos!', reward: { x: 314, y: 20, contents: 'buttons:20' }, waves: [
    [['w1_corrupt_toy', 310, 20], ['w3_tinsoldier', 318, 20], ['w3_cogbat', 314, 14]],
    [['w4_creepydoll', 310, 20], ['w4_creepydoll', 318, 20], ['w1_paperbird', 314, 13]],
    [['w5_patchgolem', 314, 20], ['w5_needlebat', 309, 13], ['w5_needlebat', 319, 13]],
  ] });
  // --- I: COFRE DAS RUÍNAS (desafio: ruínas que caem + Remendo, orbes + barreira) -----
  m.sign(324, 20, 'w5_sign_vault2');
  m.plat(323, 325, 18);
  vault(m, { x0: 326, x1: 348, top: 13, inTop: 15, floor: G, ch: '#' });
  m.fill(329, 20, 342, 20, '^');
  m.fill(329, 18, 341, 18, 'u');
  for (let x = 329; x <= 341; x++) m.props[`${x},18`] = { shake: 0.8 };
  m.put(332, 17, 'v'); m.put(338, 17, 'v');
  m.fill(344, 15, 344, 20, 'Y');
  m.put(347, 20, 'c', { contents: 'patch' });
  m.line(327, 347, 12, 'o', 3);
  // --- J: saída --------------------------------------------------------------------------
  m.fill(352, 19, 363, 20, '%'); m.put(358, 18, 'E');
  back(m, 2, 12, 26, 20); back(m, 42, 10, 66, 20); back(m, 76, 12, 88, 20); back(m, 206, 10, 230, 20); back(m, 168, 17, 205, 20);

  registerLevel({
    ...W5, id: 'w5_3', index: 3, name: 'Ruínas dos Mundos', subtitle: 'Mundo 5-3',
    music: 'w5_level', timeOfDay: 'dusk', parTime: 340, darkness: 0,
    map: m.build(), props: m.props, objects: m.objects, ...hooks(m),
  });
}

// =============================================================================
// w5_4 — Labirinto de Portais. Andares: F1 (piso 32) →, F2 (piso 22) ←, F3 (piso 12) →.
// =============================================================================
{
  const m = grid(220, 36);
  m.fill(0, 32, 219, 35, '%');                  // F1
  m.fill(0, 22, 203, 23, '%');                  // F2 / teto F1
  m.fill(16, 12, 219, 13, '%');                 // F3 / teto F2
  // ------------------------------------------------------------- F1 (→)
  m.put(3, 31, 'P'); m.sign(6, 31, 'w5_sign_portal');
  m.put(12, 31, 'j', { pair: 'w54a' }); rect(m, 16, 24, 17, 31, 'm'); m.put(20, 31, 'j', { pair: 'w54a' });
  m.line(8, 11, 29);
  m.put(30, 31, 'a'); m.put(40, 26, 'b'); m.line(24, 44, 29, 'o', 4);
  pit(m, 48, 53, 32); m.fill(48, 32, 53, 32, 'u');
  m.put(62, 31, 'd');
  m.put(70, 31, 'K'); m.put(72, 31, 'h');
  m.put(78, 31, 'l'); rect(m, 82, 24, 83, 31, 'p'); rect(m, 90, 24, 91, 31, 'm'); m.put(86, 31, 'l'); m.put(94, 31, 'l');
  m.put(100, 30, 'v'); m.put(103, 30, 'v'); rect(m, 108, 24, 108, 31, 'Y');
  m.put(140, 25, 'g');
  // ARENA DO SALÃO DE BAIXO (eco espelha seus dashes; sentinela: desvie do raio; golem: Tesoura)
  arena(m, { id: 'w54a', x0: 111, x1: 127, floor: 32, top: 24, title: 'O salão se fecha!', reward: { x: 119, y: 31, contents: 'buttons:20' }, waves: [
    [['w5_echo', 119, 31], ['w5_needlebat', 115, 26], ['w5_needlebat', 123, 26]],
    [['w5_riftweaver', 116, 31], ['w5_sentinel', 122, 26]],
    [['w5_patchgolem', 119, 31], ['w5_needlebat', 119, 25]],
  ] });
  // segredo: sala sob o piso, só por portal
  m.put(132, 31, 'j', { pair: 'w54s' });
  m.clear(129, 33, 140, 34);
  m.put(131, 34, 'X'); m.put(133, 34, 'r'); m.line(134, 136, 34); m.put(130, 34, 'e');
  m.put(138, 34, 'j', { pair: 'w54s' });
  hide(m, 129, 33, 140, 34);
  m.put(144, 31, 'K'); m.put(149, 26, 'q', { dx: 9, dy: 3 }); pit(m, 150, 155, 32);
  m.put(165, 31, 'a'); m.line(160, 186, 29, 'o', 4); m.put(178, 26, 'b');
  m.put(190, 31, 'h');
  // poço A (direita)
  m.fill(212, 28, 214, 28, '%'); m.fill(206, 25, 208, 25, '%'); rect(m, 216, 14, 217, 31, 'w');
  // ------------------------------------------------------------- F2 (←)
  m.put(200, 21, 'K'); m.put(198, 21, 'h'); m.put(190, 21, 'a');
  m.fill(180, 14, 181, 21, 'S');
  m.put(170, 15, 'g'); m.put(160, 16, 'b'); m.line(150, 175, 19, 'o', 5);
  m.put(124, 21, 'K'); m.put(117, 20, 'v'); m.put(115, 20, 'v'); rect(m, 110, 14, 110, 21, 'Y');
  m.put(100, 21, 'd');
  phaseFlip(m, { id: 'w54f', x0: 78, x1: 94, period: 3 });     // as passarelas de fase viram sozinhas
  m.fill(80, 21, 85, 21, '^'); m.fill(86, 20, 86, 21, '%'); m.fill(87, 21, 92, 21, '^');
  rect(m, 81, 19, 84, 19, 'm'); rect(m, 88, 19, 91, 19, 'p'); m.put(86, 19, 'l');
  m.line(81, 91, 17, 'o', 2);
  m.put(70, 15, 'g'); m.put(60, 21, 'a'); m.put(40, 21, 'h');
  m.put(30, 21, 'j', { pair: 'w54b' });                       // portal p/ o nicho do ★1
  m.fill(194, 2, 206, 8, '%'); m.clear(196, 4, 204, 7);
  m.put(198, 7, 'j', { pair: 'w54b' }); m.put(202, 7, '*'); m.line(199, 201, 5);   // ★1
  // poço B (esquerda)
  m.fill(4, 18, 6, 18, '%'); m.fill(10, 15, 12, 15, '%'); rect(m, 1, 4, 2, 21, 'w');
  // ------------------------------------------------------------- F3 (→)
  m.put(20, 11, 'K'); m.put(22, 11, 'h');
  m.fill(40, 11, 45, 11, '^'); m.fill(46, 10, 46, 11, '%'); m.fill(47, 11, 52, 11, '^');
  m.put(38, 7, 'q', { dx: 16, dy: 2 }); m.line(40, 52, 6, 'o', 3);
  m.put(60, 11, 'a'); m.put(70, 6, 'b');
  m.put(77, 11, 'l'); rect(m, 80, 4, 81, 11, 'm'); m.put(84, 11, 'l'); rect(m, 87, 4, 88, 11, 'p'); m.put(91, 11, 'l');
  m.put(95, 10, 'v'); m.put(97, 10, 'v'); threadDoor(m, 100, 100, 3, 4, 11);
  m.put(103, 11, 'K'); m.put(110, 6, 'g');
  m.put(112, 5, '@', { group: 'w54sky' }); isle5(m, 114, 118, 3, 2, '#', 1); m.put(117, 2, 'c', { contents: 'buttons:20' }); m.line(114, 116, 2);   // gancho → baú no céu m.put(125, 6, 'g');
  m.put(130, 11, 'j', { pair: 'w54c' }); isle5(m, 148, 152, 4, 1, '#', 1); m.put(149, 3, 'j', { pair: 'w54c' }); m.put(151, 3, '*');  // ★2
  m.put(140, 11, 'f'); m.put(160, 11, 'd');
  m.fill(170, 11, 175, 11, '^'); m.fill(170, 10, 175, 10, 'u');
  m.put(186, 7, 's', { w: 3, ay: 2, period: 4 }); m.put(186, 3, '*');   // ★3
  m.put(195, 11, 'a'); m.line(178, 200, 9, 'o', 4);
  m.fill(212, 10, 219, 11, '%'); m.put(216, 9, 'E');
  back(m, 0, 24, 219, 31); back(m, 0, 14, 219, 21);

  registerLevel({
    ...W5, id: 'w5_4', index: 4, name: 'Labirinto de Portais', subtitle: 'Mundo 5-4',
    music: 'w5_level', timeOfDay: 'night', parTime: 340, darkness: 0.1,
    map: m.build(), props: m.props, objects: m.objects, ...hooks(m),
  });
}
