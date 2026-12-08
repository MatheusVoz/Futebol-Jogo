// Times (fictícios, com escudos e uniformes próprios) e geração de jogadores.
export const TEAMS = [
  { id: 'aguias', name: 'Águias do Norte', short: 'AGU', city: 'Porto Alto', rating: 72, shirt: '#111111', shirt2: '#9be15d', trim: '#9be15d', shorts: '#111111', socks: '#111111', socksTrim: '#9be15d', pattern: 'listras', text: '#ffffff', crest: { shape: 'escudo', c1: '#111111', c2: '#9be15d', icon: 'asa' }, keeper: '#f97316' },
  { id: 'tubaroes', name: 'Tubarões FC', short: 'TUB', city: 'Baía Azul', rating: 70, shirt: '#0ea5e9', shirt2: '#ffffff', trim: '#ffffff', shorts: '#0c4a6e', socks: '#0ea5e9', socksTrim: '#ffffff', pattern: 'ombros', text: '#ffffff', crest: { shape: 'redondo', c1: '#0c4a6e', c2: '#0ea5e9', icon: 'onda' }, keeper: '#facc15' },
  { id: 'leoes', name: 'Leões Dourados', short: 'LEO', city: 'Serra Real', rating: 78, shirt: '#f2c14e', shirt2: '#f2c14e', trim: '#1b5e20', shorts: '#1b5e20', socks: '#f2c14e', socksTrim: '#1b5e20', pattern: 'liso', text: '#1b5e20', crest: { shape: 'escudo', c1: '#1b5e20', c2: '#f2c14e', icon: 'coroa' }, keeper: '#7c3aed' },
  { id: 'vulcao', name: 'Vulcão EC', short: 'VUL', city: 'Pedra Negra', rating: 74, shirt: '#c1121f', shirt2: '#111111', trim: '#ffffff', shorts: '#ffffff', socks: '#c1121f', socksTrim: '#ffffff', pattern: 'faixa', text: '#ffffff', crest: { shape: 'pontudo', c1: '#c1121f', c2: '#111111', icon: 'chama' }, keeper: '#22c55e' },
  { id: 'mares', name: 'Marés Unidos', short: 'MAR', city: 'Costa Clara', rating: 69, shirt: '#ffffff', shirt2: '#1d4ed8', trim: '#1d4ed8', shorts: '#1d4ed8', socks: '#ffffff', socksTrim: '#1d4ed8', pattern: 'aros', text: '#1d4ed8', crest: { shape: 'redondo', c1: '#1d4ed8', c2: '#ffffff', icon: 'ancora' }, keeper: '#ef4444' },
  { id: 'raposas', name: 'Raposas da Serra', short: 'RAP', city: 'Vale Frio', rating: 71, shirt: '#ea580c', shirt2: '#ffffff', trim: '#ffffff', shorts: '#111111', socks: '#ea580c', socksTrim: '#111111', pattern: 'metades', text: '#ffffff', crest: { shape: 'escudo', c1: '#ea580c', c2: '#ffffff', icon: 'estrela' }, keeper: '#0ea5e9' },
  { id: 'tempestade', name: 'Tempestade AC', short: 'TEM', city: 'Ventania', rating: 76, shirt: '#4c1d95', shirt2: '#facc15', trim: '#facc15', shorts: '#4c1d95', socks: '#4c1d95', socksTrim: '#facc15', pattern: 'risca', text: '#facc15', crest: { shape: 'pontudo', c1: '#4c1d95', c2: '#facc15', icon: 'raio' }, keeper: '#22c55e' },
  { id: 'cometas', name: 'Cometas SC', short: 'COM', city: 'Nova Aurora', rating: 67, shirt: '#e11d48', shirt2: '#ffffff', trim: '#ffffff', shorts: '#ffffff', socks: '#e11d48', socksTrim: '#ffffff', pattern: 'listras', text: '#ffffff', crest: { shape: 'redondo', c1: '#e11d48', c2: '#ffffff', icon: 'estrela' }, keeper: '#111111' },
  { id: 'gigantes', name: 'Gigantes do Vale', short: 'GIG', city: 'Monte Verde', rating: 80, shirt: '#15803d', shirt2: '#ffffff', trim: '#ffffff', shorts: '#ffffff', socks: '#15803d', socksTrim: '#ffffff', pattern: 'aros', text: '#ffffff', crest: { shape: 'escudo', c1: '#15803d', c2: '#ffffff', icon: 'montanha' }, keeper: '#f97316' },
  { id: 'corsarios', name: 'Corsários', short: 'COR', city: 'Ilha Grande', rating: 73, shirt: '#111111', shirt2: '#ffffff', trim: '#ffffff', shorts: '#111111', socks: '#111111', socksTrim: '#ffffff', pattern: 'xadrez', text: '#ffffff', crest: { shape: 'pontudo', c1: '#111111', c2: '#ffffff', icon: 'ancora' }, keeper: '#e11d48' },
  { id: 'aurora', name: 'Aurora FC', short: 'AUR', city: 'Campo Belo', rating: 68, shirt: '#f472b6', shirt2: '#111111', trim: '#111111', shorts: '#111111', socks: '#f472b6', socksTrim: '#111111', pattern: 'liso', text: '#111111', crest: { shape: 'redondo', c1: '#111111', c2: '#f472b6', icon: 'sol' }, keeper: '#22d3ee' },
  { id: 'trovao', name: 'Trovão EC', short: 'TRO', city: 'Rio Largo', rating: 75, shirt: '#facc15', shirt2: '#1e3a8a', trim: '#1e3a8a', shorts: '#1e3a8a', socks: '#facc15', socksTrim: '#1e3a8a', pattern: 'faixa', text: '#1e3a8a', crest: { shape: 'escudo', c1: '#1e3a8a', c2: '#facc15', icon: 'raio' }, keeper: '#ef4444' },
  { id: 'panteras', name: 'Panteras Negras', short: 'PAN', city: 'Selva Alta', rating: 79, shirt: '#0a0a0a', shirt2: '#0a0a0a', trim: '#d4af37', shorts: '#0a0a0a', socks: '#0a0a0a', socksTrim: '#d4af37', pattern: 'liso', text: '#d4af37', crest: { shape: 'pontudo', c1: '#0a0a0a', c2: '#d4af37', icon: 'garra' }, keeper: '#84cc16' },
  { id: 'imperio', name: 'Império Azul', short: 'IMP', city: 'Capital', rating: 82, shirt: '#1d4ed8', shirt2: '#60a5fa', trim: '#ffffff', shorts: '#ffffff', socks: '#1d4ed8', socksTrim: '#ffffff', pattern: 'risca', text: '#ffffff', crest: { shape: 'escudo', c1: '#1d4ed8', c2: '#ffffff', icon: 'coroa' }, keeper: '#facc15' },
  { id: 'lobos', name: 'Lobos Cinzentos', short: 'LOB', city: 'Neblina', rating: 70, shirt: '#6b7280', shirt2: '#111827', trim: '#111827', shorts: '#111827', socks: '#6b7280', socksTrim: '#111827', pattern: 'ombros', text: '#ffffff', crest: { shape: 'redondo', c1: '#111827', c2: '#9ca3af', icon: 'lua' }, keeper: '#f97316' },
  { id: 'esmeralda', name: 'Esmeralda SC', short: 'ESM', city: 'Verdejante', rating: 66, shirt: '#10b981', shirt2: '#064e3b', trim: '#064e3b', shorts: '#064e3b', socks: '#10b981', socksTrim: '#064e3b', pattern: 'listras', text: '#ffffff', crest: { shape: 'pontudo', c1: '#064e3b', c2: '#10b981', icon: 'folha' }, keeper: '#f43f5e' },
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
