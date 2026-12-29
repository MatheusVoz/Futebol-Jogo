// Modo Desafio: lutas curtas com uma regra diferente cada uma.
// foe: rival (posição no elenco, ou 'eu' para a variante do próprio lutador); goal: objetivo que não é nocaute, com q repetições
export const DESAFIOS = [
  { n: 'Aquecimento', d: 'Vença a luta em um round.', foe: 0, lv: 1 },
  { n: 'Contra o relógio', d: 'Nocauteie a rival em 30 segundos.', foe: 1, lv: 1, time: 30 },
  { n: 'Mãos limpas', d: 'Vença sem Poder e sem Especial.', foe: 4, lv: 1, ban: 1 },
  { n: 'Sem respirar', d: 'Acerte 8 golpes seguidos.', foe: 2, lv: 0, goal: 'combo', q: 8 },
  { n: 'Mestre da meia-lua', d: 'Só golpes de comando tiram vida.', foe: 3, lv: 1, only: 1 },
  { n: 'Reflexo', d: 'Faça 3 esquivas perfeitas: esquive na hora do golpe.', foe: 1, lv: 2, goal: 'dodge', q: 3 },
  { n: 'Muralha', d: 'Faça 3 defesas perfeitas: defenda na hora do golpe.', foe: 4, lv: 2, goal: 'parry', q: 3 },
  { n: 'Por um fio', d: 'Comece com um quarto da vida e vença.', foe: 0, lv: 1, hp: 250 },
  { n: 'Sobrevivente', d: 'Fique de pé por 45 segundos no Brutal.', foe: 4, lv: 3, goal: 'time', time: 45 },
  { n: 'Espelho', d: 'Vença a sua própria variante.', foe: 'eu', lv: 2 },
  { n: 'Energia sem fim', d: 'O rival está sempre com a energia cheia.', foe: 2, lv: 2, full: 1 },
  { n: 'Dono do que sobrou', d: 'Derrube o Barão com o dobro de vida.', foe: 5, lv: 2, tough: 0.5 },
];
