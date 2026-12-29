// Símbolos dos botões: chapados, grossos e inclinados, desenhados para ocupar o círculo inteiro (viewBox 100).
const svg = b => `<svg viewBox="0 0 100 100" aria-hidden="true">${b}</svg>`, K = '#15121c';
// silhueta com contorno grosso por fora, cor chapada e uma sombra
const ink = (inner, w = 9) => `<g stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;
const two = (paths, w) => ink(paths.map(([d, c]) => `<path d="${d}" fill="${c || K}"/>`).join(''), w) + paths.map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join('');
// explosão de quadrinho: n pontas entre os raios a e b
const star = (n, a, b, t = 0) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const q = i / n * Math.PI + t, r = i % 2 ? b : a * (i % 4 ? 0.93 : 1.03); return `${(50 + Math.sin(q) * r).toFixed(1)} ${(50 - Math.cos(q) * r).toFixed(1)}`; }).join('L') + 'Z';
const rays = (n, r) => Array.from({ length: n }, (_, i) => { const p = k => { const q = (i + k) / n * Math.PI * 2; return `${(50 + Math.sin(q) * r).toFixed(1)} ${(50 - Math.cos(q) * r).toFixed(1)}`; }; return `M50 50L${p(-0.24)}L${p(0.24)}Z`; }).join('');
// botão de ataque inteiro: explosão, disco com raios e o desenho saltando para fora
const attack = (id, hi, lo, art) => svg(`<defs><radialGradient id="${id}d"><stop offset=".25" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></radialGradient><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0cd"/><stop offset=".55" stop-color="#ffd49a"/><stop offset="1" stop-color="#e79a5c"/></linearGradient></defs>
<path d="${star(13, 57, 45)}" transform="translate(0 3)" fill="${K}" stroke="${K}" stroke-width="7" stroke-linejoin="round" opacity=".55"/><path d="${star(13, 57, 45)}" fill="#ffd52e" stroke="${K}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/><path d="${star(13, 50, 43, 0.12)}" fill="#ff9a1c"/>
<circle cx="50" cy="50" r="41" fill="url(#${id}d)" stroke="${K}" stroke-width="3.4"/><path d="${rays(12, 39)}" fill="#fff" opacity=".17"/>${art}`);
const line = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// punho de frente, com faixa de luta no pulso
const fist = id => { const F = [[13, 24, 19], [31.5, 16, 20], [51, 17, 19.5], [70, 25, 18]], sk = `url(#${id}s)`, hand = 'M12 50Q10 70 26 79V84H74V79Q90 70 88 48Z', wrap = 'M27 80H73L77 101H23Z', thumb = 'M15 60Q13 50 25 50H56Q69 50 69 60T56 71H41Q36 80 25 76 16 72 15 60Z';
  const fing = ([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="40" rx="8"/>`;
  return `<g transform="rotate(-13 50 50) translate(9.5 5) scale(.81)"><g fill="${K}" stroke="${K}" stroke-width="10" stroke-linejoin="round"><path d="${hand}"/><path d="${wrap}"/>${F.map(fing).join('')}</g>
<path d="${wrap}" fill="#f7f4ff"/><path d="M26 85l49 5-1 5-49-4Z" fill="#e23b2a"/><path d="M66 80h7l4 21H66Z" fill="#8f87b5" opacity=".5"/><path d="${hand}" fill="#e79a5c"/>
<g fill="${sk}" stroke="${K}" stroke-width="3">${F.map(fing).join('')}</g>${F.map(([x, y, w]) => `<path d="M${x + 4} ${y + 8}q0-4 4-4.500h${w - 11}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`).join('')}
<path d="${thumb}" fill="${sk}" stroke="${K}" stroke-width="3.4" stroke-linejoin="round"/><path d="M23 56h26" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M55 54.500q9 0 9 6t-9 6q-4-6 0-12Z" fill="#fff3dc" stroke="${K}" stroke-width="1.800"/></g>`; };
// bota de lado, bico para a direita, chutando para cima
const boot = () => { const top = 'M24 8H56V44Q58 52 72 55 93 59 93 76V80H20Q26 58 24 8Z', sole = 'M19 79H94V90H58L54 84 50 92H19Z';
  return `${line('M2 30h13M-2 46h17M2 62h13', 5)}<g transform="rotate(-16 50 50) translate(1 0) scale(.98)"><g fill="${K}" stroke="${K}" stroke-width="9" stroke-linejoin="round"><path d="${top}"/><path d="${sole}"/></g><path d="${top}" fill="#b5622a"/><path d="M24 8H37Q37 58 32 80H20Q26 58 24 8Z" fill="#7d3d17"/><path d="M70 55q23 3 23 21v4H66q-2-16 4-25Z" fill="#e8913f"/><path d="${sole}" fill="#fff3da" stroke="${K}" stroke-width="2.500"/><path d="M21 5H59V19H21Z" fill="#fff3da" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>${['M42 30l15-2', 'M42 40l15-2', 'M45 50l14-4'].map(d => `<path d="${d}" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/>`).join('')}</g>`; };
export const ICON = {
  punch: attack('pp', '#ff6a3c', '#b3161c', fist('pp')),
  kick: attack('kk', '#ffb03a', '#c2440c', boot()),
  guard: svg(two([['M50 6q18 13 38 13 2 53-38 76Q10 72 12 19q20 0 38-13Z', '#fff3da'], ['M50 20q12 8 26 10-1 34-26 50Z', '#8cc4f5']], 9)),
  jump: svg(two([['M50 6l36 38H66v22H34V44H14Z', '#fff3da'], ['M22 76h56v14H22Z', '#8cc4f5']], 9)),
  dash: svg(two([['M46 12l46 38-46 38 11-38Z', '#fff3da'], ['M12 20l32 30-32 30 9-30Z', '#ffd23e']], 9)),
  faisca: svg(`<g transform="rotate(8 50 50)">${two([['M62 -2L16 56h27L30 102 86 38H56Z', '#ffe23a'], ['M62 -2L16 56h11L50 16Z', '#fff9cf']], 9)}</g>`),
  guara: svg((() => { const T = [[13, 47, -24], [36, 28, -8], [64, 28, 8], [87, 47, 24]], claw = ([x, y, r]) => `<path d="M-7-10Q-3-26 1-31 6-24 7-10Z" transform="translate(${x} ${y}) rotate(${r})"/>`, toe = ([x, y, r]) => `<ellipse rx="11" ry="15" transform="translate(${x} ${y}) rotate(${r})"/>`, pad = '<path d="M50 48Q66 48 76 68 86 88 70 93 60 95 50 90 40 95 30 93 14 88 24 68 34 48 50 48Z"/>'; return `<g fill="${K}" stroke="${K}" stroke-width="9" stroke-linejoin="round">${T.map(claw).join('')}${T.map(toe).join('')}${pad}</g><g fill="#fff">${T.map(claw).join('')}</g><g fill="#ff8a2a">${T.map(toe).join('')}${pad}</g>`; })()),
  monolito: svg(two([['M62 92L80 40 106 92Z', '#6f78a8'], ['M-8 92L40 4 90 92Z', '#8c96c9'], ['M40 4L90 92H54L48 52Z', '#5f6899'], ['M40 4L60 39 50 34 43 46 34 35 22 37Z', '#ffffff'], ['M80 40L90 60 82 56 74 62 72 62Z', '#ffffff']], 8)),
  barbatana: svg(two([['M16 74Q30 14 82 4 66 34 80 74Z', '#7f9cc0'], ['M56 74Q50 34 82 4 66 34 80 74Z', '#54719a'], ['M-6 66Q6 54 18 66T42 66 66 66 90 66 106 62V96H-6Z', '#37c3ff']], 9) + '<path d="M4 82q10-9 20 0t20 0 20 0 20 0 14-3" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'),
  eclipse: svg(two([['M50 6a44 44 0 100 88 44 44 0 000-88Z', '#ffd23e'], ['M58 14a34 34 0 100 68 34 34 0 000-68Z', '#1a1030']], 8) + '<path d="M36 40l18 9-4 9-15-5ZM82 40l-18 9 4 9 14-5Z" fill="#f0d8ff"/>'),
  zarkun: svg(two([['M54 0q4 20 20 34t16 32q-3 32-40 32T10 66q0-16 14-28 0 12 9 14Q28 22 54 0Z', '#ff5a28'], ['M52 46q16 16 16 30T50 92 32 76q0-12 9-17 2 8 8 8-1-12 3-21Z', '#ffe04a']], 9)),
};
export const HELP = [['Andar', 'Alavanca da tela', 'Analógico ou setas'], ['Combo', 'Punho: toque ou segure', 'X'], ['Chute', 'Entra sozinho no combo', 'Y'], ['Voadora', 'Deslize o punho para cima', 'A e depois Y'], ['Poder', 'Toque no símbolo do herói', 'B'], ['Especial', 'O símbolo com o anel cheio', 'B ou RT'], ['Defesa', 'Escudo: segure', 'LB ou LT'], ['Esquiva', 'Escudo: toque rápido', 'RB'], ['Pausa', 'Botão no topo', 'Start']];
