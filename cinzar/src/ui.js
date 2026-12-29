// Símbolos dos botões: uma figura chapada por botão, sem brilho nem sombra (viewBox 100).
const K = '#15121c', W = '#fff3da';
const art = (inner, fill = W, extra = '') => `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${K}" stroke="${K}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round">${inner}</g><g fill="${fill}">${inner}</g>${extra}</svg>`;
const p = d => `<path d="${d}"/>`, cut = (d, w = 5) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// poderes: cena do ataque em camadas [forma, cor]; a classe liga a animação de cada um
const scene = (id, layers, extra = '') => `<svg class="pw a-${id}" viewBox="0 0 100 100" aria-hidden="true">${layers.map(([d, c]) => `<g fill="${K}" stroke="${K}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">${d}</g><g fill="${c}">${d}</g>`).join('')}${extra}</svg>`;
const bolt = t => `<path transform="${t}" d="M14-50L-28 6H-4L-14 50 32-12H8Z"/>`;
export const ICON = {
  punch: art(`<g transform="rotate(-12 50 50)">${p('M12 28q0-9 9-9 4 0 7 2 2-9 11-9 6 0 9 4 3-5 9-5 8 0 10 8 3-2 7-2 11 0 11 11V58Q85 72 74 79V94H32V79Q12 70 12 50Z')}</g>`, W, `<g transform="rotate(-12 50 50)">${cut('M30 22V44M49 18V44M68 20V44M14 46H58q10 0 10 9t-10 9H42')}</g>`),
  kick: art(`<g transform="rotate(-14 50 50)">${p('M22 8H56V44Q60 53 74 56 94 60 94 78V90H22Z')}</g>`, W, `<g transform="rotate(-14 50 50)">${cut('M22 76H93')}</g>`),
  guard: art(p('M50 6q18 13 38 13 2 53-38 76Q10 72 12 19q20 0 38-13Z')),
  jump: art(p('M50 8L90 50H66V92H34V50H10Z')),
  dash: art(p('M10 14L46 50 10 86V60L18 50 10 40Z') + p('M50 14L92 50 50 86V60L58 50 50 40Z')),
  // três raios caindo juntos
  zeca: scene('zeca', [[bolt('translate(15 44) rotate(16) scale(.56)') + bolt('translate(87 44) rotate(-4) scale(.56)'), W], [bolt('translate(49 52) rotate(6) scale(1.02)'), '#ffe23a']]),
  // patada com o rastro das garras
  maia: scene('maia', [[p('M-6 72Q14 66 30 40 28 72-6 72Z') + p('M2 96Q30 86 44 56 44 90 2 96Z') + p('M34 104Q56 92 62 68 68 94 34 104Z'), W], ['<g transform="translate(60 40) rotate(38) scale(.82) translate(-50 -50)"><path d="M8 34L10 14 24 32ZM30 10L36-12 46 8ZM54 8L64-12 70 10ZM76 32L90 14 92 34Z"/></g>', '#fff'], ['<g transform="translate(60 40) rotate(38) scale(.82) translate(-50 -50)"><ellipse cx="15" cy="46" rx="11" ry="15"/><ellipse cx="37" cy="22" rx="12" ry="16"/><ellipse cx="63" cy="22" rx="12" ry="16"/><ellipse cx="85" cy="46" rx="11" ry="15"/><path d="M50 46Q66 46 76 66 86 88 68 92 59 94 50 89 41 94 32 92 14 88 24 66 34 46 50 46Z"/></g>', '#ff8a2a']]),
  // punho de pedra quebrando o chão
  tobias: scene('tobias', [[p('M-4 76L24 74 34 84 50 76 66 84 76 74 104 76Q92 96 72 104 50 110 28 104 8 96-4 76Z'), '#b5622a'], [p('M2 62L-4 48 10 46 14 58Z') + p('M98 62L104 48 90 46 86 58Z') + p('M10 34L16 22 26 32Z') + p('M90 34L84 22 74 32Z'), W], ['<g transform="translate(50 36) rotate(180) scale(.8) translate(-50 -52)"><path d="M12 28q0-9 9-9 4 0 7 2 2-9 11-9 6 0 9 4 3-5 9-5 8 0 10 8 3-2 7-2 11 0 11 11V58Q85 72 74 79V104H32V79Q12 70 12 50Z"/></g>', '#a9b6e6']], `<g transform="translate(50 36) rotate(180) scale(.8) translate(-50 -52)">${cut('M30 22V44M49 18V44M68 20V44M14 46H58q10 0 10 9t-10 9H42')}</g>${cut('M50 80L44 90 52 100M28 82L22 96M72 82L78 96', 4)}`),
  // marina rasgando a água
  marina: scene('marina', [[p('M2 82Q0 34 38 14 72-2 92 24 102 40 94 54 86 40 72 42 56 46 60 62 66 78 96 78 88 94 66 102 32 110 2 82Z'), '#38b6ff']], `${p('M38 14Q72-2 92 24 102 40 94 54 88 44 80 46 76 34 66 38 58 26 48 34 40 24 28 34 30 20 38 14Z').replace('/>', ` fill="#fff" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`)}<path d="M18 80Q18 60 28 48M38 88Q34 70 42 56" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`),
  // lua e estrela
  dante: scene('dante', [[p('M44 6A46 46 0 1094 66 40 40 0 0144 6Z'), '#ffe23a'], [p('M78 6L83 21 98 26 83 31 78 46 73 31 58 26 73 21Z'), '#fff']]),
  // bola de magma voando
  barao: scene('barao', [[p('M12 46Q38 32 52 2 56 16 62 24 80 14 102-4 92 18 80 36 90 40 102 38 82 56 60 86 44 104 22 94 -4 78 12 46Z'), '#ff6a1f']], '<circle cx="36" cy="66" r="18" fill="#ffe23a"/>'),
};
// desenho dos comandos: a alavanca faz a curva e termina no punho
const ar = d => `<svg class="cmi" viewBox="0 0 150 60" aria-hidden="true"><g fill="none" stroke="#ffd23e" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">${d}</g><path d="M104 14h32q8 0 8 8v18q0 12-12 12h-24q-12 0-12-12V26q0-12 8-12Z" fill="#ff4b35"/><path d="M106 16v14M118 16v14M130 16v14" stroke="#7a1410" stroke-width="3.5"/></svg>`;
export const CMDI = [ar('<path d="M14 10Q16 44 58 44M46 32L60 44 47 56"/>'), ar('<path d="M66 10Q64 44 22 44M34 32L20 44 33 56"/>'), ar('<path d="M24 10V48M12 36L24 49 36 36M62 50V12M50 24L62 11 74 24"/>')];
export const HELP = [['Andar', 'Alavanca da tela', 'Analógico ou setas'], ['Combo', 'Punho: toque ou segure', 'X'], ['Chute', 'Entra sozinho no combo', 'Y'], ['Magia', 'Meia-lua para o rival + punho', 'Meia-lua + X'], ['Avanço', 'Meia-lua para trás + punho', 'Meia-lua + X'], ['Antiaéreo', 'Baixo, cima + punho', 'Baixo, cima + X'], ['Voadora', 'Deslize o punho para cima', 'A e depois Y'], ['Poder', 'Toque no símbolo do herói', 'B'], ['Especial', 'O símbolo com o anel cheio', 'B ou RT'], ['Defesa', 'Escudo: segure', 'LB ou LT'], ['Esquiva', 'Escudo: toque rápido', 'RB'], ['Pausa', 'Botão no topo', 'Start']];
