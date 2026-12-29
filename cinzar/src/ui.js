// Símbolos dos botões: uma figura chapada por botão, sem brilho nem sombra (viewBox 100).
const K = '#15121c', W = '#fff3da';
const art = (inner, fill = W, extra = '') => `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${K}" stroke="${K}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round">${inner}</g><g fill="${fill}">${inner}</g>${extra}</svg>`;
const p = d => `<path d="${d}"/>`, cut = (d, w = 5) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const ICON = {
  punch: art(`<g transform="rotate(-12 50 50)">${p('M12 28q0-9 9-9 4 0 7 2 2-9 11-9 6 0 9 4 3-5 9-5 8 0 10 8 3-2 7-2 11 0 11 11V58Q85 72 74 79V94H32V79Q12 70 12 50Z')}</g>`, W, `<g transform="rotate(-12 50 50)">${cut('M30 22V44M49 18V44M68 20V44M14 46H58q10 0 10 9t-10 9H42')}</g>`),
  kick: art(`<g transform="rotate(-14 50 50)">${p('M22 8H56V44Q60 53 74 56 94 60 94 78V90H22Z')}</g>`, W, `<g transform="rotate(-14 50 50)">${cut('M22 76H93')}</g>`),
  guard: art(p('M50 6q18 13 38 13 2 53-38 76Q10 72 12 19q20 0 38-13Z')),
  jump: art(p('M50 8L90 50H66V92H34V50H10Z')),
  dash: art(p('M10 14L46 50 10 86V60L18 50 10 40Z') + p('M50 14L92 50 50 86V60L58 50 50 40Z')),
  faisca: art(p('M62 2L18 56H44L34 98 84 40H56Z'), '#ffe23a'),
  guara: art('<ellipse cx="15" cy="46" rx="10" ry="14"/><ellipse cx="37" cy="22" rx="11" ry="15"/><ellipse cx="63" cy="22" rx="11" ry="15"/><ellipse cx="85" cy="46" rx="10" ry="14"/>' + p('M50 46Q66 46 76 66 86 88 68 92 59 94 50 89 41 94 32 92 14 88 24 66 34 46 50 46Z')),
  monolito: art(p('M50 8L98 88H2Z'), '#8fa0dc', `<path d="M50 8L68 38 58 34 50 44 42 34 32 38Z" fill="#fff"/>`),
  barbatana: art(p('M12 70Q26 16 84 8 66 36 82 70Z'), W, `<path d="M2 86q12-12 24 0t24 0 24 0 24 0" fill="none" stroke="${K}" stroke-width="18" stroke-linecap="round"/><path d="M2 86q12-12 24 0t24 0 24 0 24 0" fill="none" stroke="#4fd0ff" stroke-width="8" stroke-linecap="round"/>`),
  eclipse: art(p('M62 6A45 45 0 1094 68 38 38 0 0162 6Z'), '#ffe23a'),
  zarkun: art(p('M52 2q4 20 19 33t15 32q-3 29-36 29T14 67q0-16 13-28 1 11 9 13Q29 24 52 2Z'), '#ff8a2a'),
};
export const HELP = [['Andar', 'Alavanca da tela', 'Analógico ou setas'], ['Combo', 'Punho: toque ou segure', 'X'], ['Chute', 'Entra sozinho no combo', 'Y'], ['Voadora', 'Deslize o punho para cima', 'A e depois Y'], ['Poder', 'Toque no símbolo do herói', 'B'], ['Especial', 'O símbolo com o anel cheio', 'B ou RT'], ['Defesa', 'Escudo: segure', 'LB ou LT'], ['Esquiva', 'Escudo: toque rápido', 'RB'], ['Pausa', 'Botão no topo', 'Start']];
