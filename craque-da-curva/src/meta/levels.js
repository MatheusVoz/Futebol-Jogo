// Modo Carreira: 100 fases em 10 mundos, com faltas, pênaltis, jogadas, alvos e chutes impossíveis.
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

const TITLES = ['Primeiro Toque', 'Pelos Lados', 'Tiro ao Alvo', 'Jogada Individual', 'De Longe', 'Marca da Cal', 'Barreira Viva', 'Chute Impossível', 'Mistura Fina', 'Desafio Final'];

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
      switch (j) {
        case 0: attempts = [fk(19, 22, 0.15), fk(19, 23, 0.3), fk(20, 24, 0.35)]; need = wi === 0 ? 1 : 2; break;
        case 1: attempts = [fk(20, 25, 0.55), fk(20, 25, -0.55), fk(21, 26, 0.6)].map((a, i) => ({ ...a, x: Math.abs(a.x) * (i % 2 ? -1 : 1) })); need = 2; break;
        case 2: {
          const t = () => [{ x: (r() < 0.5 ? -1 : 1) * (2.6 + r() * 0.5), y: 1.5 + r() * 0.6, r: Math.max(0.3, 0.55 - wi * 0.025) }];
          attempts = [fk(19, 23, 0.3, { targets: t() }), fk(20, 24, 0.3, { targets: t() }), fk(20, 25, 0.35, { targets: t() })];
          need = 2; note = 'Acerte o alvo para ganhar bônus!'; break;
        }
        case 3: {
          const nd = Math.min(4, 1 + Math.floor(wi / 2) + (j > 5 ? 1 : 0));
          const mk = () => { const x = (r() * 2 - 1) * 8, z = 30 + r() * 6; const d = []; for (let q = 0; q < nd; q++) d.push([+(x * 0.6 + (r() * 2 - 1) * 7).toFixed(1), +(15 + r() * 10).toFixed(1)]); return { kind: 'jogada', x: +x.toFixed(1), z: +z.toFixed(1), defenders: d, defSkill: Math.min(0.95, 0.3 + wi * 0.075), keeper, time: 16 }; };
          attempts = [mk(), mk(), mk()]; need = wi >= 4 ? 2 : 1; note = 'Drible os zagueiros e chute.'; break;
        }
        case 4: attempts = [fk(26, 30, 0.2), fk(27, 32, 0.3), fk(28, 34, 0.25), fk(26, 31, 0.4)]; need = 2; break;
        case 5: attempts = [0, 1, 2, 3, 4].map(() => ({ kind: 'penalti', keeper: Math.min(0.95, keeper + 0.1) })); need = 3 + (wi >= 4 ? 1 : 0); note = 'Pênaltis contra o goleiro.'; break;
        case 6: attempts = [fk(19, 24, 0.25, { wallMove: 0.9 + wi * 0.13 }), fk(20, 25, 0.35, { wallMove: 1 + wi * 0.13 }), fk(21, 26, 0.3, { wallMove: 1.2 + wi * 0.13 })]; need = 2; note = 'A barreira se mexe!'; break;
        case 7: {
          const s = () => { const sx = r() < 0.5 ? -1 : 1; return { kind: 'falta', x: +(sx * (17 + r() * 6)).toFixed(1), z: +(9 + r() * 6).toFixed(1), wall: Math.min(6, wall + 1), jump, keeper }; };
          attempts = [s(), s(), s()]; need = wi === 0 ? 1 : 2; note = 'Ângulo fechado: faça a curva por fora da barreira!'; break;
        }
        case 8: attempts = [fk(20, 26, 0.4), { kind: 'penalti', keeper }, { kind: 'jogada', x: 4, z: 32, defenders: [[2, 20], [-4, 24]].slice(0, 1 + Math.min(1, Math.floor(wi / 2))), defSkill: Math.min(0.95, 0.35 + wi * 0.065), keeper, time: 16 }, fk(22, 28, 0.5)]; need = 3; break;
        case 9: attempts = [fk(22, 28, 0.35), fk(17, 22, 0.75), fk(25, 32, 0.2), { kind: 'falta', x: (r() < 0.5 ? -1 : 1) * 20, z: 11, wall: Math.min(6, wall + 1), jump, keeper }, fk(20, 25, 0.5, { wallMove: 1.2 })]; need = 3; note = 'Desafio final do mundo!'; break;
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
