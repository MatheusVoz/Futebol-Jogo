// =============================================================================
// levels/w5_a.js — MUNDO 5 (O Coração da Dimensão), fases 1 e 2.
//   w5_1 "O Tear das Tecelãs" — altar da Forma Desfiada no Tear; orbes (v) para
//         carregar, barreiras de fio (Y), plataformas no ar (★); cristal da fenda
//         (l) com blocos de fase A/B (m/p); ilhas à deriva (s); tirolesa (q);
//         placa + Retalho Fantasma; ilhós. Eco da Tecelã (w5_tecela_1).
//   w5_2 "Ponte de Fios" — ilhas sobre o vazio ligadas por tirolesas de fio,
//         ilhas de retalhos à deriva e correntes ascendentes (w).
// Utilitários de montagem vêm de w3_a.js (grid/pit/back/hide/isle/npc).
// =============================================================================
import { registerLevel } from '../registry.js';
import { grid, pit, back, hide, isle, npc } from './w3_a.js';
import { arena, phaseFlip, hooks, vault } from './w4/kit.js';
export { arena, phaseFlip, hooks, vault };

export const W5 = { world: 5, tileset: 'w5', background: 'w5', ambient: 'w5_threads', oxygen: false };
/** Retângulo de células de mecânica (m/p/w/Y...) com props na célula do canto. */
export function rect(m, x0, y0, x1, y1, ch, pr) { m.fill(x0, y0, x1, y1, ch); if (pr) m.props[`${x0},${y0}`] = pr; return m; }
/** Porta de barreira de fio: parede sólida acima, 'Y' de y0 até y1. */
export function threadDoor(m, x0, x1, top, y0, y1) { m.fill(x0, top, x1, y0 - 1, '%'); return m.fill(x0, y0, x1, y1, 'Y'); }
/** Muralha que desce do alto do mapa (linha 0) até y1 — nada de pilar começando no ar. */
export function hangWall(m, x0, x1, y1, ch = '%') { return m.fill(x0, 0, x1, y1, ch); }
export { grid, pit, back, hide, isle, npc };

/**
 * Ilha de tecido FLUTUANTE: topo cheio (`full` linhas) e base afunilando num cone
 * irregular até uma ponta — lê como ilha com fundo desfiado (o tileset pendura fios
 * por baixo), não como bloco cortado. Se a ilha encosta no fundo do mapa vira
 * penhasco reto (continua para baixo, fora da tela).
 */
export function isle5(m, x0, x1, top, d = 4, ch = '#', full = 2) {
  if (top + d >= m.H) return isle(m, x0, x1, top, d, ch);
  const W = x1 - x0 + 1;
  if (W <= 2) return m.fill(x0, top, x1, top, ch);           // retalho fininho
  let a = x0, b = x1;
  const rowsN = d + 1;
  for (let r = 0; r < rowsN && top + r < m.H; r++) {
    if (r >= full) {
      const k = (r - full + 1) / (rowsN - full);
      const inset = Math.round(Math.pow(k, 0.85) * (W - 2) / 2);
      const jl = ((x0 * 7 + r * 13 + top) % 3 === 0) ? 1 : 0, jr = ((x1 * 5 + r * 11 + top) % 3 === 0) ? 1 : 0;
      a = Math.max(a, x0 + inset + jl); b = Math.min(b, x1 - inset - jr);
      if (b < a) break;
    }
    m.fill(a, top + r, b, top + r, ch);
  }
  return m;
}

// =============================================================================
// w5_1 — O Tear das Tecelãs. Chão na linha 21 (Tico em pé na 20).
// =============================================================================
{
  const m = grid(322, 28), G = 21;
  m.ground(0, 321, G);
  // --- A: chegada + Eco da Tecelã + altar ------------------------------------
  m.put(3, 20, 'P'); m.sign(6, 20, 'w5_sign_heart'); m.line(9, 14, 18);
  m.put(18, 15, 'g');
  npc(m, 24, 20, 'tecela', 'w5_tecela_1');
  m.fill(28, 20, 36, 20, '%'); m.put(32, 19, 'Q', { ability: 'unravel' }); m.line(29, 35, 17, 'o', 2);
  m.fill(27, 6, 37, 6, '%'); m.fill(27, 7, 27, 19, ':'); m.fill(37, 7, 37, 19, ':');    // o Tear
  // --- B: orbes + barreira de fio -------------------------------------------
  m.sign(39, 20, 'w5_sign_unravel');
  m.put(41, 18, 'v'); m.put(44, 18, 'v'); m.put(47, 18, 'v');
  threadDoor(m, 50, 51, 0, 15, 20);
  m.put(54, 20, 'e');
  // ★1: alto sobre o vão — só com as plataformas da Forma Desfiada
  m.sign(53, 20, 'w5_sign_airplat');
  pit(m, 56, 61, G); m.arc(56, 18, 6, 2);
  m.put(59, 7, '*'); m.line(58, 60, 9);
  m.put(70, 20, 'a'); m.put(78, 16, 'b');
  m.put(84, 20, 'K'); m.put(86, 20, 'h');
  // --- C: cristal da fenda + blocos de fase ----------------------------------
  m.sign(88, 20, 'w5_sign_rift');
  m.put(90, 20, 'l');
  rect(m, 93, 14, 94, 20, 'm');                         // muralha vermelha (fase A)
  hangWall(m, 93, 94, 13);
  pit(m, 97, 110, G); m.fill(103, 21, 104, 27, '%');
  rect(m, 98, 18, 101, 18, 'p'); rect(m, 106, 17, 109, 17, 'p'); m.line(98, 109, 15, 'o', 2);
  m.put(113, 20, 'l');
  rect(m, 116, 14, 117, 20, 'p'); hangWall(m, 116, 117, 13);   // muralha azul (fase B)
  // --- D: ilhas à deriva ------------------------------------------------------
  pit(m, 120, 140, G);
  m.fill(126, 19, 127, 27, '%'); m.fill(133, 18, 134, 27, '%');
  m.put(122, 17, 's', { w: 3, ay: 1, period: 3.5 }); m.put(129, 15, 's', { w: 3, ax: 1.5, period: 4 });
  m.put(136, 15, 's', { w: 3, ay: 1.5, period: 3, phase: 0.5 });
  m.line(121, 139, 13, 'o', 3); m.put(131, 10, 'g');
  // --- E: checkpoint 2, golem, tirolesa ---------------------------------------
  m.put(144, 20, 'K'); m.put(146, 20, 'h');
  m.put(150, 20, 'd');
  m.fill(152, 17, 153, 20, '%'); m.fill(155, 12, 160, 20, '%'); m.line(155, 159, 11);
  m.sign(156, 11, 'w5_sign_rail');
  pit(m, 161, 172, G); m.fill(166, 19, 167, 27, '%');
  m.put(161, 10, 'q', { dx: 11, dy: 6 });
  // --- F: segredo (rachadura no piso) + eco sombrio ----------------------------
  m.put(182, G, 'H'); m.put(183, G, 'H');
  m.put(180, 23, 'X'); m.put(186, 23, 'r'); m.line(177, 179, 23); m.line(187, 189, 23); m.put(184, 23, 'e');
  hide(m, 176, 22, 190, 23);
  m.put(195, 20, 'f'); m.put(200, 15, 'g');
  // --- G: placa segurada pelo Retalho Fantasma --------------------------------
  m.sign(203, 20, 'w5_sign_decoy');
  m.put(206, 20, 'D', { signal: 'w51_gate' });
  hangWall(m, 211, 213, 16); m.put(212, 20, 'G', { signal: 'w51_gate' });
  m.put(215, 20, 'K');
  // --- H: ilhós até o mirante (★2), cofre de fios (★3), saída -----------------
  m.put(218, 18, '@', { group: 'w51' }); m.put(225, 12, '@', { group: 'w51' });
  isle5(m, 224, 229, 13, 2, '#', 1); m.put(228, 12, '*'); m.line(225, 227, 12);   // ★2
  m.put(222, 19, 'v');
  m.fill(229, 17, 230, 20, '%'); m.fill(232, 14, 238, 20, '%'); m.clear(233, 17, 237, 20); m.fill(232, 17, 232, 20, 'Y');
  m.put(236, 20, '*'); m.put(234, 20, 'o');                  // ★3
  m.line(232, 238, 13, 'o', 2);
  m.put(242, 20, 'a');
  m.put(246, 20, 'K'); m.put(248, 20, 'h');
  // --- I: O TEAR DESPERTA — arena (morcegos: soco ↑; golem: Tesoura; tecelã: pule o fio)
  arena(m, { id: 'w51a', x0: 251, x1: 269, floor: G, title: 'O Tear desperta!', reward: { x: 260, y: 20, contents: 'buttons:20' }, waves: [
    [['w5_needlebat', 255, 14], ['w5_needlebat', 265, 14], ['w5_riftweaver', 260, 20]],
    [['w5_patchgolem', 260, 20]],
    [['w5_sentinel', 255, 13], ['w5_echo', 264, 20], ['w5_needlebat', 260, 12]],
  ] });
  // --- J: COFRE DE FIOS (desafio: Descosturar → 2 orbes → Forma Desfiada → barreira →
  //        degraus no ar sobre as agulhas; ou gancho no teto) ---------------------------
  m.sign(271, 20, 'w5_sign_vault');
  m.plat(270, 272, 18);
  vault(m, { x0: 273, x1: 294, top: 13, inTop: 15, floor: G, ch: '#' });
  m.put(275, 20, 'v'); m.put(277, 20, 'v');
  m.fill(279, 15, 279, 20, 'Y');
  m.line(282, 288, 18, 'o', 2);                                   // (sem agulhas: o desafio é encher a carga e passar a tempo) m.obj({ type: 'w5_needlebat', x: 289, y: 16 });
  m.put(293, 20, 'c', { contents: 'patch' });
  m.line(274, 293, 12, 'o', 3);
  // --- K: saída ------------------------------------------------------------------------
  m.fill(300, 19, 321, 20, '%'); m.put(314, 18, 'E');
  back(m, 7, 10, 22, 20); back(m, 64, 10, 82, 20); back(m, 140, 12, 150, 20); back(m, 190, 10, 210, 20);

  registerLevel({
    ...W5, id: 'w5_1', index: 1, name: 'O Tear das Tecelãs', subtitle: 'Mundo 5-1',
    music: 'w5_calm', timeOfDay: 'night', parTime: 320, darkness: 0,
    map: m.build(), props: m.props, objects: m.objects, ...hooks(m),
  });
}

// =============================================================================
// w5_2 — Ponte de Fios. Ilhas sobre o vazio.
// =============================================================================
{
  const m = grid(352, 30);
  const I = (x0, x1, top, d = 4, full = 2) => isle5(m, x0, x1, top, d, '#', full);
  I(0, 14, 18, 7, 3); m.put(3, 17, 'P'); m.sign(7, 17, 'w5_sign_bridge'); m.line(9, 13, 15);
  I(21, 32, 16); m.put(27, 15, 'a'); m.line(22, 25, 14);
  m.put(33, 12, 'q', { dx: 8, dy: 4 });
  m.put(37, 8, '*');                                         // ★1 (pulo duplo saindo da tirolesa)
  I(40, 52, 19); m.put(46, 14, 'g'); m.line(42, 50, 17, 'o', 2);
  // corrente ascendente até a ilha alta
  m.sign(51, 18, 'w5_sign_updraft');
  rect(m, 53, 9, 54, 22, 'w');
  I(56, 57, 15, 2); I(60, 72, 11);
  m.put(62, 10, 'K'); m.put(64, 10, 'h'); m.put(68, 7, 'b'); m.line(65, 71, 9, 'o', 2);
  m.put(74, 14, 's', { w: 3, ay: 1, period: 3.5 });
  I(77, 90, 15); m.put(84, 14, 'a'); m.line(78, 82, 13);
  m.put(91, 11, 'q', { dx: 8, dy: 5 }); m.line(92, 98, 10, 'o', 3);
  // ilha 6 com sala escondida (rachadura no topo)
  I(97, 110, 17, 6, 4); m.put(100, 16, 'h'); m.put(104, 12, 'g');
  m.put(106, 17, 'H'); m.put(107, 17, 'H');
  m.put(102, 19, 'r'); m.put(104, 19, 'X'); m.line(108, 109, 19); m.line(102, 109, 18, 'o', 3);
  hide(m, 101, 18, 109, 19);
  // ilha 7: barreira de fios
  I(117, 130, 15); m.put(119, 13, 'v'); m.put(121, 13, 'v');
  threadDoor(m, 124, 124, 3, 11, 14); m.put(128, 14, 'd');
  // ilha 8 + ilhas à deriva
  I(137, 150, 18); m.put(139, 17, 'K'); m.put(141, 17, 'h');
  m.put(152, 15, 's', { w: 3, ay: 1.5, period: 4 }); I(157, 158, 16, 2);
  m.put(161, 12, 's', { w: 3, ax: 2, period: 4.5 });
  m.line(151, 163, 11, 'o', 3);
  I(165, 180, 14); m.put(172, 13, 'f');
  rect(m, 181, 5, 182, 13, 'w'); m.put(180, 4, '*');         // ★2 (corrente)
  m.put(183, 11, 'q', { dx: 8, dy: 5 });
  I(188, 200, 17); m.put(190, 16, 'K'); m.put(192, 16, 'h'); m.put(196, 13, 'b');
  I(207, 215, 15); m.put(211, 10, 'g'); m.line(208, 214, 13, 'o', 2);
  // desafio opcional: ilhó solitário no céu → GANCHO até a ilhota do baú
  m.put(211, 8, '@', { group: 'w52sky' }); isle5(m, 213, 217, 5, 2, '#', 1); m.put(216, 4, 'c', { contents: 'buttons:20' }); m.line(213, 215, 4);
  m.put(203, 14, 's', { w: 2, ay: 1, period: 3 });
  I(222, 235, 17); m.put(223, 15, 'v'); m.put(224, 15, 'v');
  m.fill(225, 14, 226, 16, '#');
  m.fill(228, 11, 234, 16, '#'); m.clear(229, 14, 233, 16); m.fill(228, 14, 228, 16, 'Y');
  m.put(231, 16, '*'); m.line(229, 233, 10);                 // ★3
  m.put(218, 13, 's', { w: 3, ay: 1, period: 3.5 });
  I(242, 259, 16, 6, 3); m.put(246, 15, 'a'); m.put(250, 11, 'g'); m.put(244, 15, 'K');
  // --- A PONTE DESABA: a dimensão se desfaz atrás do Tico — corra pelas ruínas! ------
  m.sign(256, 15, 'w5_sign_collapse');
  m.obj({ type: 'w4_chase_trigger', x: 259, y: 0, from: 'left', endX: 328, speed: 98, skin: 'void', toast: 'A ponte está se desfazendo!' });
  m.fill(260, 16, 284, 16, 'u'); m.line(262, 283, 14, 'o', 3);
  for (const x of [266, 273, 280]) m.fill(x, 16, x, 16, '#');           // nós de tecido que seguram a ponte (respiro)
  for (let x = 260; x <= 284; x++) if (m.get(x, 16) === 'u') m.props[`${x},16`] = { shake: 1.0 };   // folga p/ quem hesita
  I(286, 292, 15); m.put(289, 10, 'g');
  m.put(293, 12, 'q', { dx: 20, dy: 1 }); m.line(295, 307, 10, 'o', 3);          // tirolesa longa: solta em cima da próxima ilha
  isle5(m, 297, 298, 18, 1); isle5(m, 305, 306, 20, 1);
  I(311, 318, 15); m.fill(319, 15, 326, 15, 'u'); m.put(322, 15, '#');
  for (let x = 319; x <= 326; x++) if (m.get(x, 15) === 'u') m.props[`${x},15`] = { shake: 1.0 };
  // --- ilha final: os guardiões da ponte (arena) e a saída -------------------------------
  I(327, 351, 15, 7, 3); m.put(329, 14, 'K');
  arena(m, { id: 'w52a', x0: 332, x1: 346, floor: 15, title: 'Guardiões da ponte!', reward: { x: 339, y: 14, contents: 'buttons:20' }, waves: [
    [['w5_needlebat', 336, 8], ['w5_needlebat', 343, 8], ['w5_sentinel', 339, 7]],
    [['w5_riftweaver', 339, 14], ['w5_echo', 336, 14]],
    [['w5_patchgolem', 339, 14], ['w5_needlebat', 339, 7]],
  ] });
  m.put(349, 14, 'E');
  m.put(238, 13, 's', { w: 3, ax: 1, period: 3 });

  registerLevel({
    ...W5, id: 'w5_2', index: 2, name: 'Ponte de Fios', subtitle: 'Mundo 5-2',
    music: 'w5_level', timeOfDay: 'day', parTime: 320, darkness: 0,
    map: m.build(), props: m.props, objects: m.objects, ...hooks(m),
  });
}
