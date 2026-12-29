// Símbolos desenhados à mão para os botões (viewBox 64) e textos de ajuda.
const S = 'stroke="#12151c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', svg = b => `<svg viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`, W = '#fff6e4';
export const ICON = {
  punch: svg(`<g ${S} fill="${W}"><path d="M14 30q-1-13 6-14 5-1 6 4 1-7 7-7t7 7q1-5 6-4t6 7l1 15q0 14-12 17l-1 5H25l-1-6Q14 48 14 30Z"/><path d="M26 20v11M40 20v11M52 24v8" fill="none"/><path d="M12 32q-3 9 6 10l17 1q6 0 6-5t-6-5l-14-1" /></g>`),
  kick: svg(`<g ${S} fill="${W}"><path d="M20 6l17 3-1 24q9 6 19 7 6 2 5 11H19q-3-9 0-17Z"/><path d="M18 51h43v6H20q-4-2-2-6Z" fill="#ff7a2e"/><path d="M36 20l-7-1M36 27l-8-1" fill="none"/><path d="M6 20h7M3 31h9M6 42h7" fill="none" stroke="${W}" stroke-width="4"/></g>`),
  guard: svg(`<g ${S}><path d="M32 5q11 8 23 8 1 32-23 46Q8 45 9 13q12 0 23-8Z" fill="${W}"/><path d="M32 14q7 5 15 6-1 21-15 30Z" fill="#7fb6e8"/><path d="M32 14v36" fill="none"/></g>`),
  jump: svg(`<g ${S} fill="${W}"><path d="M32 6l21 22H41v13H23V28H11Z"/><path d="M14 50q18-9 36 0M20 58q12-6 24 0" fill="none" stroke="${W}" stroke-width="4.5"/></g>`),
  dash: svg(`<g ${S} fill="${W}"><path d="M28 10l26 22-26 22 7-22Z"/><path d="M10 12l19 20-19 20 6-20Z" fill="#ffd23e"/></g>`),
  vidra: svg(`<g ${S} fill="#ffb02e"><path d="M36 4l9 25-9 31-9-31Z"/><path d="M14 16l11 17-1 20-10-17Z" fill="${W}"/><path d="M53 18l3 19-10 17-2-18Z" fill="${W}"/><path d="M36 4v56" fill="none"/></g>`),
  guara: svg(`<g ${S} fill="#ff8a3a"><path d="M18 5q3 24-6 47-6-26 6-47ZM34 4q4 28-5 56-9-28 5-56ZM51 7q3 24-6 47-6-26 6-47Z"/></g>`),
  badalo: svg(`<g ${S} fill="#f5b942"><path d="M27 8a5 5 0 0110 0q10 3 11 19 1 11 7 17H9q6-6 7-17Q17 11 27 8Z"/><circle cx="32" cy="50" r="5"/><path d="M17 33h30" fill="none"/><path d="M7 12Q1 22 4 32M57 12q6 10 3 20" fill="none" stroke="${W}" stroke-width="4"/></g>`),
  arraia: svg(`<g ${S} fill="#4fdcf5"><path d="M4 54Q6 14 36 10q20 0 22 16-9-9-17-4-9 6-4 16t23 12v8H4Z"/><path d="M36 10q20 0 22 16-9-9-17-4" fill="${W}"/></g>`),
  veu: svg(`<g ${S}><circle cx="32" cy="32" r="16" fill="#251a3e"/><path d="M4 40Q14 54 38 43T60 21q-4-9-18-4 8 0 8 5-2 8-18 14T8 38Z" fill="#c78bff"/><circle cx="14" cy="14" r="5" fill="${W}"/><circle cx="51" cy="51" r="4" fill="${W}"/></g>`),
  zarkun: svg(`<g ${S}><path d="M34 3q3 12 12 20t9 19q-2 18-23 19Q11 60 9 42q0-10 8-17 1 7 6 8Q21 16 34 3Z" fill="#ff5a28"/><path d="M33 30q9 9 9 18t-10 9-10-9q0-6 5-9 1 4 4 4 0-7 2-13Z" fill="#ffd23e"/></g>`),
};
export const HELP = [['Andar', 'Alavanca da tela', 'Analógico ou setas'], ['Combo', 'Toque ou segure Golpe', 'X'], ['Chute', 'Entra sozinho no combo', 'Y'], ['Voadora', 'Deslize Golpe para cima', 'A e depois Y'], ['Poder', 'Toque em Poder', 'B'], ['Especial', 'Poder com o anel cheio', 'B ou RT'], ['Defesa', 'Segure Defesa', 'LB ou LT'], ['Esquiva', 'Toque rápido em Defesa', 'RB'], ['Pausa', 'Botão no topo', 'Start']];
