// Telas de pausa e de fim de luta, desenhadas como página de quadrinhos.
import { CMDI } from './ui.js';
const K = '#12151c', st = `stroke="${K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke"`;
const svg = (d, v = 100) => `<svg class="ti" viewBox="0 0 ${v} ${v}" aria-hidden="true">${d}</svg>`, P = (d, c) => `<path d="${d}" fill="${c}" ${st}/>`;
const IC = {
  go: svg(P('M24 12L86 50 24 88Z', '#ff4b35') + '<path d="M33 28L54 41 33 44Z" fill="#fff" opacity=".6"/>'),
  re: svg(`<path d="M76 32A34 34 0 1084 56" fill="none" stroke="${K}" stroke-width="26" stroke-linecap="round"/><path d="M76 32A34 34 0 1084 56" fill="none" stroke="#46a8ff" stroke-width="13" stroke-linecap="round"/>` + P('M58 34L90 40 88 8Z', '#46a8ff')),
  opt: svg(P('M43 6H57L60 19 70 23 81 16 91 26 84 37 88 46 96 50 94 62 83 64 78 73 84 84 73 92 62 86 54 89 50 96 38 94 36 84 27 79 15 84 8 73 14 62 11 53 5 50 6 38 17 36 22 27 16 16 27 8 38 14Z', '#b8bfd2') + `<circle cx="50" cy="50" r="15" fill="${K}"/><path d="M30 27Q38 21 46 21" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>`),
  sel: svg(P('M66 44a16 16 0 10-.1 0ZM42 92Q42 56 66 56 92 56 92 92Z', '#8b5cf0') + P('M34 40a17 17 0 10-.1 0ZM6 92Q6 52 34 52 60 52 60 92Z', '#ffd23e')),
  menu: svg(P('M50 8L94 48H82V90H60V64H40V90H18V48H6Z', '#5fd07a') + '<path d="M50 20L30 38" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>'),
  dummy: svg(P('M42 60H58V94H42Z', '#8a5a34') + P('M12 40H88V54H12Z', '#b5793f') + P('M50 6A24 24 0 0150 54 24 24 0 0150 6Z', '#e8b06a') + `<path d="M38 24L48 34M48 24L38 34M54 24L64 34M64 24L54 34" stroke="${K}" stroke-width="5" stroke-linecap="round"/>`),
  dif: svg(P('M52 4Q60 24 74 36 90 54 82 74 74 94 50 95 24 94 17 72 12 52 28 38 32 50 40 52 34 26 52 4Z', '#ff6a2c') + '<path d="M51 48Q66 62 64 76 60 88 50 88 38 87 36 75 36 66 45 62 50 58 51 48Z" fill="#ffe04a"/>'),
  next: svg(P('M8 14L50 50 8 86Z', '#ff4b35') + P('M50 14L92 50 50 86Z', '#ff4b35')),
  lista: svg(P('M20 10H80V92H20Z', '#fff3da') + `<path d="M46 32H68M46 52H68M46 72H68" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M29 31l5 5 7-9M29 51l5 5 7-9M29 71l5 5 7-9" stroke="#2fae58" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  // números da luta
  tempo: svg(P('M40 2H60V14H40Z', '#ff4b35') + `<circle cx="50" cy="56" r="37" fill="#fff3da" ${st}/><path d="M50 34V57L64 66" stroke="${K}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  combo: svg(P('M56 4L18 56H42L34 96 82 38H54Z', '#ffd23e')),
  dano: svg(P('M50 4L60 28 84 16 74 41 98 50 74 60 84 84 60 73 50 97 40 73 16 84 26 60 2 50 26 41 16 16 40 28Z', '#ff6a2c') + '<circle cx="50" cy="50" r="13" fill="#ffe04a"/>'),
  vida: svg(P('M50 92Q4 58 8 32 13 10 33 11 45 12 50 25 55 12 67 11 87 10 92 32 96 58 50 92Z', '#ff4b5f') + '<path d="M22 34Q23 23 32 22" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>'),
  perf: svg(P('M50 6Q68 18 88 18 90 70 50 95 10 70 12 18 32 18 50 6Z', '#46a8ff') + '<path d="M32 50L45 63 69 36" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
};
const tile = ([p, n, i], k) => `<button class="tl" data-p="${p}" style="--i:${k}">${IC[i || p]}<b>${n}</b></button>`;
const barra = (d, hp, wins, need, cara, lado) => `<div class="pf ${lado}" style="--c:${d.css}"><span class="ph" style="background-image:${cara}"></span><div><b>${d.name}</b><i class="ps">${Array.from({ length: need }, (_, k) => `<s class="${k < wins ? 'f' : ''}"></s>`).join('')}</i><i class="pb"><u style="transform:scaleX(${Math.max(0, hp)})"></u></i></div></div>`;
const raios = '<svg class="boom" viewBox="0 0 400 400" aria-hidden="true"><path d="M200 6L226 92 282 22 278 112 362 66 312 142 396 146 322 194 392 242 306 238 350 322 266 280 262 372 212 300 164 392 152 298 68 344 104 262 8 266 82 210 4 158 96 154 46 74 128 116 126 24 178 96Z"/></svg>';

export const pausaHTML = o => `<div class="pbg" style="--c:${o.a.css}"></div><img class="pim" src="${o.corpo}" alt=""><div class="pt"><h2>Pausa</h2><p>${o.modo}</p></div>
<div class="pr"><div class="pv">${barra(o.a, o.hp[0], o.wins[0], o.need, o.cara[0], 'l')}<em>VS</em>${barra(o.b, o.hp[1], o.wins[1], o.need, o.cara[1], 'r')}</div>
<button class="tl hot" data-p="go">${IC.go}<b>Continuar</b><small>Voltar para a luta</small></button><div class="tg">${o.botoes.map(tile).join('')}</div>
<div class="pg"><h3>Golpes de ${o.a.name}</h3>${o.golpes.map(([n], i) => `<span>${CMDI[i]}<b>${n}</b></span>`).join('')}</div></div>`;

export const fimHTML = o => `<div class="fbg" style="--c:${o.a.css}"></div>${raios}<img class="fim" src="${o.arte}" alt=""><div class="fr">
<div class="ft"><h2>${o.titulo}</h2></div><p class="fs">${o.texto}</p>
<div class="fp"><div class="fn"><small>Nota</small><b>${o.nota}</b></div><div class="fq">${o.numeros.map(([i, n, v], k) => `<div style="--i:${k}">${IC[i]}<b>${v}</b><small>${n}</small></div>`).join('')}</div></div>
${o.trilha || ''}<div class="fa"><button class="tl hot" data-p="${o.main[0]}">${IC[o.main[2]]}<b>${o.main[1]}</b></button><div class="tg">${o.botoes.map(tile).join('')}</div></div></div>`;
export const trilhaDesafios = (n, atual, feito) => `<div class="tr">${Array.from({ length: n }, (_, i) => `<i class="${feito(i) ? 'f' : ''}${i === atual ? ' at' : ''}">${i + 1}</i>`).join('')}</div>`;
export const trilhaArcade = (l, atual, won, cara) => `<div class="tr ar">${l.map((d, i) => `<i class="${i < atual || (i === atual && won) ? 'f' : ''}${i === atual ? ' at' : ''}" style="--c:${d.css};background-image:${cara(d)}"></i>`).join('')}</div>`;
export const nota = (won, s) => { const p = (won ? 48 : 8) + s.vida * 26 + Math.min(12, s.combo) * 1.6 + Math.min(4, s.perf) * 3 + (won && s.tempo < 40 ? 8 : 0); return p >= 84 ? 'S' : p >= 70 ? 'A' : p >= 54 ? 'B' : p >= 26 ? 'C' : 'D'; };
