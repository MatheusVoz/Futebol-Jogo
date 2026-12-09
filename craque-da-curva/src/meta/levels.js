// Modo Carreira: 100 fases em 10 mundos, com jogadas (meio, pontas, lateral, escanteio), faltas, pênaltis e alvos.
export const WORLDS = [
  { id: 1, name: 'Várzea', desc: 'Os primeiros chutes. Goleiro iniciante.', color: '#22c55e', keeper: [0.12, 0.3], wall: [1, 3], jump: 0.1 },
  { id: 2, name: 'Bairro', desc: 'Barreira de três e goleiro mais esperto.', color: '#06b6d4', keeper: [0.25, 0.4], wall: [2, 3], jump: 0.2 },
  { id: 3, name: 'Estadual', desc: 'Barreiras maiores e goleiros atentos.', color: '#3b82f6', keeper: [0.35, 0.5], wall: [3, 4], jump: 0.3 },
  { id: 4, name: 'Regional', desc: 'A barreira começa a pular.', color: '#8b5cf6', keeper: [0.42, 0.56], wall: [3, 5], jump: 0.4 },
  { id: 5, name: 'Nacional', desc: 'Barreira que pula e se mexe. Precisa de curva.', color: '#d946ef', keeper: [0.5, 0.64], wall: [4, 5], jump: 0.5 },
  { id: 6, name: 'Elite', desc: 'Goleiros rápidos. Mire nos cantos.', color: '#ec4899', keeper: [0.56, 0.7], wall: [4, 6], jump: 0.55 },
  { id: 7, name: 'Continental', desc: 'Zagueiros mais duros nas jogadas.', color: '#f43f5e', keeper: [0.62, 0.76], wall: [5, 6], jump: 0.6 },
  { id: 8, name: 'Mundial', desc: 'Tudo mais difícil. Use a curva toda.', color: '#f97316', keeper: [0.68, 0.82], wall: [5, 6], jump: 0.65 },
  { id: 9, name: 'Estrelas', desc: 'Só os craques passam daqui.', color: '#eab308', keeper: [0.74, 0.88], wall: [5, 6], jump: 0.7 },
  { id: 10, name: 'Lendas', desc: 'Só chutes impossíveis entram aqui.', color: '#facc15', keeper: [0.8, 0.94], wall: [6, 6], jump: 0.75 },
];

function rng(seed) { let s = seed * 2654435761 >>> 0 || 7; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000000) / 1000000; }; }

function freekickSpot(r, minD, maxD, maxAng) {
  const d = minD + r() * (maxD - minD);
  const ang = (r() * 2 - 1) * maxAng;
  let x = Math.sin(ang) * d, z = Math.cos(ang) * d;
  if (z < 17.5 && Math.abs(x) < 21) z = 17.5 + r() * 2;   // fora da grande área
  return { x: +x.toFixed(2), z: +z.toFixed(2) };
}


// Jogadas: começam pelo meio, pelas pontas, com cobrança de lateral ou de escanteio.
// r: gerador aleatório (0..1). Retorna a especificação de uma tentativa do tipo 'jogada'.
export function makeJogada(start, r, { nDef = 2, defSkill = 0.5, keeper = 0.5, side } = {}) {
  const s = side ?? (r() < 0.5 ? -1 : 1);
  const R = (a, b) => a + (b - a) * r();
  const f = (v) => +v.toFixed(1);
  const d = [];
  let x, z, from = null, time = 16, note = '';
  if (start === 'ponta') {
    x = s * R(19, 25); z = R(18, 28);
    d.push([f(x - s * R(2, 4)), f(z - R(4, 6))]);
    for (let q = 1; q < nDef; q++) d.push([f(R(-7, 7)), f(R(8, 15))]);
    note = 'Pela ponta: tabele com quem está na área.';
  } else if (start === 'lateral') {
    const tz = R(16, 32);
    from = [s * 33.8, tz]; x = s * 29.5; z = tz - 1.5;
    for (let q = 0; q < nDef; q++) d.push([f(x - s * R(4, 10)), f(z - R(5, 10))]);
    note = 'Cobrança de lateral: domine e parta para o gol.';
  } else if (start === 'escanteio') {
    from = [s * 33.4, 0.6]; x = R(-3.5, 3.5); z = R(7.5, 11.5);
    for (let q = 0; q < nDef; q++) { const a = r() * Math.PI * 2; d.push([f(x + Math.cos(a) * R(1.6, 2.6)), f(Math.max(3, z + Math.sin(a) * R(1.6, 2.6)))]); }
    time = 0; note = 'Escanteio: chute de primeira quando a bola chegar!';
  } else {
    start = 'meio'; x = R(-8, 8); z = R(29, 35);
    for (let q = 0; q < nDef; q++) d.push([f(x * 0.6 + R(-7, 7)), f(R(15, 25))]);
    note = 'Pelo meio: drible, tabele e finalize.';
  }
  return { kind: 'jogada', start, side: s, x: f(x), z: f(z), from, defenders: d, defSkill, keeper, time, note };
}
export const START_NAMES = { meio: 'Pelo Meio', ponta: 'Pela Ponta', lateral: 'Lateral', escanteio: 'Escanteio' };

const TITLES = ['Pelo Meio', 'Falta com Alvo', 'Escanteio', 'Pela Ponta', 'De Longe', 'Marca da Cal', 'Cobrança de Lateral', 'Chute Impossível', 'Mistura Fina', 'Desafio Final'];

export function buildLevels() {
  const out = [];
  WORLDS.forEach((W, wi) => {
    for (let j = 0; j < 10; j++) {
      const id = wi * 10 + j + 1;
      const r = rng(id * 31 + 7);
      const k = (lo, hi) => +(lo + (hi - lo) * (j / 9)).toFixed(2);
      const keeper = k(W.keeper[0], W.keeper[1]);
      const wall = Math.round(W.wall[0] + (W.wall[1] - W.wall[0]) * (j / 9));
      const jump = W.jump;
      const fk = (minD, maxD, ang, extra = {}) => ({ kind: 'falta', ...freekickSpot(r, minD, maxD, ang), wall, jump, keeper, ...extra });
      let attempts = [], need = 2, note = '';
      const nd = Math.min(4, 1 + Math.floor(wi / 2.5) + (j > 5 ? 1 : 0));
      const ds = Math.min(0.95, 0.3 + wi * 0.07);
      const jg = (start, extra = {}) => makeJogada(start, r, { nDef: start === 'escanteio' ? Math.min(3, 1 + Math.floor(wi / 3)) : nd, defSkill: ds, keeper, ...extra });
      switch (j) {
        case 0: attempts = [jg('meio', { nDef: Math.max(1, nd - 1) }), jg('meio'), jg('meio')]; need = wi === 0 ? 1 : 2; note = 'Crie a jogada e finalize.'; break;
        case 1: {
          const t = () => [{ x: (r() < 0.5 ? -1 : 1) * (2.6 + r() * 0.5), y: 1.5 + r() * 0.6, r: Math.max(0.3, 0.55 - wi * 0.025) }];
          attempts = [fk(19, 23, 0.3, { targets: t() }), fk(20, 24, 0.3, { targets: t() }), fk(20, 25, 0.35, { targets: t() })];
          need = 2; note = 'Acerte o alvo para ganhar bônus!'; break;
        }
        case 2: attempts = [jg('escanteio', { side: 1 }), jg('escanteio', { side: -1 }), jg('escanteio'), jg('escanteio')]; need = wi === 0 ? 1 : 2; note = 'Chute de primeira quando o cruzamento chegar.'; break;
        case 3: attempts = [jg('ponta', { side: 1 }), jg('ponta', { side: -1 }), jg('ponta')]; need = wi >= 4 ? 2 : 1; note = 'Jogadas pelas pontas.'; break;
        case 4: attempts = [fk(26, 30, 0.2), fk(27, 32, 0.3), fk(28, 34, 0.25), fk(26, 31, 0.4)]; need = 2; break;
        case 5: attempts = [0, 1, 2, 3, 4].map(() => ({ kind: 'penalti', keeper: Math.min(0.95, keeper + 0.1) })); need = 3 + (wi >= 4 ? 1 : 0); note = 'Pênaltis contra o goleiro.'; break;
        case 6: attempts = [jg('lateral', { side: 1 }), jg('lateral', { side: -1 }), jg('lateral')]; need = wi >= 4 ? 2 : 1; note = 'Cobrança de lateral e jogada até o gol.'; break;
        case 7: {
          const s = () => { const sx = r() < 0.5 ? -1 : 1; return { kind: 'falta', x: +(sx * (17 + r() * 6)).toFixed(1), z: +(9 + r() * 6).toFixed(1), wall: Math.min(6, wall + 1), jump, keeper }; };
          attempts = [s(), fk(19, 24, 0.25, { wallMove: 0.9 + wi * 0.13 }), s()]; need = wi === 0 ? 1 : 2; note = 'Ângulo fechado e barreira que se mexe!'; break;
        }
        case 8: attempts = [jg('meio'), jg('escanteio'), fk(20, 26, 0.4), jg('lateral'), jg('ponta')]; need = 3; note = 'Um pouco de tudo.'; break;
        case 9: attempts = [jg('ponta'), jg('escanteio'), fk(22, 28, 0.35), jg('meio'), { kind: 'falta', x: (r() < 0.5 ? -1 : 1) * 20, z: 11, wall: Math.min(6, wall + 1), jump, keeper }]; need = 3; note = 'Desafio final do mundo!'; break;
      }
      const n = attempts.length;
      out.push({ id, world: W.id, idx: j, title: TITLES[j], note, attempts, need, need2: Math.min(n, Math.ceil((need + n) / 2)), need3: n, reward: 40 + wi * 15 });
    }
  });
  return out;
}
export const LEVELS = buildLevels();
export const MAX_STARS = LEVELS.length * 3;
export function starsFor(level, goals) { return goals >= level.need3 ? 3 : goals >= level.need2 ? 2 : goals >= level.need ? 1 : 0; }
export function isUnlocked(save, level) { if (level.id === 1) return true; return (save.career.stars[level.id - 1] || 0) > 0; }
