// Times (fictícios, com escudos e uniformes próprios) e geração de jogadores.
export const TEAMS = [
  { id: 'aguias', name: 'Águias do Norte', short: 'AGU', city: 'Porto Alto', rating: 72, shirt: '#141414', shirt2: '#2e9e4f', trim: '#2e9e4f', shorts: '#111111', socks: '#111111', socksTrim: '#2e9e4f', pattern: 'listras', text: '#ffffff', crest: { shape: 'escudo', c1: '#111111', c2: '#9be15d', icon: 'asa' }, keeper: '#f97316' },
  { id: 'tubaroes', name: 'Tubarões FC', short: 'TUB', city: 'Baía Azul', rating: 70, shirt: '#75b2dd', shirt2: '#ffffff', trim: '#0b2545', shorts: '#0b2545', socks: '#ffffff', socksTrim: '#75b2dd', pattern: 'listras', text: '#0b2545', crest: { shape: 'redondo', c1: '#0c4a6e', c2: '#0ea5e9', icon: 'onda' }, keeper: '#facc15' },
  { id: 'leoes', name: 'Leões Dourados', short: 'LEO', city: 'Serra Real', rating: 78, shirt: '#f4c430', shirt2: '#f4c430', trim: '#00703c', shorts: '#00703c', socks: '#f2c14e', socksTrim: '#00703c', pattern: 'peito', text: '#00703c', crest: { shape: 'escudo', c1: '#1b5e20', c2: '#f2c14e', icon: 'coroa' }, keeper: '#7c3aed' },
  { id: 'vulcao', name: 'Vulcão EC', short: 'VUL', city: 'Pedra Negra', rating: 74, shirt: '#c8102e', shirt2: '#111111', trim: '#ffffff', shorts: '#ffffff', socks: '#c1121f', socksTrim: '#ffffff', pattern: 'listras', text: '#ffffff', crest: { shape: 'pontudo', c1: '#c1121f', c2: '#111111', icon: 'chama' }, keeper: '#22c55e' },
  { id: 'mares', name: 'Marés Unidos', short: 'MAR', city: 'Costa Clara', rating: 69, shirt: '#ffffff', shirt2: '#003da5', trim: '#003da5', shorts: '#003da5', socks: '#ffffff', socksTrim: '#003da5', pattern: 'aros', text: '#003da5', crest: { shape: 'redondo', c1: '#1d4ed8', c2: '#ffffff', icon: 'ancora' }, keeper: '#ef4444' },
  { id: 'raposas', name: 'Raposas da Serra', short: 'RAP', city: 'Vale Frio', rating: 71, shirt: '#e35205', shirt2: '#ffffff', trim: '#ffffff', shorts: '#111111', socks: '#ea580c', socksTrim: '#111111', pattern: 'ombros', text: '#ffffff', crest: { shape: 'escudo', c1: '#ea580c', c2: '#ffffff', icon: 'estrela' }, keeper: '#0ea5e9' },
  { id: 'tempestade', name: 'Tempestade AC', short: 'TEM', city: 'Ventania', rating: 76, shirt: '#4b2a85', shirt2: '#f2c75c', trim: '#f2c75c', shorts: '#4c1d95', socks: '#4c1d95', socksTrim: '#facc15', pattern: 'faixa', text: '#f2c75c', crest: { shape: 'pontudo', c1: '#4c1d95', c2: '#facc15', icon: 'raio' }, keeper: '#22c55e' },
  { id: 'cometas', name: 'Cometas SC', short: 'COM', city: 'Nova Aurora', rating: 67, shirt: '#d50032', shirt2: '#ffffff', trim: '#ffffff', shorts: '#ffffff', socks: '#e11d48', socksTrim: '#ffffff', pattern: 'listras', text: '#ffffff', crest: { shape: 'redondo', c1: '#e11d48', c2: '#ffffff', icon: 'estrela' }, keeper: '#111111' },
  { id: 'gigantes', name: 'Gigantes do Vale', short: 'GIG', city: 'Monte Verde', rating: 80, shirt: '#00843d', shirt2: '#ffffff', trim: '#ffffff', shorts: '#ffffff', socks: '#15803d', socksTrim: '#ffffff', pattern: 'aros', text: '#ffffff', crest: { shape: 'escudo', c1: '#15803d', c2: '#ffffff', icon: 'montanha' }, keeper: '#f97316' },
  { id: 'corsarios', name: 'Corsários', short: 'COR', city: 'Ilha Grande', rating: 73, shirt: '#111111', shirt2: '#f5f5f5', trim: '#ffffff', shorts: '#111111', socks: '#111111', socksTrim: '#ffffff', pattern: 'listras', text: '#ffffff', crest: { shape: 'pontudo', c1: '#111111', c2: '#ffffff', icon: 'ancora' }, keeper: '#e11d48' },
  { id: 'aurora', name: 'Aurora FC', short: 'AUR', city: 'Campo Belo', rating: 68, shirt: '#e25a9b', shirt2: '#111111', trim: '#111111', shorts: '#111111', socks: '#f472b6', socksTrim: '#111111', pattern: 'peito', text: '#111111', crest: { shape: 'redondo', c1: '#111111', c2: '#f472b6', icon: 'sol' }, keeper: '#22d3ee' },
  { id: 'trovao', name: 'Trovão EC', short: 'TRO', city: 'Rio Largo', rating: 75, shirt: '#ffd100', shirt2: '#00205b', trim: '#00205b', shorts: '#00205b', socks: '#facc15', socksTrim: '#00205b', pattern: 'faixa', text: '#00205b', crest: { shape: 'escudo', c1: '#1e3a8a', c2: '#facc15', icon: 'raio' }, keeper: '#ef4444' },
  { id: 'panteras', name: 'Panteras Negras', short: 'PAN', city: 'Selva Alta', rating: 79, shirt: '#0a0a0a', shirt2: '#0a0a0a', trim: '#d4af37', shorts: '#0a0a0a', socks: '#0a0a0a', socksTrim: '#d4af37', pattern: 'liso', text: '#d4af37', crest: { shape: 'pontudo', c1: '#0a0a0a', c2: '#d4af37', icon: 'garra' }, keeper: '#84cc16' },
  { id: 'imperio', name: 'Império Azul', short: 'IMP', city: 'Capital', rating: 82, shirt: '#0033a0', shirt2: '#4f86d9', trim: '#ffffff', shorts: '#ffffff', socks: '#1d4ed8', socksTrim: '#ffffff', pattern: 'risca', text: '#ffffff', crest: { shape: 'escudo', c1: '#1d4ed8', c2: '#ffffff', icon: 'coroa' }, keeper: '#facc15' },
  { id: 'lobos', name: 'Lobos Cinzentos', short: 'LOB', city: 'Neblina', rating: 70, shirt: '#8a8d8f', shirt2: '#ffffff', trim: '#c8102e', shorts: '#1d1d1d', socks: '#1d1d1d', socksTrim: '#c8102e', pattern: 'tricolor', text: '#1d1d1d', crest: { shape: 'redondo', c1: '#111827', c2: '#9ca3af', icon: 'lua' }, keeper: '#f97316' },
  { id: 'esmeralda', name: 'Esmeralda SC', short: 'ESM', city: 'Verdejante', rating: 66, shirt: '#009b77', shirt2: '#00563f', trim: '#ffffff', shorts: '#064e3b', socks: '#10b981', socksTrim: '#064e3b', pattern: 'risca', text: '#ffffff', crest: { shape: 'pontudo', c1: '#064e3b', c2: '#10b981', icon: 'folha' }, keeper: '#f43f5e' },
];
export const teamById = (id) => TEAMS.find((t) => t.id === id) || TEAMS[0];

export const kitOf = (t) => ({ shirt: t.shirt, shirt2: t.shirt2, trim: t.trim, shorts: t.shorts, shortsTrim: t.trim, socks: t.socks, socksTrim: t.socksTrim, pattern: t.pattern, text: t.text });
export const keeperKitOf = (t) => ({ shirt: t.keeper, shirt2: t.keeper, trim: '#111111', shorts: '#111111', shortsTrim: t.keeper, socks: t.keeper, socksTrim: '#111111', pattern: 'liso', text: '#111111' });

const SKINS = ['#f1c7a5', '#e3b08a', '#c68a5a', '#a8754e', '#8a5a3a', '#6b4226', '#4e2f1b'];
const HAIRS = ['curto', 'raspado', 'topete', 'blackpower', 'moicano', 'cacheado', 'coque', 'longo', 'careca'];
const HAIR_COLORS = ['#1a120c', '#2b1b10', '#4a2c18', '#7a4a22', '#c99a4a', '#e0c070', '#8a8a8a', '#111111'];
const BEARDS = ['nenhuma', 'nenhuma', 'nenhuma', 'barba', 'cavanhaque', 'bigode'];
const IRIS = ['#3b2414', '#4a2e1a', '#2a1a0e', '#3a6ea5', '#4f7a3a', '#6b4f2a'];
const FIRST = ['Silva', 'Souza', 'Costa', 'Lima', 'Rocha', 'Alves', 'Gomes', 'Moreno', 'Vidal', 'Kovac', 'Lind', 'Duarte', 'Ramos', 'Teles', 'Prado', 'Nunes', 'Brito', 'Faria', 'Lopes', 'Viana', 'Bento', 'Cruz', 'Neves', 'Pires', 'Mota', 'Leal', 'Sales', 'Dantas', 'Bruno', 'Castro'];

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];

export function randomLook(seed, team, { keeper = false, number } = {}) {
  const r = rng(seed * 7919 + 13);
  const hair = pick(r, HAIRS);
  return {
    skin: pick(r, SKINS), hair, hairColor: pick(r, HAIR_COLORS), beard: pick(r, BEARDS), iris: pick(r, IRIS),
    kit: keeper ? keeperKitOf(team) : kitOf(team), boots: pick(r, ['#111111', '#f97316', '#22d3ee', '#e11d48', '#ffffff', '#a3e635', '#facc15']),
    gloves: keeper ? '#f5f5f5' : null, number: number ?? (keeper ? 1 : 2 + Math.floor(r() * 20)), name: pick(r, FIRST),
    crest: team.crestImg || null, sponsor: team.sponsor || '', cosmetics: {},
  };
}
